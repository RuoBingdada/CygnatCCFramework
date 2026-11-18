/**
 * @Author: Gongxh
 * @Date: 2025-04-11
 * @Description: 小游戏一些通用方法
 */

import { FeedStatusEvent, IFeedData, IFeedLaunchInfo, IFeedSubscribeOptions, IStoreFeedDataOptions } from "./IMiniFeed";
import { MiniPageManager } from "./IMiniPageManager";

export interface TouchPoint {
    identifier: number;
    screenX: number;
    screenY: number;
}

export interface TouchData {
    touches: TouchPoint[];
    changedTouches: TouchPoint[];
    timeStamp: number;
}

export interface LoginResult {
    success: boolean;
    code: string;
    /** 鸿蒙 NEXT 游戏玩家标识，必须与服务端通过授权码获得的标识核对。 */
    gamePlayerId?: string;
    /** OPPO 登录凭证。 */
    token?: string;
    /** OPPO 或 233 APK 用户标识。 */
    uid?: string;
    /** 233 APK 会话凭证，交给业务服务端校验。 */
    sid?: string;
    /** OPPO 用户昵称。 */
    nickName?: string;
    /** OPPO 用户头像地址。 */
    avatar?: string;
    /** 是否已登录（仅抖音返回） */
    isLogin?: boolean;
    /** 匿名登录凭证（仅抖音返回） */
    anonymousCode?: string;
    errCode?: number;
    errMsg?: string;
}

export interface SubscribeResult {
    success: boolean;
    data: Record<string, boolean>;
    errCode?: number;
    errMsg?: string;
}

export interface ReportSceneOptions {
    /** 场景 ID，在平台后台配置 */
    sceneId: number;
    /** 场景耗时，单位 ms */
    costTime?: number;
    /** 自定义维度数据，value 需为字符串 */
    dimension?: Record<string, string>;
    /** 自定义指标数据，value 需为数值字符串 */
    metric?: Record<string, string>;
}

/** 小游戏分享内容。imageUrlId 仅微信小游戏支持。 */
export interface ShareAppMessageOptions {
    title?: string;
    desc?: string;
    imageUrl?: string;
    imageUrlId?: string;
    query?: string;
}

/** 跳转到同平台的其他小程序或小游戏。专用字段只传给对应宿主。 */
interface NavigateToMiniProgramBaseOptions {
    path?: string;
    extraData?: Record<string, unknown>;
    /** 微信目标版本；正式版游戏只能打开正式版目标。 */
    wechatEnvVersion?: "develop" | "trial" | "release";
    /** Bilibili 目标小游戏的 vAppId，Bilibili 跳转必填。 */
    bilibiliVAppId?: string;
    /** Bilibili 目标版本；不传时打开正式版。 */
    bilibiliEnvVersion?: "dev" | "predev" | "precheck";
    /** 抖音小游戏仅支持跳转到小游戏站。 */
    bytedanceEnvVersion?: "current" | "latest";
}

/** 微信可只传 shortLink；其他平台仍需要 appId。 */
export type NavigateToMiniProgramOptions = NavigateToMiniProgramBaseOptions & (
    { appId: string; shortLink?: string } |
    { appId?: never; shortLink: string }
);

export type VibrateShortType = "heavy" | "medium" | "light";

/** 宿主系统信息的常用字段；字段是否存在取决于平台，不补造缺失数据。 */
export interface MiniSystemInfo {
    /** 设备品牌、型号及操作系统版本。 */
    brand?: string;
    model?: string;
    system?: string;
    /** 宿主返回的平台原值，不限定为 getPlatform() 的枚举。 */
    platform?: string;
    /** 宿主版本及基础库版本。 */
    version?: string;
    SDKVersion?: string;
    language?: string;
    /** 屏幕、窗口尺寸及设备像素比，沿用宿主单位。 */
    screenWidth?: number;
    screenHeight?: number;
    windowWidth?: number;
    windowHeight?: number;
    pixelRatio?: number;
    statusBarHeight?: number;
    safeArea?: {
        left: number;
        right: number;
        top: number;
        bottom: number;
        width: number;
        height: number;
    };
}

export interface IMiniCommon {
    /** 同步获取并缓存宿主系统信息；不支持时返回 null。旧版自行实现接口的适配器可不提供。 */
    getSystemInfo?(): MiniSystemInfo | null;

    /** 创建微信开放页面管理器；不支持或创建失败时返回 null。旧版自行实现接口的适配器可不提供。 */
    createPageManager?(): MiniPageManager | null;

