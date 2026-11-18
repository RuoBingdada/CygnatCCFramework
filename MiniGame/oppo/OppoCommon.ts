/** OPPO 小游戏通用能力适配。 */

import { Warn } from "../../Core";
import { BaseCommon } from "../Base/BaseCommon";
import { LoginResult, TouchData, VibrateShortType } from "../interface/IMiniCommon";

type OppoPlatform = "ios" | "android" | "ohos" | "windows" | "mac" | "devtools";
type OppoUserInfo = Pick<LoginResult, "uid" | "nickName" | "avatar">;

function isMonitorEvent(event: string): event is OppoMinigame.MonitorEvent {
    return event === "load_res_begin" || event === "load_res_complete"
        || event === "game_scene" || event === "begin_click_btn";
}

export class OppoCommon extends BaseCommon {
    private _launchOptions: Record<string, any> = {};
    private _systemInfo: OppoMinigame.SystemInfo = null;
    private _userInfo: OppoUserInfo | null = null;
    private _loginGeneration = 0;
    private _reportedMonitorEvents = new Set<OppoMinigame.MonitorEvent>();
    private _monitorListenerRegistered = false;

    constructor() {
        super();
        this._launchOptions = qg.getLaunchOptionsSync?.() || {};
        this._hotLaunchOptions = this._launchOptions;
        try {
            this._hotLaunchOptions = qg.getEnterOptionsSync?.() || this._launchOptions;
        } catch (error) {
            Warn(`OPPO 读取热启动参数失败 ${this.getErrorMessage(error)}`);
        }

        qg.onShow?.((options) => {
            const nextOptions = options || {};
            this._notifyOnShow(nextOptions);
        });

        qg.onTouchStart?.((data) => this._notifyTouchStart(data as TouchData));
        qg.onTouchMove?.((data) => this._notifyTouchMove(data as TouchData));
        qg.onTouchEnd?.((data) => this._notifyTouchEnd(data as TouchData));
        qg.onTouchCancel?.((data) => this._notifyTouchCancel(data as TouchData));
    }

    public getLaunchOptions(): Record<string, any> {
        return this._launchOptions;
    }

    public getLibVersion(): string {
        return String(this.getSystemInfo()?.platformVersionCode ?? "0.0.1");
    }

    public getHostVersion(): string {
        return this.getSystemInfo()?.platformVersionName || "0.0.1";
    }

    public getPlatform(): OppoPlatform {
        return (this.getSystemInfo()?.platform || "devtools") as OppoPlatform;
    }

    public getScreenSize(): { width: number, height: number } {
        const systemInfo = this.getSystemInfo();
        return {
            width: systemInfo?.screenWidth || 0,
            height: systemInfo?.screenHeight || 0,
        };
    }

    public exitMiniProgram(): void {
        qg.exitApplication?.();
    }

    public setClipboardData(text: string): void {
        qg.setClipboardData?.({
            data: text,
            fail: (error) => Warn(`OPPO 设置剪贴板失败 ${this.getErrorMessage(error)}`),
        });
    }

    public vibrateShort(type: VibrateShortType = "medium"): void {
        qg.vibrateShort?.({ type });
    }

    public vibrateLong(): void {
        qg.vibrateLong?.();
    }

    public canAddShortcut(): boolean {
        return typeof qg !== "undefined" && typeof qg.installShortcut === "function"
            && this.supportsPlatformVersion(1040);
    }

    public addShortcut(): Promise<boolean> {
        if (!this.canAddShortcut()) return Promise.resolve(false);
        return this.requestShortcut("添加桌面图标", qg.installShortcut, () => true);
    }

    public checkShortcut(): Promise<boolean> {
        if (typeof qg === "undefined" || !this.supportsPlatformVersion(1044)) return Promise.resolve(false);
        return this.requestShortcut("检查桌面图标", qg.hasShortcutInstalled, (installed) => installed === true);
    }

