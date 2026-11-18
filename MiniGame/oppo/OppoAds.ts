/** OPPO 小游戏广告适配。 */

import { Log, Warn } from "../../Core";
import { BaseAds } from "../Base/BaseAds";
import { MiniErrorCode } from "../header";
import type {
    IMiniShowNativeAdvanceAdOptions,
    MiniNativeAdvanceAd,
    MiniNativeAdvanceAdCallback,
    MiniNativeAdvanceAdComponentOptions,
    MiniNativeAdvanceAdLoadResult,
    MiniNativeAdvanceAdMaterial,
    MiniNativeAdvanceAdOptions,
    MiniNativeAdvanceAdRect,
} from "../interface/IMiniNativeAdvanceAds";
import type {
    IMiniShowNativeTemplateAdOptions,
    MiniNativeTemplateAdCallback,
    MiniNativeTemplateAdStyle,
} from "../interface/IMiniNativeTemplateAds";
import {
    IMiniRewardAdInitConfig,
    IMiniShowBannerAdOptions,
    IMiniShowRewardAdOptions,
    MiniAdCallback,
    MiniRewardAdPlacement,
} from "../interface/IMiniAds";

interface NativeTemplateState {
    ad: OppoMinigame.CustomAd;
    styleKey: string;
    unbind: Array<() => void>;
}

interface NativeTemplateRequest {
    res?: MiniNativeTemplateAdCallback;
}

interface NativeAdvanceState {
    ad: MiniNativeAdvanceAd;
    style: MiniNativeAdvanceAdRect;
    phase: "loading" | "rendering" | "showing" | "shown";
    res?: MiniNativeAdvanceAdCallback;
    timer?: ReturnType<typeof setTimeout>;
    unbind: Array<() => void>;
}

const NATIVE_ADVANCE_TIMEOUT_MS = 15_000;
const NATIVE_ADVANCE_MIN_WIDTH = 228;
const NATIVE_ADVANCE_MIN_HEIGHT = 240;

function defaultNativeAdvanceStyle(info?: OppoMinigame.SystemInfo): MiniNativeAdvanceAdRect {
    const screenWidth = info?.screenWidth > 0 ? info.screenWidth : 480;
    const screenHeight = info?.screenHeight > 0 ? info.screenHeight : 360;
    const width = Math.min(Math.floor(screenWidth), 480);
    const height = Math.min(Math.floor(screenHeight), 360);
    return { top: Math.floor((screenHeight - height) / 2), left: Math.floor((screenWidth - width) / 2), width, height };
}

/** 生成宿主组件，坐标相对广告容器。 */
function nativeAdvanceComponents(
    material: MiniNativeAdvanceAdMaterial,
    { width, height }: MiniNativeAdvanceAdRect,
): MiniNativeAdvanceAdComponentOptions[] {
    const { adId, contentType } = material;
    // 按钮左侧留出广告标识位置，官方要求宽度至少 132 px。
    const buttonWidth = Math.min(222, width - 96, height - 1);
    const components: MiniNativeAdvanceAdComponentOptions[] = [
        { adId, componentType: "Rect", style: {
            top: 0, left: 0, width, height, color: "#FFFFFFFF",
            borderRadius: 0, borderWidth: 0, borderColor: "#00000000", opacity: 1,
        } },
    ];
    if (material.title) {
        components.push({ adId, componentType: "AdText", style: {
            top: 12, left: 12, width: width - 56, height: 40, textStyle: "title", color: "#FF222222", fontSize: 14,
        } });
    }
    const body = { top: 56, left: 12, width: width - 24, height: height - 176 };
    if (material.imgUrlList?.[0] || material.iconUrl) {
        components.push({ adId, componentType: "AdImage", style: {
            ...body, imageStyle: material.imgUrlList?.[0] ? "img1" : "icon", borderRadius: 0,
        } });
    } else if (material.desc) {
        components.push({ adId, componentType: "AdText", style: {
            ...body, textStyle: "desc", color: "#FF222222", fontSize: 12,
        } });
    }
    components.push(
        { adId, componentType: "AdLogo", style: { top: height - 112, left: 12 } },
        { adId, componentType: "AdCloseButton", style: { closeStyle: "topRight" } },
        { adId, componentType: "AdButton", style: {
            top: height - 108, left: width - buttonWidth - 12, width: buttonWidth, height: 96, opacity: 1,
        } },
    );
    if (contentType === 2 || contentType === "2") {
        components.push({ adId, componentType: "AdPrivacy", style: { privacyStyle: "light", fontSize: 12 } });
    }
    return components;
}

