import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const files = await Promise.all([
    "MiniGame/header.ts", "MiniGame/interface/IMiniAds.ts",
    "MiniGame/Base/BaseAds.ts", "MiniGame/oppo/OppoAds.ts",
].map((file) => readFile(file, "utf8")));
const source = "const Log = () => {}; const Warn = () => {};\n" + files.map(
    (file) => file.replace(/import\s+[\s\S]*?from\s*["'][^"']+["'];?/g, ""),
).join("\n");
const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2019 },
});
const { OppoAds, BaseAds } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

const style = { top: 100, left: 40, width: 480, height: 360 };
const options = { adUnitId: "self-render", style };
const originalQG = Object.getOwnPropertyDescriptor(globalThis, "qg");
test.after(() => {
    if (originalQG) Object.defineProperty(globalThis, "qg", originalQG);
    else delete globalThis.qg;
});

test("不支持的平台、无效参数和宿主创建失败时展示返回失败", () => {
    const ads = new OppoAds();
    const errors = [];
    const callback = { fail: (code, message) => errors.push([code, message]) };
    delete globalThis.qg;
    assert.equal(new BaseAds().showNativeAdvanceAd(options, callback), undefined);
    assert.equal(ads.showNativeAdvanceAd(options, callback), undefined);
    let created = 0;
    globalThis.qg = { createNativeAdvanceAd() { created++; throw { errCode: 57, errMsg: "创建失败" }; } };
    ads.showNativeAdvanceAd({ ...options, adUnitId: " " }, callback);
    ads.showNativeAdvanceAd({ ...options, adUnitId: 123 }, callback);
    ads.showNativeAdvanceAd({ ...options, style: { ...style, height: 0 } }, callback);
    assert.equal(created, 0);
    ads.showNativeAdvanceAd(options, callback);
    assert.equal(created, 1);
    assert.deepEqual(errors.map(([code]) => code), [-97001, -97001, -97001, -97001, -97001, 57]);
});

function managedHost({ version = 1175, load, show } = {}) {
    const instances = [];
    globalThis.qg = {
        getSystemInfoSync: () => ({ platformVersionCode: version, screenWidth: 720, screenHeight: 1280 }),
        createNativeAdvanceAd(input) {
            const listeners = {};
            const calls = [];
            const ad = { input, calls, listeners,
                load() { calls.push("load"); return load?.(ad); },
                show(request) { calls.push(["show", request]); return show ? show(ad) : Promise.resolve(); },
                createComponent(component) { calls.push(component); },
                destroy() { calls.push("destroy"); },
            };
            for (const name of ["Load", "Show", "Error", "Close"]) {
                ad[`on${name}`] = (callback) => { listeners[name] = callback; };
                ad[`off${name}`] = (callback) => {
                    assert.equal(callback, listeners[name]);
                    delete listeners[name];
                };
            }
            instances.push(ad);
            return ad;
        },
    };
    return { ads: new OppoAds(), instances };
}

const downloadMaterial = {
    code: 0, msg: "", adList: [{ adId: "material-1", contentType: "2", title: "标题", imgUrlList: ["图"] }],
};

test("show 无需初始化，按默认尺寸创建并以宿主加载事件推进展示", async () => {
    let resolveShow;
    const { ads, instances } = managedHost({
        load: () => new Promise(() => {}),
        show: () => new Promise((resolve) => { resolveShow = resolve; }),
    });
    const callbacks = [];
    ads.showNativeAdvanceAd({ adUnitId: "self-render" }, {
        success: () => callbacks.push("show"), onClose: () => callbacks.push("close"),
    });
    const ad = instances[0];
    assert.deepEqual(ad?.input, { adUnitId: "self-render", style: { top: 460, left: 120, width: 480, height: 360 } });
    assert.deepEqual(ad.calls, ["load"]);
    ad.listeners.Load(downloadMaterial);
    ad.listeners.Load(downloadMaterial);
    assert.deepEqual(callbacks, []);
    ad.listeners.Show();
    resolveShow();
    await Promise.resolve();
    const componentCalls = ad.calls.filter((call) => call.componentType);
    for (const type of ["AdText", "AdImage", "AdButton", "AdCloseButton", "AdLogo", "AdPrivacy"]) {
        assert.equal(componentCalls.filter((call) => call.componentType === type).length, 1, type);
    }
    assert.ok(componentCalls.every((call) => call.adId === "material-1"));
    assert.deepEqual(ad.calls.at(-1), ["show", { adId: "material-1" }]);
    assert.deepEqual(callbacks, ["show"]);
    ad.listeners.Close();
    assert.deepEqual(callbacks, ["show", "close"]);
    assert.deepEqual(Object.keys(ad.listeners), []);
    assert.equal(ad.calls.at(-1), "destroy");
});

test("每次 show 可指定不同 ID 和尺寸，取消后隔离旧实例与旧取消函数", () => {
    const { ads, instances } = managedHost();
    const codes = [];
    const cancelFirst = ads.showNativeAdvanceAd({ adUnitId: "first", style }, { fail: (code) => codes.push(code) });
    assert.deepEqual(instances[0]?.input, { adUnitId: "first", style });
    assert.notEqual(instances[0].input.style, style);
    const lateLoad = instances[0].listeners.Load;
    const lateError = instances[0].listeners.Error;
    ads.showNativeAdvanceAd({ adUnitId: "second" }, { fail: (code) => codes.push(code) });
    cancelFirst();
    assert.deepEqual(codes, [-97003, -97002]);
    assert.equal(instances[0].calls.at(-1), "destroy");
    const second = { adUnitId: "second", style: { ...style, width: 540, height: 400 } };
    const cancelSecond = ads.showNativeAdvanceAd(second);
    assert.deepEqual(instances[1].input, second);
    cancelFirst();
    lateLoad(downloadMaterial);
    lateError({ code: 17, msg: "旧实例的错误" });
    assert.deepEqual(instances[1].calls, ["load"]);
    cancelSecond();
    assert.equal(instances[1].calls.at(-1), "destroy");
});

test("空素材、宿主展示错误和版本过低分别返回失败", async () => {
    const { ads, instances } = managedHost({ show: () => Promise.reject({ code: 52, msg: "展示失败" }) });
    const codes = [];
    const callback = { fail: (code) => codes.push(code) };
    ads.showNativeAdvanceAd(options, callback);
    instances[0].listeners.Load({ code: 0, adList: [] });
    assert.deepEqual(codes, [-97001]);
    ads.showNativeAdvanceAd(options, callback);
    instances[1].listeners.Load(downloadMaterial);
    await Promise.resolve();
    assert.deepEqual(codes, [-97001, 52]);
    assert.equal(instances[1].calls.at(-1), "destroy");
    const lowVersion = managedHost({ version: 1174 });
    lowVersion.ads.showNativeAdvanceAd(options, callback);
    assert.equal(lowVersion.instances.length, 0);
    assert.equal(codes.at(-1), -96004);
});

test("宿主无回调时在等待上限后失败并允许重新展示", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { ads, instances } = managedHost();
    let code;
    ads.showNativeAdvanceAd(options, { fail: (value) => { code = value; } });
    t.mock.timers.tick(15000);
    assert.equal(code, -97006);
    assert.equal(instances[0].calls.at(-1), "destroy");
    const cancel = ads.showNativeAdvanceAd(options);
    assert.deepEqual(instances[1].calls, ["load"]);
    cancel();
});
