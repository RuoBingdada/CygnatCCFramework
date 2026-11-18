import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import typescript from "typescript";

const root = process.cwd();

async function loadCommon() {
    const source = await readFile(path.join(root, "MiniGame", "oppo", "OppoCommon.ts"), "utf8");
    const runtimeSource = source
        .replace(
            /import\s*\{[^}]*\}\s*from\s*["']\.\.\/\.\.\/Core["'];?/,
            "const Log = () => undefined;\nconst Warn = () => undefined;",
        )
        .replace(
            /import\s*\{\s*BaseCommon\s*\}\s*from\s*["']\.\.\/Base\/BaseCommon["'];?/,
            `class BaseCommon {
                constructor() {
                    this._hotLaunchOptions = {};
                    this.notifications = [];
                }
                getHotLaunchOptions() { return this._hotLaunchOptions; }
                _notifyOnShow(options) { this._hotLaunchOptions = options; this.notifications.push(options); }
            }`,
        );
    const { outputText } = typescript.transpileModule(runtimeSource, {
        compilerOptions: {
            module: typescript.ModuleKind.ESNext,
            target: typescript.ScriptTarget.ES2019,
        },
    });
    return (await import(`data:text/javascript,${encodeURIComponent(outputText)}`)).OppoCommon;
}

const OppoCommon = await loadCommon();
const hadQG = Object.hasOwn(globalThis, "qg");
const previousQG = globalThis.qg;

test.after(() => {
    if (hadQG) globalThis.qg = previousQG;
    else delete globalThis.qg;
});

test("OppoCommon maps qg.login token and user fields", async () => {
    globalThis.qg = {
        getLaunchOptionsSync: () => ({}),
        login: ({ success }) => success({
            data: {
                token: "oppo-token",
                uid: "uid-1",
                nickName: "玩家",
                avatar: "avatar-url",
                code: "optional-code",
            },
        }),
    };

    const result = await new OppoCommon().login();

    assert.deepEqual(result, {
        success: true,
        code: "oppo-token",
        token: "oppo-token",
        uid: "uid-1",
        nickName: "玩家",
        avatar: "avatar-url",
    });
});

test("OppoCommon normalizes qg.login failure", async () => {
    globalThis.qg = {
        getLaunchOptionsSync: () => ({}),
        login: ({ fail }) => fail({ errCode: 401, errMsg: "login failed" }),
    };

    const result = await new OppoCommon().login();

    assert.equal(result.success, false);
    assert.equal(result.errCode, 401);
    assert.equal(result.errMsg, "login failed");
});

test("OppoCommon exposes system info and forwards onShow", () => {
    let onShow;
    globalThis.qg = {
        getLaunchOptionsSync: () => ({ query: { source: "cold" } }),
        onShow: (callback) => { onShow = callback; },
        getSystemInfoSync: () => ({
            platform: "android",
            platformVersionCode: 1165,
            platformVersionName: "11.6.5",
            screenWidth: 1080,
            screenHeight: 1920,
        }),
    };

    const common = new OppoCommon();
    assert.equal(common.getPlatform(), "android");
    assert.equal(common.getLibVersion(), "1165");
    assert.equal(common.getHostVersion(), "11.6.5");
    assert.deepEqual(common.getScreenSize(), { width: 1080, height: 1920 });

    const hotOptions = { query: { source: "hot" } };
    onShow(hotOptions);
    assert.deepEqual(common.getHotLaunchOptions(), hotOptions);
    assert.deepEqual(common.notifications, [hotOptions]);
});

test("OPPO 添加图标、检查安装和判断启动来源分别使用宿主接口", async () => {
    let installed = false;
    let fromShortcut = false;
    globalThis.qg = {
        getSystemInfoSync: () => ({ platformVersionCode: "1139" }),
        installShortcut({ success }) { installed = true; success(); },
        hasShortcutInstalled({ success }) { success(installed); },
        isStartupByShortcut({ success }) { success(fromShortcut); },
    };
    const common = new OppoCommon();
    assert.equal(common.canAddShortcut(), true);
    assert.equal(await common.checkShortcut(), false);
    assert.equal(await common.addShortcut(), true);
    assert.equal(await common.checkShortcut(), true);
    assert.equal(await common.isStartupByShortcut(), false);
    fromShortcut = true;
    assert.equal(await common.isStartupByShortcut(), true);
});

test("OPPO 桌面图标按能力各自判断版本，低版本、缺失和失败返回 false", async () => {
    let requests = 0;
    const installShortcut = ({ fail }) => { requests++; fail({ errMsg: "用户取消" }); };
    const hasShortcutInstalled = () => { requests++; throw new Error("查询失败"); };
    const isStartupByShortcut = ({ success }) => { requests++; success(true); };
    for (const [version, expected] of [[1039, 0], [1040, 1], [1044, 2], [1139, 3]]) {
        requests = 0;
        globalThis.qg = {
            getSystemInfoSync: () => ({ platformVersionCode: version }),
            installShortcut, hasShortcutInstalled, isStartupByShortcut,
        };
        const common = new OppoCommon();
        assert.equal(common.canAddShortcut(), version >= 1040);
        assert.equal(await common.addShortcut(), false);
        assert.equal(await common.checkShortcut(), false);
        assert.equal(await common.isStartupByShortcut(), version >= 1139);
        assert.equal(requests, expected);
    }
    globalThis.qg = {};
    const common = new OppoCommon();
    assert.equal(common.canAddShortcut(), false);
    assert.equal(await common.addShortcut(), false);
    assert.equal(await common.checkShortcut(), false);
    assert.equal(await common.isStartupByShortcut(), false);
});

test("OPPO 热启动快照与冷启动参数独立，后续 onShow 更新热启动缓存", () => {
    let onShow;
    const cold = { query: { source: "cold" } };
    const hot = { type: "hot", query: { source: "hot" } };
    globalThis.qg = {
        getLaunchOptionsSync: () => cold,
        getEnterOptionsSync: () => hot,
        onShow: (callback) => { onShow = callback; },
    };
    const common = new OppoCommon();
    assert.equal(common.getLaunchOptions(), cold);
    assert.equal(common.getHotLaunchOptions(), hot);
    onShow({ query: { source: "resume" } });
    assert.deepEqual(common.getHotLaunchOptions(), { query: { source: "resume" } });
});

test("OPPO 用户资料来自已授权的显式登录，失败后清除资料", async () => {
    let loginCalls = 0;
    globalThis.qg = {
        login({ success, fail }) {
            if (++loginCalls === 1) success({ data: { uid: "id", nickName: "昵称", avatar: "图", token: "凭证" } });
            else fail({ errCode: 401 });
        },
    };
    const common = new OppoCommon();
    assert.equal(await common.getUserInfo(), null);
    assert.equal(loginCalls, 0);
    assert.equal((await common.login()).code, "凭证");
    assert.deepEqual(await common.getUserInfo(), { uid: "id", nickName: "昵称", avatar: "图" });
    await common.login();
    assert.equal(await common.getUserInfo(), null);
});

test("OPPO 旧登录回调不能覆盖最近一次登录的资料", async () => {
    const requests = [];
    globalThis.qg = { login(request) { requests.push(request); } };
    const common = new OppoCommon();
    const oldLogin = common.login();
    const newLogin = common.login();
    requests[1].success({ data: { uid: "new" } });
    requests[0].success({ data: { uid: "old" } });
    await Promise.all([oldLogin, newLogin]);
    assert.equal((await common.getUserInfo())?.uid, "new");
});

test("OPPO 仅上报官方启动监控事件，同一阶段只上报一次", () => {
    const calls = [];
    globalThis.qg = {
        getSystemInfoSync: () => ({ platformVersionCode: 1076 }),
        reportMonitor(...args) { calls.push(args); },
    };
    const common = new OppoCommon();
    common.reportEvent("任意自定义事件");
    for (const event of ["load_res_begin", "load_res_complete", "game_scene", "begin_click_btn"]) {
        common.reportEvent(event, { extra: "仅宿主支持字段" });
        common.reportEvent(event);
    }
    assert.deepEqual(calls, [["load_res_begin"], ["load_res_complete"], ["game_scene"], ["begin_click_btn"]]);
});
