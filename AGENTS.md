# CygnatCCFramework 协作约定

本文件是仓库级协作说明。每次开始新的对话或新的改动前，先阅读本文件，再检查 `git status` 和最近提交。它记录项目的稳定约束、当前架构和需要跨对话保留的长期记忆，避免不同对话各自形成不一致的实现。

## 项目简介

CygnatCCFramework 是面向 Cocos Creator 的 TypeScript 游戏框架，当前包版本为 `0.3.15`。框架把常用能力按命名空间组织起来，提供核心工具、资源加载、事件、UI 窗口、小游戏平台适配、ECS 和网络请求等能力。

运行时由宿主 Cocos Creator 提供 `cc` 与 `cc/env` 模块。仓库中的 `types/` 只提供编译期声明，不能当作 Node.js 运行时实现。发布包的入口是 `dist/header.js`，公开类型入口是 `dist/header.d.ts`。

公共使用方式是从包根入口导入命名空间：

```ts
import { Core, Asset, Event, UI, MiniGame, ECS, Net } from "cygnat-cc-framework";

Core.enableDebugMode(true);
UI.WindowManager.showWindowByName("MainWindow");
```

包刻意不开放 `cygnat-cc-framework/UI` 一类的子路径。新增公共能力时，必须同时考虑模块索引和根入口的导出边界，不能让使用方依赖 `dist` 内部路径。

## 目录职责

| 路径 | 职责 |
| --- | --- |
| `header.ts` | 包根入口，只导出七个公共命名空间。 |
| `Core/` | Cocos 适配、平台识别、屏幕与安全区、日志、定时器、数据结构、对象池、绑定、文件工具、音频、地图寻路和通用工具。 |
| `Asset/` | Cocos 资源加载及资源键定义。 |
| `Event/` | 普通事件、事件工厂、事件管理器和全局事件。 |
| `ECS/` | 实体、组件、系统、匹配器、查询和单例能力。 |
| `MiniGame/` | 微信、支付宝、Bilibili、快手、字节跳动及兜底平台的通用能力、广告、支付和类型声明。通过 `MiniHelper` 按平台选择实现。 |
| `Net/` | HTTP 请求、任务、响应类型和网络文件读取；Socket 当前没有从 `Net/index.ts` 公开。 |
| `UI/` | 窗口、窗口组、Header、资源加载、列表组件、滚动组件、Cocos 容器和 UI 装饰器。 |
| `types/` | Cocos 运行时及全局类型声明，只参与编译，不产生运行时代码。 |
| `tests/` | Node 内置测试、TypeScript 类型契约测试，以及不依赖 Cocos 编辑器的源码结构回归测试。 |
| `scripts/` | 构建后复制小游戏类型声明，并修正 ESM 相对导入扩展名。 |
| `docs/superpowers/specs/` | 设计说明，记录问题、方案、范围和验证方式。 |
| `docs/superpowers/plans/` | 可执行计划，记录文件、步骤、命令和验收结果。 |

源码是唯一实现来源。`dist/` 是构建产物，已被 `.gitignore` 忽略；不要直接编辑或提交 `dist/`、`node_modules/` 和 Cocos 生成目录。

## 稳定架构约束

### 公共导出

- 根入口只能通过命名空间公开模块，保持 `import { Core, UI, ... } from "cygnat-cc-framework"` 这一用法稳定。
- 新增公共类、函数或类型时，先在对应模块的 `index.ts` 导出，再由 `header.ts` 维持命名空间出口；内部实现不要绕过索引暴露。
- 改动公共接口时必须检查已有调用的源兼容性，并补充或更新 `tests/` 中的类型契约测试。
- `package.json` 的 `exports` 只允许根入口和 `./package.json`。除非有明确设计和迁移方案，不增加子路径出口。

### Cocos Creator

- 默认按 Cocos Creator 3.x 的 `Node`、`Component`、`UITransform`、`UIOpacity`、`tween` 和装饰器 API 编写，具体宿主版本的差异以仓库类型声明和实际项目为准。
- 需要由编辑器直接挂载的组件使用明确的 `@ccclass("...")` 类名和 `@menu("cygnat/...")` 菜单路径。包内部组件若在业务项目编辑器中注册不稳定，优先在业务项目的 `assets` 目录写一层薄包装组件。
- 不能把 `types/cocos-creator*.d.ts` 当作运行时模拟。涉及 Cocos 生命周期、节点层级或动效的 Node 测试应使用转译后源码、最小 stub 或结构顺序断言；真正的编辑器运行行为仍需在 Cocos 项目中验证。
- 屏幕尺寸变化要同时考虑窗口、窗口组吞噬节点和 Header。UI 层级调整会改变 sibling index，不能缓存跨节点移动仍会使用的旧索引。