    /** 跳转到同平台其他小程序或小游戏；宿主失败或不支持时返回 false。需由用户操作直接触发。旧版自行实现接口的适配器可不提供。 */
    navigateToMiniProgram?(options: NavigateToMiniProgramOptions): Promise<boolean>;

    /**
     * 分享
     */
    shareAppMessage(
        options: ShareAppMessageOptions,
        success?: () => void,
        fail?: (e) => void,
        complete?: () => void
    ): void;

    /**
     * 注册被动分享内容。用户触发宿主平台提供的分享入口时调用回调。
     */
    onShareAppMessage(callback: () => ShareAppMessageOptions): void;

    /**
     * 获取冷启动参数
     */
    getLaunchOptions(): Record<string, any>;
    /**
     * 获取热启动参数
     */
    getHotLaunchOptions(): Record<string, any>;

    /**
     * 添加 onShow 回调，返回回调 ID
     */
    addOnShowCallback(callback: (options: Record<string, any>) => void): number;

    /**
     * 通过 ID 移除 onShow 回调
     */
    removeOnShowCallback(id: number): void;

    /**
     * 移除全部 onShow 回调
     */
    removeAllOnShowCallbacks(): void;

    /**
     * 添加触摸开始回调，返回回调 ID
     */
    addTouchStartCallback(callback: (data: TouchData) => void): number;

    /**
     * 通过 ID 移除触摸开始回调
     */
    removeTouchStartCallback(id: number): void;

    /**
     * 添加触摸移动回调，返回回调 ID
     */
    addTouchMoveCallback(callback: (data: TouchData) => void): number;

    /**
     * 通过 ID 移除触摸移动回调
     */
    removeTouchMoveCallback(id: number): void;

    /**
     * 添加触摸结束回调，返回回调 ID
     */
    addTouchEndCallback(callback: (data: TouchData) => void): number;

    /**
     * 通过 ID 移除触摸结束回调
     */
    removeTouchEndCallback(id: number): void;

    /**
     * 添加触摸取消回调，返回回调 ID
     */
    addTouchCancelCallback(callback: (data: TouchData) => void): number;

    /**
     * 通过 ID 移除触摸取消回调
     */
    removeTouchCancelCallback(id: number): void;

    /**
     * 移除全部触摸回调
     */
    removeAllTouchCallbacks(): void;

    /**
     * 获取基础库版本号
     */
    getLibVersion(): string;

    /** 
     * 获取运行平台 合法值（ios | android | ohos | windows | mac | devtools | iPad）
     * 微信上 iPad 会返回 ios
     */
    getPlatform(): 'ios' | 'android' | 'ohos' | 'windows' | 'mac' | 'devtools' | 'iPad';

    /**
     * 获取运行类型
     * 合法值（release | debug）
     */
    getEnvType(): 'release' | 'debug';

    /** 
     * 宿主程序版本 (这里指微信、抖音、支付宝版本)
     */
    getHostVersion(): string;

    /**
     * 获取屏幕尺寸
     */
    getScreenSize(): { width: number, height: number };

    /** 
     * 退出小程序
     */
    exitMiniProgram(): void;

    /**
     * 复制到剪切板
     */
    setClipboardData(text: string): void;

    /** 震动 */
    vibrateShort(type?: VibrateShortType): void;
    /** 长震动 */
    vibrateLong(): void;

    /** 请求授权 */
    authorize(scope: string): Promise<boolean>;

    /** 是否授权 */
    isAuthorized(scope: string): Promise<boolean>;

    /** 获取用户信息 */
    getUserInfo(): Promise<any>;

    /** 获取设置 */
    getSetting(withSubscriptions?:boolean): Promise<any>;

    /** 创建用户信息按钮 */
    createUserInfoButton(options: any): any;

    /** 删除用户信息按钮 */
    destroyUserInfoBtn():void;

    /** 隐私协议授权查询 */
    requirePrivacyAuthorize(): Promise<boolean>;

    /** 请求订阅消息 */
    requestSubscribeMessage(tmplIds: string[]): Promise<SubscribeResult>;

    /** 请求系统订阅消息（仅微信支持） */
    requestSubscribeSystemMessage(msgTypeList: string[]): Promise<SubscribeResult>;

    /** 是否支持订阅消息 */
    canSubscribeMessage(): boolean;

    /** 是否支持系统订阅消息 */
    canSubscribeSystemMessage(): boolean;

    /** 检查侧边栏是否存在（仅抖音支持） */
    checkSidebar(): Promise<boolean>;

