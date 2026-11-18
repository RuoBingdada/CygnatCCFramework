/**
 * @Author: Gongxh
 * @Date: 2025-04-11
 * @Description: 小游戏辅助类
 */

import { Platform } from "../Core";
import { AlipayAds } from "./alipay/AlipayAds";
import { AlipayCommon } from "./alipay/AlipayCommon";
import { AlipayPay } from "./alipay/AlipayPay";
import { Apk233Ads } from "./apk233/Apk233Ads";
import { Apk233Common } from "./apk233/Apk233Common";
import { BaseAds } from "./Base/BaseAds";
import { BaseCommon } from "./Base/BaseCommon";
import { BilibiliAds } from "./bilibili/BilibiliAds";
import { BilibiliCommon } from "./bilibili/BilibiliCommon";
import { BytedanceAds } from "./bytedance/BytedanceAds";
import { BytedanceCommon } from "./bytedance/BytedanceCommon";
import { BytedancePay } from "./bytedance/BytedancePay";
import { OppoAds } from "./oppo/OppoAds";
import { OppoCommon } from "./oppo/OppoCommon";
import { IMiniRewardAds } from "./interface/IMiniAds";
import type { IMiniNativeAdvanceAds } from "./interface/IMiniNativeAdvanceAds";
import type { IMiniNativeTemplateAds } from "./interface/IMiniNativeTemplateAds";
import { HarmonyAds } from "./harmony/HarmonyAds";
import { HarmonyCommon } from "./harmony/HarmonyCommon";
import { IMiniCommon } from "./interface/IMiniCommon";
import { IMiniPay } from "./interface/IMiniPay";
import { KuaiShouAds } from "./kuaishou/KuaiShouAds";
import { KuaiShouCommon } from "./kuaishou/KuaiShouCommon";
import { WechatAds } from "./wechat/WechatAds";
import { WechatCommon } from "./wechat/WechatCommon";
import { WechatPay } from "./wechat/WechatPay";

type BuiltinMiniCommon = IMiniCommon & Required<Pick<IMiniCommon,
    "navigateToMiniProgram" | "createPageManager" | "getSystemInfo" | "isStartupByShortcut"
>>;
type BuiltinMiniAds = IMiniRewardAds & IMiniNativeTemplateAds & IMiniNativeAdvanceAds;

export class MiniHelper {
    /** 基础数据 */
    private static _common: BuiltinMiniCommon = null;
    /** 广告 */
    private static _ad: BuiltinMiniAds = null;
    /** 支付 */
    private static _pay: IMiniPay = null;

    public static common<T extends IMiniCommon>(): T & BuiltinMiniCommon {
        if (!this._common) {
            if (Platform.isApk233) {
                this._common = new Apk233Common();
            } else if (Platform.isHarmonyOS) {
                this._common = new HarmonyCommon();
            } else if (Platform.isWX) {
                this._common = new WechatCommon();
            } else if (Platform.isBilibili) {
                this._common = new BilibiliCommon();
            } else if (Platform.isKuaiShou) {
                this._common = new KuaiShouCommon();
            } else if (Platform.isAlipay) {
                this._common = new AlipayCommon();
            } else if (Platform.isBytedance) {
                this._common = new BytedanceCommon();
            } else if (Platform.isOppo) {
                this._common = new OppoCommon();
            }else{
                this._common = new BaseCommon();
            }
        }
        return this._common as T & BuiltinMiniCommon;
    }

    public static ad<T extends IMiniRewardAds>(): T & BuiltinMiniAds {
        if (!this._ad) {
            if (Platform.isApk233) {
                this._ad = new Apk233Ads();
            } else if (Platform.isHarmonyOS) {
                this._ad = new HarmonyAds();
            } else if (Platform.isWX) {
                this._ad = new WechatAds();
            } else if (Platform.isBilibili) {
                this._ad = new BilibiliAds();
            }else if (Platform.isKuaiShou) {
                this._ad = new KuaiShouAds();
            }  else if (Platform.isAlipay) {
                this._ad = new AlipayAds();
            } else if (Platform.isBytedance) {
                this._ad = new BytedanceAds();
            } else if (Platform.isOppo) {
                this._ad = new OppoAds();
            }else{
                this._ad = new BaseAds<any,any>();
            }
        }
        return this._ad as T & BuiltinMiniAds;
    }

    public static pay<T extends IMiniPay>(): T {
        if (!this._pay) {
            if (Platform.isWX) {
                this._pay = new WechatPay();
            } else if (Platform.isAlipay) {
                this._pay = new AlipayPay();
            } else if (Platform.isBytedance) {
                this._pay = new BytedancePay();
            }
        }
        return this._pay as T;
    }
}
