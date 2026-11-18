import { MiniGame } from "../header";

const common = MiniGame.MiniHelper.common();
const installation: Promise<boolean> = common.addShortcut();
const installed: Promise<boolean> = common.checkShortcut();
const launched: Promise<boolean> = common.isStartupByShortcut();
// 旧自定义 Common 仍可以省略新增能力。
declare const legacyCommon: Omit<MiniGame.IMiniCommon, "isStartupByShortcut">;
const compatible: MiniGame.IMiniCommon = legacyCommon;
void [installation, installed, launched, compatible];

const rect: MiniGame.MiniNativeAdvanceAdRect = { top: 100, left: 40, width: 480, height: 360 };
const ads = MiniGame.MiniHelper.ad();
const callback: MiniGame.MiniNativeAdvanceAdCallback = {
    success: () => {},
    fail: (code: number, message: string) => { void [code, message]; },
    onClose: () => {},
};
const nativeAds: MiniGame.IMiniNativeAdvanceAds = ads;
const options: MiniGame.IMiniShowNativeAdvanceAdOptions = { adUnitId: "ad-id", style: rect };
const dispose = nativeAds.showNativeAdvanceAd(options, callback);
dispose?.();
ads.showNativeAdvanceAd({ adUnitId: "another-ad-id" });
// @ts-expect-error 每次展示都需要广告位 ID。
ads.showNativeAdvanceAd({ style: rect });
// @ts-expect-error 自渲染广告位由 show 传入。
ads.init({ nativeAdvanceAdId: "ad-id" });
// @ts-expect-error 框架不公开自渲染广告工厂。
ads.createNativeAdvanceAd(options);
// @ts-expect-error OPPO 的创建方法是私有方法。
MiniGame.MiniHelper.ad<MiniGame.OppoAds>().createNativeAdvanceAd(options);
// @ts-expect-error 自定义容器必须指定高度。
ads.showNativeAdvanceAd({ adUnitId: "ad-id", style: { top: 0, left: 0, width: 480 } });

const ad = qg.createNativeAdvanceAd?.({ adUnitId: "ad-id", style: rect });
ad?.onLoad(({ adList }) => {
    const adId: string = adList[0].adId;
    ad.createComponent({ adId, componentType: "AdCloseButton", style: { closeStyle: "topRight" } });
    ad.createComponent({ adId, componentType: "AdPrivacy", style: { privacyStyle: "dark", fontSize: 12 } });
    void ad.show({ adId });
    // @ts-expect-error 图像组件使用 imageStyle。
    ad.createComponent({ adId, componentType: "AdImage", style: { ...rect, textStyle: "title" } });
});
ad?.destroy();
qg.hasShortcutInstalled?.({ success: (result: boolean) => { void result; } });
