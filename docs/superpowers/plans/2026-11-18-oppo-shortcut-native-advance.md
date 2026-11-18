# OPPO 桌面图标与原生自渲染 2.0 实施计划

- [x] 先补 `tests/oppo-common.test.mjs` 的图标、启动参数、用户资料及监控回归，补 `tests/oppo-native-advance-ad.test.mjs` 的广告工厂及宿主流程，确认专项因能力尚未接入而失败。
- [x] 修改 `IMiniCommon.ts`、`BaseCommon.ts`、`OppoCommon.ts` 和宿主声明，提供桌面图标与已核实的 Common 能力。
- [x] 在 `IMiniNativeAdvanceAds.ts` 建立容器、素材、组件和事件类型，修改 `IMiniAds.ts`、`BaseAds.ts`、`OppoAds.ts`、`MiniHelper.ts`、公共索引及宿主声明。通过根入口类型测试确认旧适配器仍可用。
- [x] 在 README 添加调用及释放示例，执行 `npm test`、`npm run build`、`npm run pack:check`、`git diff --check`。检查生成声明、包清单、Markdown 及实际验证结果并更新 `AGENTS.md`。

## 实际验证结果

- 首轮新增七项专项先失败后通过。补充了非字符串广告位和旧登录回调覆盖新资料两处回归，也确认先失败后通过。
- `npm test` 共 162 项通过，全量 TypeScript 检查通过。测试覆盖宿主版本、安装和启动结果、失败兜底、启动快照、资料隔离、监控上报与自渲染宿主事件流程。
- `npm run build` 成功，产物中的 OPPO 宿主声明与源码一致。从包根入口以 bundler 解析进行严格类型消费，README 示例与接口契约通过。
- 临时 npm 缓存下 `npm run pack:check -- --json` 成功，共 681 个文件，包含 OPPO 宿主声明、新增公共接口和 README。Markdown 围栏、相对链接及 `git diff --check` 通过。
- OPPO 真机桌面权限、广告填充和组件布局待验证。版本为 `0.3.14`，尚未提交。

## 后续补充托管展示

- [x] 先测试初始化时创建、默认及指定容器、仅通过加载事件推进展示、必要组件、失败和迟到回调的隔离。
- [x] 在广告初始化配置公开 `nativeAdvanceAdId` 和 `nativeAdvanceAdStyle`，实现 `showNativeAdvanceAd` 和 `destroyNativeAdvanceAd`。
- [x] 补 README 的两步使用方式及类型契约，再执行完整测试、构建、打包与差异检查。

新增四项托管回归先失败后通过。最终 `npm test` 166 项及全量类型检查通过，`npm run build`、`npm run pack:check -- --json`（681 文件）、包根入口严格类型、两种 README 用法和 `git diff --check` 通过。OPPO 真机广告填充和组件布局待验证。

## 收敛自渲染接口

- [x] 改写专项回归，验证直接展示、默认和不同尺寸、重入隔离、低版本、失败及超时。先确认旧实现五项失败。
- [x] `OppoAds.ts` 将创建移入私有方法，按每次展示传入 ID 和布局。取消自渲染专用初始化字段及公共销毁方法，展示返回可选的本次释放函数。
- [x] `IMiniNativeAdvanceAds.ts`、`BaseAds.ts`、公共索引与类型回归核对仅公开展示，README 改为直接调用示例。
- [x] 重跑完整测试、构建、包清单、根入口类型、示例和差异检查。

单入口五项回归先失败后通过。Windows 下默认并行运行出现 Node 访问冲突，系统信息专项单跑通过，全量以 `node --test --test-concurrency=1` 串行复验 165 项通过，随后全量 TypeScript 检查通过。`npm run build`、`npm run pack:check -- --json`（681 文件）、根入口严格类型、README 示例和 `git diff --check` 通过。真机填充与布局待验收。

## 版本提交

按用户要求将包清单及锁文件同步到 `0.3.15`。升版后串行全量测试 165 项、全量 TypeScript、构建、打包清单及差异检查均通过。打包清单含 681 个文件，包含 OPPO 声明和 README。

提交主题为「新增(MiniGame)：接入 OPPO 桌面图标和自渲染广告并升级到 0.3.15」。