export class OppoAds extends BaseAds<OppoMinigame.RewardedVideoAd, OppoMinigame.InterstitialAd, OppoMinigame.BannerAd> {
    private _adServiceInitialized = false;
    private _nativeTemplateAdUnitId = "";
    private _nativeTemplateState: NativeTemplateState = null;
    private _nativeTemplateRequest: NativeTemplateRequest = null;
    private _nativeAdvanceState: NativeAdvanceState | null = null;

    public init(rewardAdUnitId: string, interstitialUnitId?: string, bannerAdUnitId?: string): void;
    public init(config: IMiniRewardAdInitConfig): void;
    public init(
        rewardAdUnitIdOrConfig: string | IMiniRewardAdInitConfig,
        interstitialUnitId?: string,
        bannerAdUnitId?: string,
    ): void {
        const config = typeof rewardAdUnitIdOrConfig === "string"
            ? {
                defaultRewardAdId: rewardAdUnitIdOrConfig,
                interstitialAdId: interstitialUnitId,
                bannerAdId: bannerAdUnitId,
            }
            : (rewardAdUnitIdOrConfig || {});

        this._nativeTemplateAdUnitId = config.nativeTemplateAdId || "";
        this.destroyNativeTemplateAd();

        if (config.appId && qg.initAdService && !this._adServiceInitialized) {
            qg.initAdService({
                appId: config.appId,
                isDebug: config.isDebug,
                fail: (error) => Warn(`OPPO 广告服务初始化失败 ${this.getErrorMessage(error)}`),
            });
            this._adServiceInitialized = true;
        }

        super.init(rewardAdUnitIdOrConfig as any, interstitialUnitId, bannerAdUnitId);
    }

    public showRewardAd(options: IMiniShowRewardAdOptions, res: MiniAdCallback): void {
        const placement = options?.placement || MiniRewardAdPlacement.Default;
        if (placement !== MiniRewardAdPlacement.Default) {
            res.fail?.(MiniErrorCode.AD_NOT_INIT.code, "OPPO 当前只支持默认激励广告位");
            return;
        }
        if (!this._rewardAdUnitId || !this._rewardAd) {
            res.fail?.(MiniErrorCode.AD_NOT_INIT.code, MiniErrorCode.AD_NOT_INIT.msg);
            return;
        }
        if (this._rewardSuccess) {
            res.fail?.(MiniErrorCode.AD_PLAYING.code, MiniErrorCode.AD_PLAYING.msg);
            return;
        }

        this._rewardSuccess = res.success;
        this._rewardFail = res.fail;

        Promise.resolve(this._rewardAd.load())
            .then(() => this._rewardAd.show())
            .then(() => this._rewardListener?.onShow())
            .catch((error) => this.failReward(error));
    }

    protected createVideoAd(): OppoMinigame.RewardedVideoAd {
        if (!qg.createRewardedVideoAd) return null;
        const videoAd = qg.createRewardedVideoAd({ adUnitId: this._rewardAdUnitId });
        videoAd.onLoad(() => Log("OPPO 激励广告加载成功"));
        videoAd.onError((error) => Warn(`OPPO 激励广告失败 ${this.getErrorMessage(error)}`));
        videoAd.onClose((result) => {
            if (result?.isEnded) {
                this._rewardSuccess?.();
                this._rewardListener?.onClose();
            } else {
                this._rewardFail?.(MiniErrorCode.AD_EXIT.code, MiniErrorCode.AD_EXIT.msg);
            }
            this.reset();
        });
        return videoAd;
    }

    protected createBannerAd(options: IMiniShowBannerAdOptions): OppoMinigame.BannerAd {
        if (!qg.createBannerAd || !this._bannerAdUnitId) return null;
        return qg.createBannerAd(this.getBannerCreateOptions(options));
    }

