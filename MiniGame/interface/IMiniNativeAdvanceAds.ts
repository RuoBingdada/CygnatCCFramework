/** 自渲染容器相对屏幕左上角的矩形。四项均使用 px。 */
export interface MiniNativeAdvanceAdRect {
    top: number;
    left: number;
    width: number;
    height: number;
}

export interface MiniNativeAdvanceAdOptions {
    adUnitId: string;
    style: MiniNativeAdvanceAdRect;
}

export interface MiniNativeAdvanceAdMaterial {
    adId: string;
    title?: string;
    desc?: string;
    logoUrl?: string;
    iconUrl?: string;
    imgUrlList?: string[];
    clickBtnTxt?: string;
    creativeType?: string | number;
    /** 值为 2 时属于下载类广告，需要 AdPrivacy。 */
    contentType?: string | number;
}

export interface MiniNativeAdvanceAdResult {
    code: number;
    msg: string;
}

export interface MiniNativeAdvanceAdLoadResult extends MiniNativeAdvanceAdResult {
    adList: MiniNativeAdvanceAdMaterial[];
}

export interface MiniNativeAdvanceAdComponentResult extends MiniNativeAdvanceAdResult {
    adId: string;
    componentId: string;
}

export interface MiniNativeAdvanceAdResizeResult extends MiniNativeAdvanceAdResult {
    top?: number;
    left?: number;
}

export interface MiniNativeAdvanceAdError {
    code?: number | string;
    msg?: string;
    errCode?: number;
    errMsg?: string;
}

type ComponentPosition = Pick<MiniNativeAdvanceAdRect, "top" | "left">;
interface ShapeStyle {
    color: string;
    borderWidth: number;
    borderColor: string;
    opacity: number;
}

interface ComponentStyleMap {
    AdText: MiniNativeAdvanceAdRect & { textStyle: "title" | "desc"; color: string; fontSize: number };
    AdImage: MiniNativeAdvanceAdRect & { imageStyle: "icon" | "img1" | "img2" | "img3"; borderRadius: number };
    AdButton: ComponentPosition & Partial<Pick<MiniNativeAdvanceAdRect, "width" | "height">> & {
        opacity: number;
        borderRadius?: number;
        borderColor?: string;
        color?: string;
        fontSize?: number;
        textColor?: string;
    };
    AdPrivacy: { privacyStyle: "light" | "dark"; fontSize: number };
    AdCloseButton: { closeStyle: "topLeft" | "bottomLeft" | "topRight" | "bottomRight" };
    AdLogo: ComponentPosition;
    Text: MiniNativeAdvanceAdRect & { text: string; color: string; fontSize: number };
    Line: ComponentPosition & { color: string; length: number; orientation: "vertical" | "horizontal" };
    Rect: MiniNativeAdvanceAdRect & ShapeStyle & { borderRadius: number };
    Circle: ComponentPosition & ShapeStyle & { radius: number };
}

/** 组件坐标相对广告容器，长度单位为 px。字体单位沿用宿主组件定义。 */
export type MiniNativeAdvanceAdComponentOptions = {
    [Type in keyof ComponentStyleMap]: {
        adId: string;
        componentType: Type;
        style: ComponentStyleMap[Type];
    }
}[keyof ComponentStyleMap];

/** OPPO 自渲染 2.0 宿主实例。 */
export interface MiniNativeAdvanceAd {
    style: MiniNativeAdvanceAdRect;
    /** 使用 onLoad 获取素材，旧宿主的加载 Promise 可能不结算。 */
    load(): Promise<unknown> | void;
    /** 加载素材并创建所需组件后，用同一个 adId 展示。 */
    show(options: { adId: string }): Promise<unknown>;
    createComponent(options: MiniNativeAdvanceAdComponentOptions): unknown;
    destroy(): void;
    onLoad(callback: (result: MiniNativeAdvanceAdLoadResult) => void): void;
    offLoad(callback: (result: MiniNativeAdvanceAdLoadResult) => void): void;
    onShow(callback: (result: unknown) => void): void;
    offShow(callback: (result: unknown) => void): void;
    onError(callback: (error: MiniNativeAdvanceAdError) => void): void;
    offError(callback: (error: MiniNativeAdvanceAdError) => void): void;
    onClick(callback: (result: MiniNativeAdvanceAdResult) => void): void;
    offClick(callback: (result: MiniNativeAdvanceAdResult) => void): void;
    onClose(callback: (result: MiniNativeAdvanceAdResult) => void): void;
    offClose(callback: (result: MiniNativeAdvanceAdResult) => void): void;
    onResize(callback: (result: MiniNativeAdvanceAdResizeResult) => void): void;
    offResize(callback: (result: MiniNativeAdvanceAdResizeResult) => void): void;
    onCreateComponentSucc(callback: (result: MiniNativeAdvanceAdComponentResult) => void): void;
    offCreateComponentSucc(callback: (result: MiniNativeAdvanceAdComponentResult) => void): void;
}

export interface IMiniNativeAdvanceAds {
    /** 创建、加载并展示指定广告。返回可选的释放函数，仅影响本次展示。 */
    showNativeAdvanceAd(
        options: IMiniShowNativeAdvanceAdOptions,
        res?: MiniNativeAdvanceAdCallback,
    ): (() => void) | undefined;
}

export interface IMiniShowNativeAdvanceAdOptions {
    adUnitId: string;
    /** 省略时使用屏幕内居中的默认矩形。 */
    style?: MiniNativeAdvanceAdRect;
}

export interface MiniNativeAdvanceAdCallback {
    /** 宿主确认展示时调用。 */
    success?: () => void;
    fail?: (errCode: number, errMsg: string) => void;
    /** 用户关闭广告时调用。 */
    onClose?: () => void;
}
