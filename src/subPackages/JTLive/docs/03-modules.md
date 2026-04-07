# JTLive 模块说明

> 最后更新: 2026-04-03

## 1. 播放器模块 (`modules/player/`)

### 1.1 目录结构

```
modules/player/
├── usePlayer.ts              # 播放器控制 Hook（主入口）
├── store.ts                  # 播放器状态 Store
├── types.ts                  # 类型定义
└── services/
    ├── player-controller.ts      # 播放控制器
    ├── player-context-manager.ts # 上下文管理器
    ├── network-monitor.ts        # 网络监控
    ├── quality-manager.ts        # 画质管理
    ├── retry-handler.ts          # 重试处理器
    └── source-selector.ts        # 播放源选择器
```

### 1.2 核心类

| 类 | 职责 |
|-----|------|
| `PlayerController` | 播放控制：播放、暂停、停止、跳转、全屏 |
| `PlayerContextManager` | 上下文管理：初始化、销毁、类型切换 |
| `PlayerNetworkMonitor` | 网络监控：状态监听、自动重连 |
| `QualityManager` | 画质管理：清晰度切换 |
| `PlayerRetryHandler` | 重试处理：指数退避、降级判断 |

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
├── timer.ts     # 计时器
├── types/       # 类型定义
└── services/    # 房间服务
```

### 3.2 职责

- 房间计时管理
- 房间状态同步
- 基础房间能力封装

## 4. 核心层 (`core/`)

### 4.1 目录结构

```
core/
├── index.ts                    # 统一导出入口
├── adapters/                   # 平台适配器
│   ├── platform-adapter.ts
│   └── types.ts
├── cleanup/                    # 清理管理系统
│   ├── manager.ts
│   └── types.ts
├── constants/                  # 常量定义
│   └── player.ts
├── event/                      # 事件系统
│   ├── bus.ts
│   └── types.ts
├── queue/                      # 消息队列
│   └── ControlMessageQueue.ts
├── service-locator/            # 服务定位器
│   ├── locator.ts
│   └── services.ts
├── types/                      # 核心类型
│   └── player.ts
└── utils/                      # 工具函数
    ├── env.ts
    ├── error.ts
    └── timers/
        └── registry.ts
```

### 4.2 核心组件

| 组件 | 职责 |
|------|------|
| `EventBus` | 事件总线：跨组件通信 |
| `CleanupManager` | 清理管理：资源释放协调 |
| `ServiceLocator` | 服务定位：依赖注入容器 |
| `ControlMessageQueue` | 消息队列：控制消息缓存 |
| `TimerRegistry` | 定时器注册：统一管理定时器 |

### 4.3 事件系统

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

### 4.4 清理管理

```typescript
import { CleanupManager } from '@/subPackages/JTLive/core/cleanup/manager'

const cleanupManager = new CleanupManager()

// 注册清理任务
cleanupManager.register('player', () => player.destroy())
cleanupManager.register('im', () => im.disconnect())

// 执行所有清理
cleanupManager.cleanupAll()
```