    private createNativeAdvanceAd({ adUnitId, style }: MiniNativeAdvanceAdOptions): MiniNativeAdvanceAd | null {
        if (typeof qg === "undefined") return null;
        return qg.createNativeAdvanceAd?.({ adUnitId, style: { ...style } }) ?? null;
    }

    public showNativeAdvanceAd(
        options: IMiniShowNativeAdvanceAdOptions,
        res?: MiniNativeAdvanceAdCallback,
    ): (() => void) | undefined {
        if (this._nativeAdvanceState) {
            res?.fail?.(MiniErrorCode.AD_PLAYING.code, MiniErrorCode.AD_PLAYING.msg);
            return;
        }
        const result = this.prepareNativeAdvance(options);
        if (!("ad" in result)) {
            res?.fail?.(result.code, result.msg);
            return;
        }

        const state = result;
        this._nativeAdvanceState = state;
        state.res = res;
        state.timer = setTimeout(() => {
            this.failNativeAdvance(state, MiniErrorCode.AD_TIMEOUT.code, "OPPO 原生自渲染 2.0 广告请求超时");
        }, NATIVE_ADVANCE_TIMEOUT_MS);
        try {
            this.bindNativeAdvanceEvents(state);
            if (this._nativeAdvanceState === state && state.phase === "loading") {
                // 部分旧宿主只发送 onLoad，加载 Promise 只用于捕获失败。
                Promise.resolve(state.ad.load()).catch((error) => {
                    if (state.phase === "loading") this.failNativeAdvanceWithError(state, error);
                });
            }
        } catch (error) {
            this.failNativeAdvanceWithError(state, error);
        }
        return this._nativeAdvanceState === state ? () => this.cancelNativeAdvance(state) : undefined;
    }

    private cancelNativeAdvance(state: NativeAdvanceState): void {
        if (this._nativeAdvanceState !== state) return;
        this.releaseNativeAdvance(state);
        if (this.isNativeAdvancePending(state)) {
            state.res?.fail?.(MiniErrorCode.AD_EXIT.code, "原生自渲染 2.0 广告请求已取消");
        }
    }

    private prepareNativeAdvance(options: IMiniShowNativeAdvanceAdOptions): NativeAdvanceState | { code: number; msg: string } {
        const adUnitId = typeof options?.adUnitId === "string" ? options.adUnitId.trim() : "";
        if (!adUnitId) return { code: MiniErrorCode.AD_NOT_INIT.code, msg: "请提供原生自渲染 2.0 广告位 ID" };
        try {
            const info = typeof qg === "undefined" ? undefined : qg.getSystemInfoSync?.();
            const rawVersion = info?.platformVersionCode;
            const version = Number(rawVersion);
            if (rawVersion != null && rawVersion !== "" && Number.isFinite(version) && version < 1175) {
                return { code: MiniErrorCode.VERSION_LOW.code, msg: "原生自渲染 2.0 广告要求 OPPO 平台版本 1175 或以上" };
            }
            const { top, left, width, height } = options.style ?? defaultNativeAdvanceStyle(info);
            if (![top, left, width, height].every(Number.isFinite) || top < 0 || left < 0) {
                return { code: MiniErrorCode.AD_NOT_INIT.code, msg: "原生自渲染 2.0 广告容器坐标或宽高无效" };
            }
            // 默认组件布局需要留出素材区域和宿主按钮的最小尺寸。
            if (width < NATIVE_ADVANCE_MIN_WIDTH || height < NATIVE_ADVANCE_MIN_HEIGHT) {
                return { code: MiniErrorCode.AD_NOT_INIT.code,
                    msg: `默认组件布局要求容器至少 ${NATIVE_ADVANCE_MIN_WIDTH} × ${NATIVE_ADVANCE_MIN_HEIGHT} px` };
            }
            const style = { top, left, width, height };
            const ad = this.createNativeAdvanceAd({ adUnitId, style });
            if (!ad) return { code: MiniErrorCode.AD_NOT_INIT.code, msg: "OPPO 原生自渲染 2.0 广告无法创建" };
            return { ad, style, phase: "loading", unbind: [] };
        } catch (error) {
            const [code, msg] = this.getNativeAdError(error);
            return { code, msg };
        }
    }