### UI 窗口生命周期

- `WindowGroup` 负责窗口栈、窗口的创建与销毁、窗口显示顺序和窗口组级别的触摸吞噬。
- 新实例化的窗口在异步 Header 准备完成前必须保持 inactive；`WindowBase._show()` 要在激活节点前准备缩放、透明度或无动效的初始状态。
- 窗口组吞噬节点位于动画窗口之外，跟随当前窗口组顶部窗口的下方；不能重新放回每个窗口内部，否则缩放动效会连带缩放吞噬区域。
- `WindowManager.adjustOverlayLayers()` 的顺序固定为：先调整半透明遮罩，再调整各窗口组吞噬节点，最后调整 Header 深度。任何新增层级节点都要遵守这个顺序。
- 修改窗口关闭、隐藏、替换或 Header 回调时，要覆盖异步资源加载、动画完成回调和窗口栈为空这几种状态，避免 `_windows`、窗口组名称数组和 Header 缓存失步。

### MiniGame 平台适配

- 统一接口放在 `MiniGame/interface/`，平台实现分别放在对应平台目录；不把某个平台的字段无条件传给其他平台。
- `MiniHelper` 根据 `Core.Platform` 选择实现；不支持某能力的平台使用 `Base/` 下的兜底实现，保持调用方不需要到处判断平台。
- 新增宿主 API 时同步更新 `MiniGame/types/` 的本地声明和 `scripts/copy-package-types.mjs` 的发布流程，并为公共类型补充类型测试。
- 平台 API 可能缺失或版本不同，适配层应沿用现有的可选调用和错误回调风格，不把宿主异常吞成静默成功。

## 开发、构建与验证

在仓库根目录执行以下命令：

```powershell
# 安装依赖；npm install 还会触发 prepare 构建
npm install

# 完整测试：Node 测试通过后执行 TypeScript 全量类型检查
npm test

# 生成 dist、声明文件、source map，并修正 ESM 相对导入扩展名
npm run build

# 查看 npm 包最终会包含哪些文件
npm run pack:check
```

提交前至少运行与改动相关的测试；公共 API、构建脚本或类型声明变化要运行完整的 `npm test`，涉及发布产物时再运行 `npm run build` 和 `npm run pack:check`。最后运行 `git diff --check`，并确认没有把无关改动、生成物或宿主项目文件带入提交。

当前测试使用 Node.js 内置 `node:test`，包脚本的约定是 `node --test && tsc -p tsconfig.json --noEmit`。不要只运行单个测试就声称完整测试通过。

## 编码与修改规范

- 使用现有 TypeScript ESM 风格和附近文件的格式；新注释、错误信息和面向维护者的说明使用中文。
- 先理解现有生命周期和数据结构，再修改。不要为了局部问题顺手重命名公共 API、重排目录或引入新的依赖。
- 业务行为变化要有回归测试或类型契约证明；只涉及文档的改动至少检查 Markdown 渲染结构、链接和命令是否与仓库一致。
- 修改装饰器、公共索引、平台类型或构建脚本时，必须同时检查编译输出和发布包内容。
- 不要直接修改历史提交，也不要用强制推送改写共享分支历史。需要修正历史行为时新增一个中文提交说明原因。
- 不要把单独的设计文档、实施计划或阶段性代码作为独立提交。只有完整需求实现并完成验证后，才向宿主询问是否提交；宿主主动要求提交时立即按中文提交规则执行。未得到提交指示时保留为工作区改动。

## 文档、计划与 Git 语言规则

中文是本项目文档和协作记录的强制语言：

- 新增或修改的 README、设计说明、实施计划、变更记录、代码注释和 PR 描述，正文与标题必须使用中文。代码、命令、类名、接口名和宿主 API 名称按原样保留。
- 设计说明放在 `docs/superpowers/specs/`，应写清目标、现状问题、方案、范围、兼容性和验证方式。
- 多步骤实施计划放在 `docs/superpowers/plans/`，应写清涉及文件、逐步操作、测试命令、预期结果和完成状态。计划完成后要回填实际验证结果，不能只留下空泛的待办。
- 新增文档文件名可保留日期和技术标识以便工具检索，但标题和正文必须中文；如果新文件不依赖既有工具约定，描述部分优先使用中文。
- Git 提交主题必须中文，推荐格式为 `类型(模块)：中文动词开头的结果描述`，例如 `修复(UI)：修正窗口组吞噬层级`、`测试(MiniGame)：补充被动分享契约`、`文档：记录安全区适配约束`。提交正文也必须中文。
- 现有历史提交和旧文档可能保留英文，这是不可逆历史记录的事实；不得为满足语言规则而重写共享历史。今后新增或实际修改的内容必须中文，接触旧英文文档时应在同一任务中逐步中文化相关部分。

