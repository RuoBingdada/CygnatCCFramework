export { MiniHelper } from './MiniHelper';
export { MiniErrorCode, PriceLimitList } from './header';

/** 接口 */
export type {
    IMiniCommon,
    MiniSystemInfo,
    TouchPoint,
    TouchData,
    LoginResult,
    SubscribeResult,
    ShareAppMessageOptions,
    NavigateToMiniProgramOptions,
    ReportSceneOptions,
    VibrateShortType,
} from './interface/IMiniCommon';
export type { MiniPageManager, MiniPageManagerLoadOptions, MiniPageManagerShowOptions } from './interface/IMiniPageManager';
export type { IMiniPay, IMiniPayParams } from './interface/IMiniPay';
export { FeedSubscribeScene } from './interface/IMiniFeed';
export type {
    FeedStatusEvent,
    IFeedSubscribeOptions,
    IFeedLaunchInfo,
    IStoreFeedDataOptions,
    IFeedData,
    FeedDataOperator,
} from './interface/IMiniFeed';
export { MiniRewardAdPlacement } from './interface/IMiniAds';
export type {
    IMiniNativeAdvanceAds,
    IMiniShowNativeAdvanceAdOptions,
    MiniNativeAdvanceAdCallback,
    MiniNativeAdvanceAdRect,
} from './interface/IMiniNativeAdvanceAds';
export type {
    IMiniNativeTemplateAds,
    IMiniShowNativeTemplateAdOptions,
    IMiniNativeTemplateAdsListener,
    MiniNativeTemplateAdStyle,
    MiniNativeTemplateAdCallback,
    MiniNativeTemplateAdClickEvent,
} from './interface/IMiniNativeTemplateAds';
export type {
    IMiniRewardAds,
    IMiniBannerAds,
    IMiniRewardAdInitConfig,
    IMiniShowRewardAdOptions,
    IMiniShowBannerAdOptions,
    IMiniBannerAdOptions,
    IMiniAdsListener,
    IMiniBannerAdsListener,
    MiniAdCallback,
    MiniBannerAdCallback,
    MiniBannerAdSize,
    MiniBannerAdStyle,
} from './interface/IMiniAds';

/** 平台基类（未匹配到具体平台时的兜底实现，可继承扩展） */
export { BaseCommon } from './Base/BaseCommon';
export { BaseAds } from './Base/BaseAds';

/** 微信平台 */
export { WechatAds } from './wechat/WechatAds';
export { WechatCommon } from './wechat/WechatCommon';
export { WechatPay } from './wechat/WechatPay';

/** 支付宝平台 */
export { AlipayAds } from './alipay/AlipayAds';
export { AlipayCommon } from './alipay/AlipayCommon';
export { AlipayPay } from './alipay/AlipayPay';

/** Bilibili 平台 */
export { BilibiliAds } from './bilibili/BilibiliAds';
export { BilibiliCommon } from './bilibili/BilibiliCommon';

/** 快手平台 */
export { KuaiShouAds } from './kuaishou/KuaiShouAds';
export { KuaiShouCommon } from './kuaishou/KuaiShouCommon';

/** 字节跳动平台 */
export { BytedanceAds } from './bytedance/BytedanceAds';
export { BytedanceCommon } from './bytedance/BytedanceCommon';
export { BytedancePay } from './bytedance/BytedancePay';

/** OPPO 小游戏 */
export { OppoAds } from './oppo/OppoAds';
export { OppoCommon } from './oppo/OppoCommon';

/** HarmonyOS NEXT */
export { HarmonyAds } from './harmony/HarmonyAds';
export { HarmonyCommon } from './harmony/HarmonyCommon';
export { HarmonyAccount } from './harmony/HarmonyAccount';
export { HarmonyAccountErrorCode } from './interface/IHarmonyAccount';
export type { HarmonyPlayerRole, HarmonyAccountChangedEvent } from './interface/IHarmonyAccount';

/** 233 APK */
export { Apk233Account } from './apk233/Apk233Account';
export type { Apk233AccountConfig, Apk233AccountChangedEvent } from './apk233/Apk233Account';