    private bindNativeAdvanceEvents(state: NativeAdvanceState): void {
        const { ad } = state;
        const onLoad = (result: MiniNativeAdvanceAdLoadResult) => this.renderNativeAdvance(state, result);
        const onShow = () => this.completeNativeAdvanceShow(state);
        const onError = (error: unknown) => this.failNativeAdvanceWithError(state, error);
        const onClose = () => {
            if (this._nativeAdvanceState !== state || (state.phase !== "showing" && state.phase !== "shown")) return;
            this.releaseNativeAdvance(state);
            if (state.phase === "showing") {
                state.res?.fail?.(MiniErrorCode.AD_EXIT.code, "原生自渲染 2.0 广告在确认展示前关闭");
            }
            state.res?.onClose?.();
        };
        state.unbind.push(() => ad.offError(onError));
        ad.onError(onError);
        if (this._nativeAdvanceState !== state) return;
        state.unbind.push(() => ad.offShow(onShow));
        ad.onShow(onShow);
        if (this._nativeAdvanceState !== state) return;
        state.unbind.push(() => ad.offClose(onClose));
        ad.onClose(onClose);
        if (this._nativeAdvanceState !== state) return;
        state.unbind.push(() => ad.offLoad(onLoad));
        ad.onLoad(onLoad);
    }

    private renderNativeAdvance(state: NativeAdvanceState, result: MiniNativeAdvanceAdLoadResult): void {
        if (this._nativeAdvanceState !== state || state.phase !== "loading") return;
        const material = Array.isArray(result?.adList)
            ? result.adList.find((item) => typeof item?.adId === "string" && item.adId.length > 0)
            : undefined;
        if (result?.code !== 0 || !material) {
            this.failNativeAdvance(state, result?.code || MiniErrorCode.AD_NOT_INIT.code, result?.msg || "原生自渲染 2.0 广告素材为空");
            return;
        }

        state.phase = "rendering";
        try {
            for (const component of nativeAdvanceComponents(material, state.style)) {
                if (this._nativeAdvanceState !== state) return;
                state.ad.createComponent(component);
            }
            if (this._nativeAdvanceState !== state) return;
            state.phase = "showing";
            Promise.resolve(state.ad.show({ adId: material.adId })).then(
                () => this.completeNativeAdvanceShow(state),
                (error) => {
                    if (state.phase === "showing") this.failNativeAdvanceWithError(state, error);
                },
            );
        } catch (error) {
            this.failNativeAdvanceWithError(state, error);
        }
    }

    private completeNativeAdvanceShow(state: NativeAdvanceState): void {
        if (this._nativeAdvanceState !== state || state.phase !== "showing") return;
        state.phase = "shown";
        clearTimeout(state.timer);
        try { state.res?.success?.(); } catch (error) {
            Warn(`OPPO 原生自渲染 2.0 广告展示回调失败 ${this.getNativeAdError(error)[1]}`);
        }
    }

    private isNativeAdvancePending(state: NativeAdvanceState): boolean {
        return state.phase === "loading" || state.phase === "rendering" || state.phase === "showing";
    }

    private failNativeAdvanceWithError(state: NativeAdvanceState, error: unknown): void {
        const [code, message] = this.getNativeAdError(error);
        this.failNativeAdvance(state, code, message);
    }

    private failNativeAdvance(state: NativeAdvanceState, code: number, message: string): void {
        if (this._nativeAdvanceState !== state) return;
        this.releaseNativeAdvance(state);
        if (this.isNativeAdvancePending(state) && state.res?.fail) {
            try { state.res.fail(code, message); } catch (error) {
                Warn(`OPPO 原生自渲染 2.0 广告失败回调异常 ${this.getNativeAdError(error)[1]}`);
            }
        } else {
            Warn(`OPPO 原生自渲染 2.0 广告失败 ${code} ${message}`);
        }
    }

    private releaseNativeAdvance(state: NativeAdvanceState): void {
        this._nativeAdvanceState = null;
        clearTimeout(state.timer);
        for (const unbind of state.unbind) {
            try { unbind(); } catch (error) {
                Warn(`OPPO 原生自渲染 2.0 广告解绑失败 ${this.getNativeAdError(error)[1]}`);
            }
        }
        try { state.ad.destroy(); } catch (error) {
            Warn(`OPPO 原生自渲染 2.0 广告销毁失败 ${this.getNativeAdError(error)[1]}`);
        }
    }

