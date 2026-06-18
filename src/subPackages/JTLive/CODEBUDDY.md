# CODEBUDDY.md This file provides guidance to CodeBuddy when working with code in this repository.

## 常用命令

- **开发（微信小程序）**: `pnpm dev:mp-weixin` — 走自定义构建链路 (`scripts/build.js` → 预构建 → `uni -p mp-weixin`)。JTLive 作为分包会自动编译进产物。
- **UAT 开发模式**: `pnpm dev:mp:uat` — 按 `env/.env.uat` 启动。
- **生产构建**: `pnpm build:mp-weixin` — 预构建 + 生成 `pages.json` 后执行 `uni build`。
- **类型检查**: `pnpm type-check` — 执行 `vue-tsc --noEmit`。当前仓库无独立测试框架。
- **静态资源同步**: `pnpm sync:cdn-images` — 同步历史图片到外部静态目录。

> 注意：修改 `env/*` 后必须重启 dev/build 进程。`src/pages.json` 是构建产物，**不要手工编辑**；页面路由应维护在 `src/routes/maps/*.map.ts` 和 `src/config/pagesConfig.ts`。

---

## 高层架构

### 定位与技术栈

**JTLive** 是 `jw-store-mp` 项目下的**直播子包（subpackage）**，基于 **Vue 3 + TypeScript + uni-app (mp-weixin)** 开发，使用 **Skyline 渲染引擎**（非 WebView）。共约 306 个文件，含 15 份架构设计文档在 `docs/` 目录。

核心能力：**直播播放器** + **IM 即时通讯（腾讯 LiteChat SDK）** + **观看计时/计费引擎** + **房间状态管理**。

### 六层分层架构

```
┌──────────────────────────────────────────────┐
│  Layer 6: Pages (页面层)                     │  Vue SFC, 生命周期编排
│  pages/check + pages/index                  │
├──────────────────────────────────────────────┤
│  Layer 5: Components (组件/弹窗层)           │  UI 渲染、用户交互
│  player / room / comment / marketing ...    │
├──────────────────────────────────────────────┤
│  Layer 4: Modules (业务能力模块层)           │  组合式 Hook + Pinia Store
│  player / im / room / watch                 │
├──────────────────────────────────────────────┤
│  Layer 3: Core (基础设施层)                  │  纯 TS Class（无框架依赖）
│  event-bus / service-locator / cleanup-mgr   │
│  control-queue / adapters / timer-registry   │
├──────────────────────────────────────────────┤
│  Layer 2: Services / Types / Constants       │  API 封装 + 类型定义
│  services/api/ + types/ + constants/         │
├──────────────────────────────────────────────┤
│  Layer 1: Utils / Cross-page Hooks          │  纯函数 + 跨页复用 Hook
│  hooks/ + utils/                             │
└──────────────────────────────────────────────┘
```

**依赖方向：上→下调用**（Pages → Components → Modules → Core）。Core 层是纯 TypeScript，不引入 Vue/Pinia/uni-api，确保可独立测试和跨平台复用。

### 核心模块

| 模块 | 路径 | 职责 |
|------|------|------|
| **player** | `modules/player/` | 播放器状态机（Idle/Loading/Playing/Error）、生命周期管理、播放控制（play/pause/seek/stop） |
| **im** | `modules/im/` | LiteChat SDK 封装、连接管理、消息收发与分发、聊天室成员管理 |
| **room** | `modules/room/` | 房间定时器（`RoomTimer`）、房间级状态 |
| **watch** | `modules/watch/` | 观看会话管理、观看时长累计、计费相关逻辑 |

### Core 基础设施

| 组件 | 路径 | 用途 |
|------|------|------|
| **EventBus** | `core/event/` | 基于 mitt 的事件总线，模块间解耦通信 |
| **ServiceLocator** | `core/service-locator/` | DI 容器，运行时注册/获取服务实例（如 PlayerService、IMService） |
| **CleanupManager** | `core/cleanup/` | 三阶段资源清理（preCleanup → doCleanup → postCleanup），防内存泄漏 |
| **ControlQueue** | `core/queue/` | 控制消息队列（串行化 play/pause/seek 等操作） |
| **Adapters** | `core/adapters/` | 平台适配器（抽象 uni-app API），支持依赖注入和 Mock 替换 |
| **TimerRegistry** | `core/utils/timer.ts` | 全局定时器注册表，统一管理所有 setTimeout/setInterval |

