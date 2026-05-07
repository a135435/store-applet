# JTLive 模块说明

> 最后更新: 2026-05-05

## 1. 播放器模块 (`modules/player/`)

### 1.1 目录结构

```
modules/player/
├── usePlayer.ts                          # 播放器控制 Hook（主入口）
├── usePlayerRetry.ts                     # 播放器重试 Hook
├── usePlayerErrorHandler.ts              # 播放器错误处理 Hook
├── store.ts                              # 播放器状态 Store（Pinia）
├── types.ts                              # 类型定义
├── playerConstants.ts                    # 播放器常量配置
├── fatal-error.ts                        # 致命错误判断逻辑
├── PlaybackController.ts                 # 统一播放状态编排器 v3.0（策略模式驱动）
├── PlayerHealthMonitor.ts                # 播放器健康状态机 v2.1.9
├── strategies/                           # 策略模式
│   ├── createPlaybackStrategy.ts         # 播放策略工厂函数
│   ├── MpLiveM3u8PlaybackStrategy.ts     # m3u8 直播流播放策略
│   ├── MpLiveReplayMp4PlaybackStrategy.ts # mp4 回放播放策略
│   └── types.ts                          # 策略类型定义
├── services/                             # 播放器服务
│   ├── player-controller.ts              # 播放控制器（play/pause/seek）
│   ├── player-context-manager.ts         # 上下文创建、重建和类型切换
│   ├── network-monitor.ts                # 网络状态监听与自动恢复
│   ├── quality-manager.ts                # 清晰度切换与切源编排
│   ├── retry-handler.ts                  # 播放失败重试与降级决策
│   ├── source-selector.ts                # 根据 URL/协议判断播放器类型
│   ├── sourceProbe.ts                    # 播放源探测
│   ├── M3u8LiveRuntimeState.ts           # m3u8 直播运行时状态管理
│   ├── M3u8ActiveProbeRecovery.ts        # m3u8 主动探测恢复
│   └── ios-muted-recovery.ts             # iOS 静音恢复服务
├── checker/                              # 播放恢复检查
│   ├── PlaybackResumeChecker.ts          # 统一播放恢复检查器
│   ├── types.ts                          # 检查协议类型定义
│   └── index.ts                          # barrel 导出
└── utils/
    └── resolvePlayerType.ts              # 播放器类型解析工具
```

### 1.2 核心类

| 类 | 职责 |
|-----|------|
| `PlaybackController` | 统一播放状态编排器 v3.0，策略模式驱动，替代旧版 PlayerHealthMonitor |
| `PlayerHealthMonitor` | 播放器健康状态机 v2.1.9，管理超时/重试/恢复逻辑（逐步迁移到 PlaybackController） |
| `PlayerController` | 播放控制：播放、暂停、停止、跳转、全屏 |
| `PlayerContextManager` | 上下文管理：初始化、销毁、类型切换 |
| `PlayerNetworkMonitor` | 网络监控：状态监听、自动重连 |
| `QualityManager` | 画质管理：清晰度切换 |
| `PlayerRetryHandler` | 重试处理：指数退避、降级判断 |
| `PlaybackResumeChecker` | 播放恢复检查：统一恢复前的条件校验 |
| `M3u8LiveRuntimeState` | m3u8 直播运行时状态管理 |
| `M3u8ActiveProbeRecovery` | m3u8 主动探测恢复机制 |

### 1.3 使用示例

```typescript
import { usePlayer } from '@/subPackages/JTLive/modules/player/usePlayer'

const player = usePlayer({
  enableRetry: true,
  enableAutoDowngrade: true,
  enableNetworkWatch: true,
})

// 初始化播放器
await player.initialize({
  id: 'live-player-1',
  url: 'https://example.com/live.flv',
  mode: 'live',
  autoPlay: true,
})

// 播放控制
await player.play()
await player.pause()
await player.seek(60)
```

## 2. IM 模块 (`modules/im/`)

### 2.1 目录结构

```
modules/im/
├── core/
│   ├── service.ts               # 评论管理服务
│   ├── message-dispatcher.ts    # 消息分发器
│   └── connection-state-machine.ts # 连接状态机
├── hooks/
│   └── useComment.ts            # 评论 Hook
├── stores/
│   └── comment.ts               # 评论状态 Store
├── parsers/
│   └── index.ts                 # 消息解析器
├── constants/
│   └── comment.ts               # 常量定义
├── types/
│   └── *.ts                     # 类型定义
└── legacy/
    └── *.ts                     # 旧版兼容层
```

### 2.2 核心类

| 类 | 职责 |
|-----|------|
| `CommentManager` | 评论管理：发送、验证、本地回显 |
| `MessageDispatcher` | 消息分发：接收、解析、路由 |
| `MessageParser` | 消息解析：TIM 消息转标准格式 |
| `ConnectionStateMachine` | 状态机：连接状态转换 |