    public showNativeTemplateAd(options?: IMiniShowNativeTemplateAdOptions, res?: MiniNativeTemplateAdCallback): void {
        if (this._nativeTemplateRequest) {
            res?.fail?.(MiniErrorCode.AD_PLAYING.code, MiniErrorCode.AD_PLAYING.msg);
            return;
        }
        if (!this._nativeTemplateAdUnitId || typeof qg === "undefined" || !qg.createCustomAd) {
            const message = !this._nativeTemplateAdUnitId ? MiniErrorCode.AD_NOT_INIT.msg : "OPPO 原生模板广告接口不可用";
            res?.fail?.(MiniErrorCode.AD_NOT_INIT.code, message);
            this._nativeTemplateListener?.onError?.(MiniErrorCode.AD_NOT_INIT.code, message);
            return;
        }

        const request: NativeTemplateRequest = { res };
        this._nativeTemplateRequest = request;
        try {
            const style = this.cloneNativeTemplateStyle(options?.style);
            const styleKey = JSON.stringify(style || {});
            if (this._nativeTemplateState && this._nativeTemplateState.styleKey !== styleKey) {
                this.releaseNativeTemplateState();
            }
            if (!this._nativeTemplateState) {
                const ad = qg.createCustomAd({
                    adUnitId: this._nativeTemplateAdUnitId,
                    ...(style ? { style } : {}),
                });
                if (!ad) throw new Error("OPPO 原生模板广告创建失败");
                const state: NativeTemplateState = { ad, styleKey, unbind: [] };
                this._nativeTemplateState = state;
                this.bindNativeTemplateEvents(state);
            }
            const state = this._nativeTemplateState;
            // show 自行请求加载；宿主没有单独的 load 方法。
            Promise.resolve(state.ad.show()).then(() => {
                if (this._nativeTemplateState !== state || this._nativeTemplateRequest !== request) return;
                this._nativeTemplateRequest = null;
                request.res?.success?.();
            }, (error) => {
                if (this._nativeTemplateState === state && this._nativeTemplateRequest === request) {
                    this.failNativeTemplate(error);
                }
            });
        } catch (error) {
            if (this._nativeTemplateRequest === request) this.failNativeTemplate(error);
        }
    }

    public hideNativeTemplateAd(): void {
        // 尚未展示完成时销毁实例，防止迟到的展示覆盖隐藏意图。
        if (this._nativeTemplateRequest) {
            this.destroyNativeTemplateAd();
            return;
        }
        const state = this._nativeTemplateState;
        if (!state) return;
        try {
            state.ad.hide();
        } catch (error) {
            if (this._nativeTemplateState === state) this.failNativeTemplate(error);
        }
    }

    public destroyNativeTemplateAd(): void {
        const request = this._nativeTemplateRequest;
        this._nativeTemplateRequest = null;
        this.releaseNativeTemplateState();
        request?.res?.fail?.(MiniErrorCode.AD_EXIT.code, "原生模板广告请求已取消");
    }

    private cloneNativeTemplateStyle(style?: MiniNativeTemplateAdStyle): MiniNativeTemplateAdStyle | undefined {
        if (!style) return undefined;
        const result: MiniNativeTemplateAdStyle = {};
        for (const key of ["top", "left", "width"] as const) {
            if (style[key] !== undefined) result[key] = style[key];
        }
        return result;
    }