### 页面结构

- **`pages/check/index.vue`** — 登录中转入口，鉴权后跳转直播主页
- **`pages/index/index.vue`** — 直播主页面壳（Skyline 渲染），组合各组件
- **`pages/index/hooks/`** — 28 个页面级 Hook（如 `usePlayerLifecycle`、`useIMLifecycle`、`useWatchSession`）

页面采用 **Hook 组合模式**：主页面通过 `setup()` 调用多个页面级 Hook 编排业务流程，每个 Hook 封装单一职责的生命周期逻辑。

### 关键设计模式

1. **状态机驱动播放器**：`PlayerState` 枚举（Idle → Loading → Playing → Error → Idle），状态转移由 `PlayerStateManager` 统一管控，禁止外部直接赋值
2. **DI 容器解耦**：通过 `ServiceLocator` 注册/获取服务，Core 层不直接 import 业务模块，便于单元测试时替换为 Mock 实现
3. **三阶段清理**：页面 onHide/onUnload 时触发 CleanupManager，按序执行 preCleanup（停止新操作）→ doCleanup（释放资源）→ postCleanup（重置状态）
4. **消息队列串行化**：ControlQueue 保证 play/pause/seek 等 ControlMessage 严格串行执行，避免并发冲突
5. **事件驱动通信**：模块间通过 EventBus 解耦，事件类型定义在各模块的 `types/events.ts` 中

### 数据流

```
用户操作 / 系统事件
        │
        ▼
  Pages (onLoad/onShow)
        │  调用 Module Hook
        ▼
  Modules (Pinia Store + Composable)
        │  调用 Core Service / 发 EventBus
        ▼
  Core (纯 TS Class)
        │  通过 Adapter 调平台 API
        ▼
  uni-app API / 第三方 SDK (LiteChat)
```

### IM 模块要点

- 使用 **腾讯云 LiteChat SDK**（静态产物在 `static/lite-chat.js`）
- `IMManager` 类封装 SDK 连接、登录、消息收发
- 消息分发通过 EventBus 发布，组件按需订阅
- 支持文本/图片/礼物/点赞等消息类型

### 时间治理规范

- 所有定时器必须通过 `TimerRegistry` 注册管理，禁止裸写 `setTimeout/setInterval`
- 时间常量集中在 `constants/timing.ts`
- 房间计时使用 `RoomTimer` 类，支持暂停/恢复/重置
- 详细规则见 `docs/08-time-governance-and-timer-optimization.md`

### 文档索引

`docs/` 目录含完整架构文档：

| 文档 | 内容 |
|------|------|
| `01-architecture.md` | 分层架构总览与设计原则 |
| `02-initialization.md` | 初始化顺序与清理流程 |
| `03-modules.md` | 四大模块详细说明 |
| `04-components.md` | 组件职责划分 |
| `05-migration-from-S.md` | 从 S 分包迁移记录 |
| `08-time-governance-and-timer-optimization.md` | 时间治理规范 |
| `09-component-index.md` | 全量组件索引 |
| `10-api-reference.md` | API 参考手册 |
| `11-hooks-reference.md` | Hooks 参考手册 |

### 开发注意事项

1. **Skyline 渲染限制**：不支持部分 CSS 属性和 Web API，组件需兼容 Skyline 模式
2. **分包体积约束**：JTLive 作为 uni-app 主包外分包，注意控制包体积，大资源走 CDN
3. **Module 层可独立演进**：新增业务能力优先考虑在 `modules/` 下建模块，而非直接堆在页面或组件中
4. **Core 层保持零框架依赖**：`core/` 下代码不应 import Vue/Pinia/uni-api，确保纯净性