## 长期记忆与跨对话维护

每次完成有意义的代码、接口、构建或文档改动，都要在本文件的“当前状态与变更记忆”中追加一条简短记录，至少包含日期、行为变化、主要文件和验证命令。记录只追加不删除，最新记录放在最前面；如果记录过长，再把已经稳定的历史迁移到对应设计说明或计划中，并保留链接。

开始新任务时按下面顺序恢复上下文：

1. 阅读本文件的项目约束和“当前状态与变更记忆”。
2. 查看 `git status --short --branch`、最近十条 `git log` 和相关设计/计划文档。
3. 明确本次改动涉及的公共导出、运行时平台、测试边界和发布产物。
4. 完成代码与测试后更新本文件，再创建中文提交记录。

## 当前状态与变更记忆

基线日期：2026-09-23。当前分支为 `main`，包版本为 `0.3.15`。以下是最近已经落地、后续改动必须保留的行为：

| 日期 | 已落地行为 | 主要位置 | 已有验证 |
| --- | --- | --- | --- |
| 2026-11-18 | 随 `0.3.15` 提交 OPPO 桌面图标、热启动、登录资料、启动监控与原生自渲染 2.0 展示接口。自渲染在每次展示时接收广告位与布局，宿主实例由框架管理。 | OPPO 适配、Common 与广告公共接口、宿主声明、测试、README、设计与计划、包清单及锁文件 | `node --test --test-concurrency=1`（165 项）、全量 TypeScript、build、pack:check（681 个文件，版本 0.3.15）、`git diff --check`；OPPO 真机待验收 |
| 2026-11-18 | OPPO 自渲染 2.0 只公开 `showNativeAdvanceAd({ adUnitId, style }, res?)`，每次传入广告位与可选布局。创建改为私有，取消专用初始化字段；展示返回可选的本次释放函数。版本为 `0.3.14`，尚未提交。 | `OppoAds.ts`、广告公共类型与索引、基类、README、专项测试与设计/计划 | 单入口回归先红后绿；Windows 默认并行 Node 访问冲突后，串行全量 165 项与全量类型检查通过，build、pack:check（681 文件）、根入口严格类型及 README 示例、`git diff --check` 通过；OPPO 真机待验收 |
| 2026-11-18 | OPPO 自渲染 2.0 支持初始化传入广告位后提前创建，由统一展示入口加载、组合组件和展示，关闭或异常后释放。简单入口支持可选容器宽高，原工厂支持多个广告位与自定义组件。版本为 `0.3.14`，尚未提交。 | `OppoAds.ts`、广告公共配置和类型、基类、README、专项测试与设计/计划 | 四项托管回归先红后绿，`npm test`（166 项及全量类型）、build、pack:check（681 文件）、根入口严格类型及 README 示例、`git diff --check` 通过；OPPO 真机待验收 |
| 2026-11-18 | OPPO 复用 Common 桌面图标能力并新增桌面启动查询，补齐热启动快照、显式登录资料和四个启动监控事件。新增原生自渲染 2.0 类型与带兜底的宿主工厂，支持按屏幕 px 设置容器宽高和自定义组件布局。版本为 `0.3.14`，尚未提交。 | `MiniGame/oppo/`、Common 与广告公共接口及基类、`MiniHelper.ts`、OPPO 宿主声明、专项与类型回归、README 和设计/计划 | 专项先红后绿，`npm test`（162 项及全量类型通过）、`npm run build`、临时 npm 缓存下 `npm run pack:check`（681 文件）、包根入口严格类型与 README 示例、声明复制、Markdown、`git diff --check`；OPPO 真机待验收 |
| 2026-11-11 | 233 APK 在隐私同意后支持账号初始化、统一登录及宿主切号，变更通知只含代次和原因。Android 安装器可向原广告工程追加登录 AAR。SDK 超时保留旧回调的进程级归属，已登录 Activity 销毁时通知游戏失效。 | `MiniGame/apk233/`、`native/android-233/`、`scripts/install-apk233-ads.mjs`、`docs/apk233-account.md` | `npm test` 154 项及类型通过，`npm run build`、`npm run pack:check`、`git diff --check`。官方 v3.2.24 AAR 签名编译、JVM 超时、切号及生命周期模拟、真实 Creator 3.8.5 模板安装和官方 AAR Manifest 合并通过。真机待验收。 |
| 2026-11-10 | 新增 233 APK Android 接线安装器，提供预演、安装和状态检查，随框架版本 `0.3.13` 交付。标准 Creator 3.8.5 模板接线可随项目保留并复用。 | `scripts/install-apk233-ads.mjs`、`tests/apk233-installer.test.mjs`、`docs/apk233-ads.md` | `npm test`、构建、包清单及差异检查通过。用真实 Creator 3.8.5 模板和官方 AAR 验证首次安装、检查和重复执行。 |
| 2026-11-10 | 新增 233 乐园 Android APK 渠道。广告沿用框架统一入口，通用能力走 Base，Banner 需显式配置。 | `Core/engine/Platform.ts`、`MiniGame/apk233/`、`native/android-233/`、`docs/apk233-ads.md` | `npm test` 138 项及类型检查、`npm run build`、`npm run pack:check`、`git diff --check`。官方 v1.1.1 AAR 签名编译与 JVM 生命周期模拟通过，真机实播待验收。 |
| 2026-11-03 | 用户授权提交完整 OPPO 原生模板广告并提升版本到 `0.3.12`，同步包清单和锁文件，保留四类广告接口及旧自定义适配器兼容。 | 本次 OPPO 模板广告源码、类型、测试和中文说明/设计/计划，`package.json`、`package-lock.json`；提交主题：新增(MiniGame)：接入 OPPO 原生模板广告并升级到 0.3.12 | 版本更新后 `npm test`（129 项、全量类型通过）、`npm run build`、临时 npm 缓存下 `npm run pack:check`（656 文件、版本 0.3.12）、`git diff --check`；OPPO 真机待验证 |
| 2026-11-03 | 新增 OPPO 原生模板广告统一初始化、惰性展示、隐藏、销毁及五类事件；过滤高度、复用/重建实例、取消在途展示并隔离迟到回调，非 OPPO 明确失败，旧自定义适配器保持类型兼容。版本 `0.3.11`，尚未提交。 | `IMiniNativeTemplateAds.ts`、广告聚合接口、`BaseAds.ts`、`OppoAds.ts`、`MiniHelper.ts`、公共索引、OPPO 声明、两份回归、README 与设计/计划 | 首轮七项运行时与类型契约先红后绿；最终 `npm test`（129 项、全量类型通过）、build、临时 npm 缓存下 pack:check（656 文件）、包根入口 bundler 严格类型消费、OPPO 声明复制检查、独立审查、文档检查与 `git diff --check`；未做 OPPO 真机验证 |
| 2026-11-03 | 核对 OPPO 官方原生模板广告文档，记录基于 `qg.createCustomAd` 的接入设计；方案待用户确认，尚未实施或提交，版本保持 `0.3.11`。 | `docs/superpowers/specs/2026-11-03-oppo-native-template-ad-design.md` | 官方 Markdown 参数与生命周期核对、文档代码围栏及链接检查、`git diff --check`；未运行代码测试 |
| 2026-10-22 | 用户授权将系统信息公共接口随包版本 `0.3.11` 提交；同步包清单和锁文件，保留六个平台具体类型、缓存、空值分支与基类兜底。 | 本次系统信息源码、测试和中文设计/计划、`package.json`、`package-lock.json`；提交主题：新增(MiniGame)：公开系统信息接口并升级到 0.3.11 | 版本更新后 `npm test`（120 项、全量类型通过）、`npm run build`、临时 npm 缓存下 `npm run pack:check`（652 文件、版本 0.3.11）、`git diff --check` |
| 2026-10-22 | 公开系统信息接口：六个平台现有 `getSystemInfo` 改为 public，保留宿主具体返回类型和缓存，五个平台声明原有 null 分支；`IMiniCommon` 增加可选方法以兼容旧适配器，`MiniHelper.common()` 保证可直接调用；公开通用 `MiniSystemInfo`，基类与鸿蒙无桥接时返回 null。版本仍为 `0.3.10`，尚未提交。 | 六平台 `*Common.ts`、`BaseCommon.ts`、`IMiniCommon.ts`、`MiniHelper.ts`、模块索引、`tests/minigame-system-info.*` 与对应设计/计划 | 公共类型、基类与严格空值消费回归先红后绿；`npm test`（120 项、全量类型通过）、`npm run build`、临时 npm 缓存下 `npm run pack:check`（652 文件）、生成声明和严格消费类型检查、文档结构与链接检查、`git diff --check`；未做真机验证 |
| 2026-10-10 | 用户授权将完整鸿蒙登录 r4 提交并上传，提交范围限定框架账号接口、原生生命周期、安装器、回归与中文指南；保留既有换行修复提交，目标为既有 `origin/main`，版本仍为 `0.3.10`。 | 本次鸿蒙登录全部框架文件；提交主题：新增(MiniGame)：接入鸿蒙 NEXT 游戏登录并修复初始化时序 | 已有 113 项/类型/build/pack/HAR 与真机生命周期证据；提交前 scope 审核、远端引用核对、`git diff --check`；npm 不发布、服务器不部署，本人授权成功与业务登录仍待验收 |
| 2026-10-10 | 鸿蒙登录 r4 真机确认生命周期修复生效：回调早于注册时已补执行初始化，原生状态到达 initialized/ready，unionLogin 启动官方 UIExtensionAbility；首轮返回官方取消码 `1002000004`，重试再次启动官方界面。未证明服务器登录或本人授权成功，不针对短暂黑屏的 SDK 卡死猜测改包。尚未提交。 | 鸿蒙登录实施计划与本文件；消费及设备结果由协调对话提供 | 游戏 44/44、Creator 构建 25.026 秒、账号 apply/check 与广告 check、OHPM、真实 HAP 19.682 秒、签名哈希保持、保留数据覆盖安装；后续设备 PID 14769 初始化 ready 与两次官方 UI 启动日志；本次记录 `git diff --check` |
| 2026-10-10 | 鸿蒙登录 r4 修复真机页面加载成功回调先于 ETS 服务注册约 60ms 时丢失初始化的问题：纯 TS 钩子最多登记一份合法上下文并在注册后补执行；Ability/页面销毁取消登记、代次拒绝旧加载回调，早到请求等待合法初始化边界且销毁/超时解除等待。`-98007` 与华为配置错误提示分开；安装器支持 r2/诊断版升级及宿主销毁方法常规空白，未知同名签名拒绝。尚未提交。 | 账号生命周期/服务与 Worker、客户端错误提示、账号安装器、账号测试、指南及设计/计划 | 新生命周期与错误提示回归先红后绿；`npm test`（113 项、全量类型通过）、build、pack:check；完整生命周期 TS 消费 HAR DevEco API 24 编译成功（6.725 秒）；源安装器对游戏只读 dry-run 无冲突；最终包和真机结果见登录计划，真机复验待协调对话 |
| 2026-10-10 | 真机登录持续返回 `-98007` 后新增只含固定阶段、布尔值及数字错误码的诊断日志，覆盖页面回调、TS 钩子注册、服务状态及 SDK 初始化；交付 r3-diagnostic，不改变登录控制流。首次请求早于初始化的回归已复现失败，永久修复待真机边界证据。尚未提交。 | `HarmonyAccountLifecycle.ts`、`HarmonyAccountService.ets`、安装器 ability-init 日志与旧块升级、原生测试及登录计划 | 旧 Node 测试 104 项通过、新时序回归 1 项失败（未声称完整测试通过）；全量 tsc/build 通过、桥接与安装器 13/13；DevEco TS 消费 HAR 编译 43.265 秒；诊断包内安装器夹具 apply/check 与真实游戏 dry-run 通过；文档与 `git diff --check` |
| 2026-10-10 | 补充鸿蒙登录 r2 的真实游戏消费验收：协调对话确认安装包哈希一致，实际 EntryAbility.ts 通过 HAR/Worker 钩子消费并完成 HAP 编译及签名；未配置公开 ID、未部署、未安装到手机或完成真实登录。版本 `0.3.10`，尚未提交。 | 鸿蒙登录实施计划与本文件；游戏侧结果由协调对话提供 | 游戏账号安装器 apply/check、广告 check、OHPM 安装通过；真实 `assembleHap` BUILD SUCCESSFUL（22.609 秒、退出 0）；游戏测试 43/43；根签名 build-profile 哈希未变，r1/r2 全部 dist 文件哈希一致；本次记录 `git diff --check` |
| 2026-10-10 | 鸿蒙登录 r2 按 module abilities.srcEntry 严格识别 Creator 的 EntryAbility.ts/ets 与单双引号加载回调；为 TS 入口新增纯 TS 初始化钩子，由 UI ETS 服务注入，避免 TS 直接导入 ETS 的 10605999 编译错误。无 ID 先接线及原广告保护保持不变。版本 `0.3.10`，尚未提交。 | 登录安装器与 helper、`HarmonyAccountLifecycle.ts`、HAR Worker/账号服务、账号测试、接入指南及计划 | `.ts`/双引号及非法入口先红后绿；`npm test`（104 项、类型通过）、build、pack:check、实际 r2 tgz（652 文件）包内安装器验证、独立 DevEco API 24 TS 消费 HAR 编译（6.928 秒）、真实游戏仅 dry-run 无冲突、文档检查与 diff:check；真实游戏 HAP/真机登录待宿主验收 |
| 2026-10-10 | 新增鸿蒙 NEXT 官方游戏登录、账号失效通知、主动切换与角色上报；新鲜授权码在 state 核对及合规通过后交付，单飞/迟到/重复及连续页面销毁隔离；独立登录安装器复用广告 HAR，支持无 ID 只接线、后续公开 metadata 配置并保护广告与签名。版本保持 `0.3.10`，尚未提交。 | `MiniGame/harmony/HarmonyAccount*`、`HarmonyCommon.ts`、账号公共类型、原生账号服务/队列/端点、登录安装器、`tests/harmony-account*`、`docs/harmony-account.md` 与对应设计/计划 | `npm test`（101 项通过、类型检查通过）、`npm run build`、`npm run pack:check`、实际 npm tgz（651 文件）解包与包内安装器验证、独立无 ID DevEco API 24 `assembleHar`（7.585 秒）、文档围栏/链接检查、`git diff --check`；真实后台配置、服务器交换和真机登录待验收 |
| 2026-10-10 | 鸿蒙安装器修正反射端点仅有 LF/CRLF 差异时的误冲突：清单丢失后可重新接入；只对桥接等价比较归一化换行，应用时写回包内原始内容，清单仍使用实际字节哈希；真实内容改动及 HAR 源码字节改动继续拒绝且不部分写入。版本保持 `0.3.10`。 | `scripts/install-harmony-ads.mjs`、`tests/harmony-ads-installer.test.mjs`、`docs/harmony-ads.md` 与鸿蒙实施计划 | 四项换行回归先红后绿；安装器专项 16/16；`npm test`（77 项通过、类型检查通过）、`npm run build`、临时 npm 缓存下 `npm pack --dry-run --ignore-scripts --json`（628 个文件）、Markdown 围栏与相对链接检查、`git diff --check`；提交：修复(MiniGame)：避免鸿蒙桥接换行差异误报冲突 |
| 2026-10-10 | 新增可随 npm 包交付的鸿蒙 NEXT 广告独立使用指南，并从 README 提供稳定入口；指南覆盖本地 tgz、统一 TypeScript API、Creator 原生工程生成、幂等安装器、OHPM/DevEco 构建、版本更新、正式广告位替换和常见冲突排查。版本保持 `0.3.10`。 | `docs/harmony-ads.md`、`README.md`、`package.json`、`tests/harmony-ads-package.test.mjs` | 发布包契约测试先红后绿；`npm test`（71 项通过、类型检查通过）、`npm run build`、临时 npm 缓存下 `npm pack --dry-run --ignore-scripts`（628 个文件，包含指南）、Markdown 代码围栏与相对链接检查、`git diff --check`；提交：文档(MiniGame)：补充鸿蒙广告接入指南并随包交付 |
| 2026-10-10 | OPENHARMONY 新增不假成功的激励视频与插屏适配；随包交付 Ads Kit 源码 HAR、纯 TS Worker 子入口、同步反射端点和幂等安装器。安装器可重新收编 Creator 重排后语义等价的根级唯一 `arkOptions`，拒绝重复或未知配置；展示超时保留原生广告所有权以隔离无请求 ID 的迟到广播。版本保持 `0.3.10`。 | `Core/engine/Platform.ts`、`MiniGame/harmony/`、`MiniGame/MiniHelper.ts`、`native/harmonyos-next/`、`scripts/install-harmony-ads.mjs`、`tests/harmony-ads-*`、README 与对应设计/计划 | `npm test`（71 项通过、类型检查通过）、`npm run build`、`npm run pack:check`（627 个文件）、DevEco API 24 `assembleHar`、真实宿主 `assembleHap`（20.020 秒）、r2 tgz 离线安装与游戏消费回归 6/6、Creator 产物与 HAP 内游戏 JS 哈希一致；用户在 nova12 Pro 确认激励视频和插屏可正常展示，奖励发放、提前关闭及异常路径尚未逐项验收；提交：新增(MiniGame)：接入鸿蒙 NEXT 原生广告 |
| 2026-10-09 | 包版本提升到 `0.3.10`；通过类型契约固化广告接口边界：`IMiniBannerAds` 只暴露 Banner 能力，不包含 `init`，聚合接口 `IMiniRewardAds` 继续保留统一广告初始化以兼容现有调用。 | `package.json`、`package-lock.json`、`tests/minigame-banner.typecheck.ts` | `npm test`（45 项通过、类型检查通过）、`npm run build`、`npm run pack:check`（604 个文件）、`git diff --check`；提交：发布(MiniGame)：固化 Banner 接口边界并升级到 0.3.10 |
| 2026-09-30 | 微信开放页面管理器能力随包版本 `0.3.9` 交付；提供 `createPageManager()`、公共管理器类型、其他平台 `null` 兜底及严格模式事件类型兼容。 | `MiniGame/`、`tests/minigame-page-manager.*`、`package.json`、`package-lock.json`、对应设计与计划 | `npm test`（45 项通过、类型检查通过）、严格事件回调类型检查、`npm run build`、临时 npm 缓存下 `npm run pack:check`（604 个文件）、`git diff --check`；提交：新增(MiniGame)：接入微信开放页面管理器并升级到 0.3.9 |
| 2026-09-30 | 微信新增开放页面管理器统一入口 `createPageManager()`，返回宿主原实例供业务调用 `load/show/on/off/destroy`；其他平台和低版本宿主返回 `null`。改动尚未提交。 | `MiniGame/interface/IMiniPageManager.ts`、`MiniGame/interface/IMiniCommon.ts`、`MiniGame/MiniHelper.ts`、`MiniGame/Base/BaseCommon.ts`、`MiniGame/wechat/WechatCommon.ts`、微信宿主声明、`tests/minigame-page-manager.*`、对应设计与计划 | 运行时及严格类型契约先红后绿；`npm test`（45 项通过、类型检查通过）、`npm run build`、临时 npm 缓存下 `npm run pack:check`（604 个文件）、`git diff --check` |
| 2026-09-30 | 小游戏跨应用跳转接口与微信 `shortLink` 随包版本 `0.3.8` 一同交付。 | `MiniGame/`、`tests/minigame-navigation.*`、`package.json`、`package-lock.json`、对应设计与计划 | `npm test`（42 项通过、类型检查通过）、`npm run build`、临时 npm 缓存下 `npm run pack:check`（600 个文件）、`git diff --check`；提交：新增(MiniGame)：接入跨应用跳转并升级到 0.3.8 |
| 2026-09-30 | 微信 `navigateToMiniProgram` 补充 `shortLink`，允许不传 `appId` 和 `path`；其他平台收到只有短链接的请求时返回 `false`，不调用宿主。改动尚未提交。 | `MiniGame/interface/IMiniCommon.ts`、`MiniGame/wechat/WechatCommon.ts`、其他三个跳转适配器、`MiniGame/types/lib.wx.api.d.ts`、`tests/minigame-navigation.*`、对应设计与计划 | 先红后绿；`npm test`（42 项通过）、`npm run build`、临时 npm 缓存下 `npm run pack:check`（600 个文件）、`git diff --check` |
| 2026-09-30 | MiniGame 统一接入跳转其他小程序或小游戏：微信、支付宝、Bilibili、抖音使用各自宿主接口；Bilibili 要求 `vAppId`，抖音小游戏仅支持小游戏站；快手和 OPPO 保持不支持兜底。改动尚未提交。 | `MiniGame/interface/IMiniCommon.ts`、`MiniGame/MiniHelper.ts`、`MiniGame/Base/BaseCommon.ts`、四个平台 `*Common.ts`、三份宿主声明、`tests/minigame-navigation.*`、对应设计与计划 | 先红后绿；`npm test`（40 项通过）、`npm run build`、临时 npm 缓存下 `npm run pack:check`（600 个文件）、`git diff --check` |
| 2026-09-28 | MiniGame 广告新增统一 Banner 初始化、惰性创建、显示/隐藏/销毁、尺寸与错误监听；微信、支付宝、Bilibili、快手、字节跳动和 OPPO 均接入 `createBannerAd`，并同步六份宿主类型声明。 | `MiniGame/interface/IMiniAds.ts`、`MiniGame/Base/BaseAds.ts`、六个平台 `*Ads.ts`、`MiniGame/types/`、`tests/minigame-banner.*` | `npm test`（34 项通过）、`npm run build`、工作区临时 npm 缓存重试 `npm pack --dry-run --ignore-scripts`、`git diff --check`；提交：新增(MiniGame)：接入 Banner 广告接口与六平台适配 |
| 2026-09-24 | OPPO 登录的统一 `LoginResult.code` 优先返回 token，供业务服务器换取 openid 等用户信息；同时保留 `token` 字段。 | `MiniGame/oppo/OppoCommon.ts`、`MiniGame/interface/IMiniCommon.ts`、`tests/oppo-common.test.mjs` | 待本次提交前重新验证 |
| 2026-09-23 | 已实现 OPPO 小游戏最小独立适配器：平台识别、系统基础能力、OPPO token 登录、激励广告和插屏广告；未实现的能力继续走基类兜底。版本提升到 `0.3.6`，准备提交。 | `Core/engine/Platform.ts`、`MiniGame/oppo/`、`MiniGame/MiniHelper.ts`、`MiniGame/types/lib.oppo.api.d.ts`、`package.json`、`package-lock.json` | `npm test`（30 项通过）、`npm run build`、`npm run pack:check` |
| 2026-09-23 | 记录提交边界：设计文档、实施计划和阶段性改动不单独提交，完整需求验证后再询问宿主提交。 | `AGENTS.md` | 规则检查 |
| 2026-09-23 | 建立仓库级协作约定，固定项目边界、验证流程、长期记忆维护方式，以及文档、计划和 Git 提交的中文规则。 | `AGENTS.md` | `git diff --check`、`npm test`、`npm run build`、`npm run pack:check` |
| 2026-09-21 | 新窗口在 Header 异步准备期间保持 inactive；打开缩放、渐变和无动效的初始状态在节点激活前准备，避免首帧闪现。 | `UI/core/WindowGroup.ts`、`UI/window/WindowBase.ts` | `tests/window-show-transition.test.mjs` |
| 2026-09-21 | 吞噬触摸节点从窗口内部移到窗口组；它不再跟随窗口缩放，并放在窗口组顶部窗口下方。 | `UI/core/WindowGroup.ts`、`UI/window/WindowBase.ts` | `tests/window-swallow-layer.test.mjs` |
| 2026-09-21 | 半透明遮罩、窗口组吞噬节点、Header 使用统一且固定的层级调整顺序。 | `UI/core/WindowManager.ts`、`UI/core/HeaderManager.ts` | `tests/window-swallow-layer.test.mjs` |
| 2026-09-18 | 恢复自定义节点前缀绑定行为。 | `Core/bind/AutoBind.ts` | `tests/autobind-cache.test.mjs` 与完整类型检查 |
| 2026-09-17 | 隔离 AutoBind 的绑定缓存，避免父类和子类实例互相污染。 | `Core/bind/AutoBind.ts` | `tests/autobind-cache.test.mjs` |
| 2026-09-14 | 统一小游戏被动分享回调；微信主动和被动分享支持可选 `imageUrlId`，其他平台只透传各自支持的字段。 | `MiniGame/interface/IMiniCommon.ts`、各平台 `*Common.ts` | `tests/minigame-share.test.mjs` |
| 2026-09-09 | 短震动支持 `light`、`medium`、`heavy`；字节跳动短震动和长震动分别调用对应宿主 API。 | `MiniGame/interface/IMiniCommon.ts`、各平台适配器 | `tests/minigame-vibrate-short.typecheck.ts`、`tests/bytedance-vibration.test.mjs` |
| 2026-09-04 | 安全区适配和移动端固定高度逻辑已修正；UI Header 的 Core 导入已修正。 | `Core/engine/SafeArea.ts`、相关 UI 文件 | `tests/safe-area.test.mjs` |

目前需要特别记住的工程事实：

- `npm test` 会把 `tests/*.typecheck.ts` 一并纳入 TypeScript 检查；修改小游戏接口时不要只验证运行时测试。
- `npm run build` 会复制六个平台的小游戏声明到 `dist/MiniGame/types/`，再修正相对 ESM 导入；任何新平台声明都要检查复制脚本。
- Cocos 运行时相关测试多数通过源码结构或转译 stub 验证，Node 测试通过不等于编辑器内所有场景已经运行验证。
- `Net/socket/Socket.ts` 当前未从公共 `Net` 命名空间导出；如要开放它，需要先补接口设计、类型和测试。
- 根入口封装是 2026-07-17 之后的稳定边界，业务代码不要导入内部文件路径。

后续记录模板：

```markdown
### YYYY-MM-DD：中文变更标题

- 行为：说明对使用方或运行时产生的变化。
- 文件：列出主要源码、测试和文档路径。
- 验证：列出实际执行的命令及结果。
- 提交：填写中文提交主题；未提交时写“尚未提交”。
```