    private bindNativeTemplateEvents(state: NativeTemplateState): void {
        const { ad } = state;
        const active = () => this._nativeTemplateState === state;
        const onLoad = () => { if (active()) this._nativeTemplateListener?.onLoad?.(); };
        const onShow = () => { if (active()) this._nativeTemplateListener?.onShow?.(); };
        const onHide = () => { if (active()) this._nativeTemplateListener?.onHide?.(); };
        const onClick = (event: OppoMinigame.CustomAdClickEvent) => {
            if (active()) this._nativeTemplateListener?.onClick?.(event);
        };
        const onError = (error: OppoMinigame.ErrorResult) => { if (active()) this.failNativeTemplate(error); };
        // 逐项登记，注册中途抛错也能解绑已经注册的监听。
        state.unbind.push(() => ad.offLoad?.(onLoad));
        ad.onLoad?.(onLoad);
        state.unbind.push(() => ad.offShow?.(onShow));
        ad.onShow?.(onShow);
        state.unbind.push(() => ad.offHide?.(onHide));
        ad.onHide?.(onHide);
        state.unbind.push(() => ad.offClick?.(onClick));
        ad.onClick?.(onClick);
        state.unbind.push(() => ad.offError?.(onError));
        ad.onError?.(onError);
    }

    private releaseNativeTemplateState(): void {
        const state = this._nativeTemplateState;
        this._nativeTemplateState = null;
        if (!state) return;
        for (const unbind of state.unbind) {
            try { unbind(); } catch (error) { Warn(`OPPO 原生模板广告解绑失败 ${this.getNativeAdError(error)[1]}`); }
        }
        try { state.ad.destroy(); } catch (error) {
            Warn(`OPPO 原生模板广告销毁失败 ${this.getNativeAdError(error)[1]}`);
        }
    }

    private failNativeTemplate(error: unknown): void {
        const [code, message] = this.getNativeAdError(error);
        const request = this._nativeTemplateRequest;
        this._nativeTemplateRequest = null;
        this.releaseNativeTemplateState();
        request?.res?.fail?.(code, message);
        this._nativeTemplateListener?.onError?.(code, message);
    }

    private getNativeAdError(error: any): [number, string] {
        const rawCode = error?.errCode ?? error?.code;
        const code = rawCode == null || rawCode === "" ? NaN : Number(rawCode);
        return [Number.isFinite(code) ? code : MiniErrorCode.AD_NOT_INIT.code,
            String(error?.errMsg || error?.msg || error?.message || MiniErrorCode.AD_NOT_INIT.msg)];
    }

    public showInterstitialAd(res?: { success?: () => void; fail?: (errCode: number, errMsg: string) => void }): void {
        if (!this._interstitialAdUnitId || !this._interstitialAd) {
            res?.fail?.(MiniErrorCode.AD_NOT_INIT.code, MiniErrorCode.AD_NOT_INIT.msg);
            return;
        }

        this._interstitialAdSuccess = res?.success;
        this._interstitialAdFail = res?.fail;

        Promise.resolve(this._interstitialAd.load())
            .then(() => this._interstitialAd.show())
            .then(() => this._interstitialListener?.onShow())
            .catch((error) => this.failInterstitial(error));
    }

    protected createInterstitialAd(): OppoMinigame.InterstitialAd {
        if (!qg.createInterstitialAd) return null;
        const interstitialAd = qg.createInterstitialAd({ adUnitId: this._interstitialAdUnitId });
        interstitialAd.onLoad(() => Log("OPPO 插屏广告加载成功"));
        interstitialAd.onError((error) => Warn(`OPPO 插屏广告失败 ${this.getErrorMessage(error)}`));
        interstitialAd.onClose(() => {
            this._interstitialAdSuccess?.();
            this._interstitialListener?.onClose();
            this.clearInterstitialCallbacks();
        });
        return interstitialAd;
    }

    private failReward(error: OppoMinigame.ErrorResult): void {
        this._rewardFail?.(this.getErrorCode(error), this.getErrorMessage(error));
        this.reset();
    }

    private failInterstitial(error: OppoMinigame.ErrorResult): void {
        this._interstitialAdFail?.(this.getErrorCode(error), this.getErrorMessage(error));
        this.clearInterstitialCallbacks();
    }

    private clearInterstitialCallbacks(): void {
        this._interstitialAdSuccess = null;
        this._interstitialAdFail = null;
    }

    private getErrorCode(error: OppoMinigame.ErrorResult): number {
        const code = error?.errCode ?? error?.code;
        return code == null || code === "" ? MiniErrorCode.AD_NOT_INIT.code : Number(code);
    }

    private getErrorMessage(error: OppoMinigame.ErrorResult): string {
        return error?.errMsg || error?.msg || MiniErrorCode.AD_NOT_INIT.msg;
    }
}