### 2.3 消息流程

```
IM SDK 消息 → MessageDispatcher → MessageParser → CommentStore → UI 渲染
                    │
                    ├── 控制消息 → ControlMessageQueue
                    └── 评论消息 → 现有流程
```

### 2.4 使用示例

```typescript
import { useComment } from '@/subPackages/JTLive/modules/im/hooks/useComment'

const comment = useComment()

// 获取评论列表
const { messages, messageCount } = comment

// 发送评论
await comment.sendComment('这是一条评论')

// 添加消息
comment.addMessage(newMessage)
```

## 3. 房间模块 (`modules/room/`)

### 3.1 目录结构

```
modules/room/
└── timer.ts     # 房间定时器管理器，供签到、红包、倒计时等场景复用
```

### 3.2 职责

- 房间计时管理（复用定时器，统一命名空间）

## 4. 观看会话模块 (`modules/watch/`)

> 2026-05-05 新增章节

### 4.1 目录结构

```
modules/watch/
├── index.ts                          # 模块 barrel 导出
├── types.ts                          # 观看时长系统类型定义
├── WatchSessionEngine.ts             # 观看会话引擎
├── WatchReporter.ts                  # 观看进度上报器
├── WatchLifecycleOrchestrator.ts     # 观看生命周期编排器
└── PlayerWatchGate.ts                # 播放器门禁适配器
```

### 4.2 核心类

| 类 | 职责 |
|-----|------|
| `WatchSessionEngine` | 观看会话引擎，维护 `watchedSeconds`、`isTracking`、`isMediaCompleted`，是观看型业务唯一真实时间源 |
| `WatchReporter` | 观看进度上报器，负责向服务端定期上报观看时长 |
| `WatchLifecycleOrchestrator` | 观看生命周期编排器，协调页面 hide/show 暂停恢复 |
| `PlayerWatchGate` | 播放器门禁适配器，控制恢复能否执行的统一检查入口 |

### 4.3 状态模型

```
IDLE → TRACKING → PAUSED → TRACKING（恢复）
                   ↓
                FINALIZED（结束）
```

四种状态：`IDLE`（空闲）→ `TRACKING`（计时中）→ `PAUSED`（暂停）→ `FINALIZED`（已结束）。

### 4.4 设计原则

- `watchedSeconds` 是观看型业务唯一真实时间源
- 绝对时间统一走校时体系（`hooks/useLocalTimeCalibration`）
- 页面级暂停/恢复只影响观看计时，不触发 IM 断连

## 5. 核心层 (`core/`)

### 5.1 目录结构

```
core/
├── adapters/                   # 平台适配器
│   ├── index.ts                # barrel 导出
│   ├── platform-adapter.ts
│   └── types.ts
├── cleanup/                    # 清理管理系统
│   ├── index.ts                # barrel 导出
│   ├── manager.ts
│   └── types.ts
├── constants/                  # 常量定义
│   └── player.ts
├── event/                      # 事件系统
│   ├── index.ts                # barrel 导出
│   ├── bus.ts
│   └── types.ts
├── queue/                      # 消息队列
│   ├── index.ts                # barrel 导出
│   └── ControlMessageQueue.ts
├── service-locator/            # 服务定位器
│   ├── index.ts                # barrel 导出
│   ├── locator.ts
│   └── services.ts
├── types/                      # 核心类型
│   └── player.ts
└── utils/                      # 工具函数
    ├── index.ts                # barrel 导出
    ├── env.ts                  # 运行环境识别
    ├── error.ts                # 错误包装与上下文错误
    ├── time.ts                 # 时间工具
    └── timers/
        ├── index.ts            # barrel 导出
        └── registry.ts
```

### 5.2 核心组件

| 组件 | 职责 |
|------|------|
| `EventBus` | 事件总线：跨组件通信 |
| `CleanupManager` | 清理管理：资源释放协调 |
| `ServiceLocator` | 服务定位：依赖注入容器 |
| `ControlMessageQueue` | 消息队列：控制消息缓存 |
| `TimerRegistry` | 定时器注册：统一管理定时器 |

### 5.3 事件系统

```typescript
import { useEventBus, RoomEvents } from '@/subPackages/JTLive/core/event/bus'

const eventBus = useEventBus()

// 监听事件
eventBus.on(RoomEvents.CHAT_SCROLL_TO_BOTTOM, () => {
  // 处理滚动到底部
})

// 触发事件
eventBus.emit(RoomEvents.CHAT_SCROLL_TO_BOTTOM)
```

### 5.4 清理管理

```typescript
import { CleanupManager } from '@/subPackages/JTLive/core/cleanup/manager'

const cleanupManager = new CleanupManager()

// 注册清理任务
cleanupManager.register('player', () => player.destroy())
cleanupManager.register('im', () => im.disconnect())

// 执行所有清理
cleanupManager.cleanupAll()
```