    /** 打开侧边栏（仅抖音支持） */
    openSidebar(): Promise<boolean>;

    /** 是否支持添加小游戏快捷方式到手机桌面（Bilibili、快手、抖音、OPPO 等）。 */
    canAddShortcut(): boolean;

    /** 添加小游戏快捷方式到手机桌面，调用前可先判断 canAddShortcut。 */
    addShortcut(): Promise<boolean>;

    /** 检查小游戏快捷方式是否已添加到手机桌面。 */
    checkShortcut(): Promise<boolean>;

    /** 判断本次是否由桌面图标启动。当前 OPPO 支持，失败或不支持时返回 false。 */
    isStartupByShortcut?(): Promise<boolean>;

    /** 判断游戏中心是否能够添加到支付宝首页（仅支付宝支持，基础库 2.1.57 或更高版本） */
    canAddGameCenterToMyApps(): Promise<boolean>;

    /** 添加游戏中心到支付宝首页（仅支付宝支持，调用前可先判断 canAddGameCenterToMyApps，调用后弹出确认面板需用户手动确认） */
    addGameCenterToMyApps(): Promise<boolean>;

    /**
     * 上报自定义埋点事件
     * - 支付宝：my.gameBiz.reportCustomEvent，内部判空
     * - 微信：wx.reportEvent，data 的 value 仅支持字符串与整数（bool 转 'true'/'false'，小数转整数）
     * - 抖音：tt.reportAnalytics
     * - Bilibili：bl.reportEvent，仅支持数字事件码（event 需传如 "3001"），不支持 data
     * - OPPO：仅支持四个启动监控事件，每个阶段只上报一次，不传 data
     * - 快手：不支持，空实现
     */
    reportEvent(event: string, data?: { [key: string]: any }): void;

    /** 跳转支付宝游戏中心（仅支付宝支持，my.ap.openURL 优先，否则 my.navigateToMiniProgram） */
    jumpToGameCenter(): Promise<boolean>;

    /** 是否支持启动场景值上报（支付宝不支持） */
    canReportScene(): boolean;

    /** 上报启动场景值（微信、Bilibili、快手、抖音支持，调用前可先判断 canReportScene） */
    reportScene(options: ReportSceneOptions): Promise<boolean>;

    /** 登录获取服务端凭证；OPPO 的 code 返回用于服务端换取用户信息的 token。 */
    login(force?: boolean): Promise<LoginResult>;

    /* ---------------- 推荐流直玩（Feed 直出游戏，仅抖音支持） ---------------- */

    /** 获取推荐流直玩启动信息（仅抖音）。非推荐流直玩启动（启动 scene 尾号非 3041）或其他平台返回 null */
    getFeedLaunchInfo(): IFeedLaunchInfo | null;

    /** 是否支持推荐流直玩订阅（仅抖音，基础库 3.34.0+；allScene 全场景订阅需 3.45.0+），其他平台恒为 false */
    canFeedSubscribe(allScene?: boolean): boolean;

    /** 查询推荐流直玩订阅状态（仅抖音，需先调用 login）。resolve 是否已订阅；失败或平台不支持 resolve false */
    checkFeedSubscribeStatus(options: IFeedSubscribeOptions): Promise<boolean>;

    /** 发起推荐流直玩订阅弹窗（仅抖音，需先调用 login）。全场景订阅必须由用户点击触发（touchEnd 回调中同步调用）。resolve 订阅是否成功 */
    requestFeedSubscribe(options: IFeedSubscribeOptions): Promise<boolean>;

    /** 监听 Feed 流进入/退出小游戏事件（仅抖音，基础库 3.59.0+）。返回是否注册成功；低版本或其他平台返回 false，业务可用首次触摸事件兜底 */
    onFeedStatusChange(callback: (res: FeedStatusEvent) => void): boolean;

    /** 取消监听 Feed 流进入/退出事件；不传 callback 时移除所有监听。需与 onFeedStatusChange 传入同一函数引用 */
    offFeedStatusChange(callback?: (res: FeedStatusEvent) => void): void;

    /** 存储直玩就绪状态（仅抖音，基础库 3.67.0+，面向无 server 小游戏；后台配置了 OpenAPI 的无需调用）。有频控。resolve 是否成功 */
    storeFeedData(options: IStoreFeedDataOptions): Promise<boolean>;

    /** 获取直玩就绪状态数据（仅抖音，基础库 3.67.0+）。有频控。失败或平台不支持 resolve null */
    getFeedData(scene: number, contentID: string): Promise<IFeedData | null>;
}