    public isStartupByShortcut(): Promise<boolean> {
        if (typeof qg === "undefined" || !this.supportsPlatformVersion(1139)) return Promise.resolve(false);
        return this.requestShortcut("判断桌面启动", qg.isStartupByShortcut, (fromShortcut) => fromShortcut === true);
    }

    /** 返回最近一次登录取得的账号资料。 */
    public async getUserInfo(): Promise<OppoUserInfo | null> {
        return this._userInfo ? { ...this._userInfo } : null;
    }

    public reportEvent(event: string, _data?: Record<string, unknown>): void {
        if (!isMonitorEvent(event) || this._reportedMonitorEvents.has(event)) return;
        if (typeof qg === "undefined" || !qg.reportMonitor || !this.supportsPlatformVersion(1076)) return;
        try {
            if (!this._monitorListenerRegistered && qg.onReportMonitor) {
                qg.onReportMonitor(({ code, msg, type }) => {
                    if (code !== 0) Warn(`OPPO 启动监控上报失败 ${type}: ${code} ${msg}`);
                });
                this._monitorListenerRegistered = true;
            }
            this._reportedMonitorEvents.add(event);
            qg.reportMonitor(event);
        } catch (error) {
            this._reportedMonitorEvents.delete(event);
            Warn(`OPPO 启动监控上报失败 ${this.getErrorMessage(error)}`);
        }
    }

    public login(_force?: boolean): Promise<LoginResult> {
        const generation = ++this._loginGeneration;
        this._userInfo = null;
        return new Promise((resolve) => {
            if (!qg.login) {
                resolve({ success: false, code: "", errMsg: "当前 OPPO 小游戏环境不支持登录" });
                return;
            }

            qg.login({
                success: (result) => {
                    const data = result?.data || {};
                    const { uid, nickName, avatar } = data;
                    if (generation === this._loginGeneration) {
                        this._userInfo = uid || nickName || avatar ? { uid, nickName, avatar } : null;
                    }
                    resolve({
                        success: true,
                        // 统一 code 作为服务端换取 openid 等信息的凭证；OPPO 优先使用 token。
                        code: data.token || (data.code == null ? "" : String(data.code)),
                        token: data.token,
                        uid: data.uid,
                        nickName: data.nickName,
                        avatar: data.avatar,
                    });
                },
                fail: (error) => {
                    resolve({
                        success: false,
                        code: "",
                        errCode: this.getErrorCode(error),
                        errMsg: this.getErrorMessage(error),
                    });
                },
            });
        });
    }

    public getSystemInfo(): OppoMinigame.SystemInfo {
        if (this._systemInfo) return this._systemInfo;
        this._systemInfo = qg.getSystemInfoSync?.() || {};
        return this._systemInfo;
    }

    private supportsPlatformVersion(min: number): boolean {
        try {
            const raw = this.getSystemInfo()?.platformVersionCode;
            const version = Number(raw);
            return raw == null || raw === "" || !Number.isFinite(version) || version >= min;
        } catch {
            // 宿主无法提供版本时，以接口是否存在为准。
            return true;
        }
    }

    private requestShortcut<T>(
        action: string,
        method: ((options: OppoMinigame.CallbackOptions<T>) => void) | undefined,
        toResult: (value: T) => boolean,
    ): Promise<boolean> {
        if (typeof method !== "function") return Promise.resolve(false);
        return new Promise((resolve) => {
            const fail = (error: OppoMinigame.ErrorResult) => {
                Warn(`OPPO ${action}失败 ${this.getErrorMessage(error)}`);
                resolve(false);
            };
            try {
                method.call(qg, { success: (value: T) => resolve(toResult(value)), fail });
            } catch (error) {
                fail(error);
            }
        });
    }

    private getErrorCode(error: OppoMinigame.ErrorResult): number | undefined {
        const code = error?.errCode ?? error?.code;
        if (code == null || code === "") return undefined;
        return Number(code);
    }

    private getErrorMessage(error: OppoMinigame.ErrorResult): string {
        return error?.errMsg || error?.msg || (error instanceof Error ? error.message : "未知错误");
    }
}
