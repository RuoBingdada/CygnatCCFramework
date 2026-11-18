# OPPO 桌面图标与原生自渲染 2.0 接入设计

框架已有 OPPO 基础能力和原生模板广告。本次增加桌面图标、补齐已核实的 Common 能力，并公开独立的自渲染 2.0 广告入口。发布入口仍为 `MiniGame` 命名空间。

## 桌面图标及 Common

已有 `canAddShortcut`、`addShortcut`、`checkShortcut` 对应宿主的安装能力、安装请求和已安装状态。新增可选 `isStartupByShortcut`，通过 `MiniHelper.common()` 直接调用，基类返回 `false`。三个宿主接口最低版本依次为 1040、1044、1139。已知平台版本过低、缺少接口或宿主返回失败时返回 `false`；添加由业务在用户操作时发起。

构造 Common 时读取 `getEnterOptionsSync` 提供的热启动参数，后续继续从 `onShow` 更新。显式登录成功后，`getUserInfo` 读取已获得的 uid、昵称和头像；账号凭证仍通过 `login` 返回。登录失败或尚未登录时返回空。将 OPPO 的四个启动监控事件接到 `reportEvent`，每个事件只派发一次并保留宿主失败日志。自定义埋点、分享、权限设置、订阅、侧边栏和跨游戏跳转未找到等价的 OPPO 小游戏文档，保留现有兜底。

## 原生自渲染 2.0

业务通过 `MiniHelper.ad().showNativeAdvanceAd({ adUnitId, style }, res?)` 发起展示，每次可传不同的广告位和容器。容器样式使用屏幕 px，组件定位使用容器 px。省略样式时使用屏幕内居中的矩形，默认宽高上限 480 × 360 px。默认组件布局至少需要 228 × 240 px。调用时内部通过私有 `createNativeAdvanceAd` 创建实例，所需自定义广告按钮要求宿主平台版本至少为 1175。

框架以 `onLoad` 的素材为准，自动创建素材组件、AdButton、AdCloseButton、AdLogo，下载类广告加 AdPrivacy，并使用相同素材 ID 展示。宿主确认展示后回调成功，用户关闭单独通知。宿主缺失、版本不足、创建或展示失败、超时均走失败回调。加载和展示合计等待 15 秒，同一时间只允许一次展示。关闭、失败、超时或提前释放时解绑并销毁实例。调用方若在页面离开时需要提前释放，可调用展示返回的函数，函数仅影响该次请求。

迭代中曾提供直接工厂和初始化后展示两种方式。根据用户确认的调用方式，最终只公开展示入口，宿主创建与组件类型由框架内部使用。

官方文档：[桌面图标](https://ie-activity-cn.heytapimage.com/static/minigame/CN/docs/index.html#/develop/feature/install-shortcut)、[原生自渲染 2.0](https://ie-activity-cn.heytapimage.com/static/minigame/CN/docs/index.html#/develop/ad/native-advance-ad)、[生命周期](https://ie-activity-cn.heytapimage.com/static/minigame/CN/docs/index.html#/develop/system/lifecycle)、[登录](https://ie-activity-cn.heytapimage.com/static/minigame/CN/docs/index.html#/develop/feature/account)、[数据上报](https://ie-activity-cn.heytapimage.com/static/minigame/CN/docs/index.html#/develop/feature/report-monitor)。

通过宿主桩验证能力、版本限制、失败路径和可执行的加载与销毁流程。类型契约覆盖根入口、组件样式和旧适配器兼容性。真机填充、素材和组件布局由业务项目验收。
