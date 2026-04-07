# Core 层依赖说明

> **创建日期**: 2026-04-01
> **目标**: 说明 BasePlayer 和 CommentList 组件的 Core 层依赖

---

## 一、依赖关系总览

```
┌─────────────────────────────────────────────────────────────┐
│                    组件依赖关系                              │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  BasePlayer.vue                                             │
│  ├── @jiuwei/livecore-core                                  │
│  │   ├── PlayerType (枚举)                                  │
│  │   ├── tryUseLiveRoomContext() (上下文)                   │
│  │   └── PlayerError (类型)                                 │
│  └── 外部依赖                                               │
│      ├── hls.js (H5 HLS 支持)                               │
│      └── flv.js (H5 FLV 支持)                               │
│                                                             │
│  CommentList/index.vue                                      │
│  ├── @jiuwei/livecore-core                                  │
│  │   ├── useComment() (评论管理)                            │
│  │   ├── useLiveRoomContext() (上下文)                      │
│  │   └── RoomEvents (事件枚举)                              │
│  └── 外部依赖                                               │
│      └── z-paging (滚动组件)                                │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 二、BasePlayer.vue 依赖详情

### 2.1 导入依赖

```typescript
// BasePlayer.vue 需要的导入
import type { PlayerError } from '@jiuwei/livecore-core'
import {
  PlayerType,
  tryUseLiveRoomContext,
} from '@jiuwei/livecore-core'
```

### 2.2 依赖的 Core 层模块

#### PlayerType 枚举

**来源**: `📦 复用-livecore` - `livecore-extract/core/constants/`

**作用**: 定义播放器类型

```typescript
// core/constants/player.ts
export enum PlayerType {
  LIVE_PLAYER = 'live-player',  // 直播播放器
  VIDEO = 'video',              // 录播播放器
}
```

**最小实现**（如果不想引入完整 Core）:

```typescript
// src/subPackages/S/Demo/components/LiveCore/core/constants/player.ts
export enum PlayerType {
  LIVE_PLAYER = 'live-player',
  VIDEO = 'video',
}
```

---

#### tryUseLiveRoomContext 函数

**来源**: `📦 复用-livecore` - `livecore-extract/modules/room/composables/`

**作用**: 获取直播间上下文（包含播放器控制方法）

**原始实现**:
```typescript
// livecore-extract/modules/room/composables/useLiveRoomContext.ts
export function tryUseLiveRoomContext() {
  const context = inject<LiveRoomContext | null>(LIVE_ROOM_CONTEXT_KEY, null)
  return context
}
```

**BasePlayer 中的使用**:
```typescript
// BasePlayer.vue 中的使用
const context = tryUseLiveRoomContext()

if (!context) {
  throw new Error('[BasePlayer] 必须在 useLiveRoomProvider 内部使用')
}

// 使用 context 中的播放器方法
const {
  initialize: initPlayer,
  play,
  pause,
  stop,
  seek,
  destroy,
  isReady,
  isPlaying,
} = context.player
```

**最小实现**（如果不想引入完整 Provider）:

```typescript
// src/subPackages/S/Demo/components/LiveCore/core/context/usePlayerContext.ts
import { inject, ref, type Ref } from 'vue'

export interface PlayerContext {
  initialize: (options: any) => Promise<void>
  play: () => void
  pause: () => void
  stop: () => void
  seek: (position: number) => void
  destroy: () => void
  isReady: Ref<boolean>
  isPlaying: Ref<boolean>
}

const PLAYER_CONTEXT_KEY = Symbol('player-context')

export function providePlayerContext(context: PlayerContext) {
  provide(PLAYER_CONTEXT_KEY, context)
}

export function tryUsePlayerContext(): PlayerContext | null {
  return inject<PlayerContext | null>(PLAYER_CONTEXT_KEY, null)
}
```

---

#### PlayerError 类型

**来源**: `📦 复用-livecore` - `livecore-extract/core/types/`

**作用**: 播放器错误类型定义

```typescript
// core/types/player.ts
export interface PlayerError {
  code: string | number
  message: string
  errMsg?: string
  fatal?: boolean
  type?: string
  playerType?: 'live-player' | 'video'
  src?: string
}
```

**最小实现**:
```typescript
// src/subPackages/S/Demo/components/LiveCore/core/types/player.ts
export interface PlayerError {
  code: string | number
  message: string
  errMsg?: string
  fatal?: boolean
  type?: string
  playerType?: 'live-player' | 'video'
  src?: string
}
```

---

### 2.3 外部依赖

| 依赖 | 用途 | 平台 | 加载方式 |
|------|------|------|----------|
| hls.js | HLS 流播放 | H5 | CDN 动态加载 |
| flv.js | FLV 流播放 | H5 | CDN 动态加载 |
| z-paging | 滚动列表 | 小程序 | npm 安装 |

**小程序端无需 hls.js 和 flv.js**，使用原生 `live-player` 和 `video` 组件。

---

## 三、CommentList 依赖详情

### 3.1 导入依赖

```typescript
// CommentList/index.vue 需要的导入
import {
  RoomEvents,
  useComment,
  useLiveRoomContext,
} from '@jiuwei/livecore-core'
```

### 3.2 依赖的 Core 层模块

#### useComment 函数

**来源**: `📦 复用-livecore` - `livecore-extract/modules/im/hooks/`

**作用**: 评论管理 Hook

**原始实现**（简化版）:
```typescript
// livecore-extract/modules/im/hooks/useComment.ts
export function useComment() {
  const commentStore = useCommentStore()

  return {
    messages: computed(() => commentStore.messages),
    sendComment: async (content: string) => {
      // 发送评论逻辑
    },
    clearComments: () => {
      commentStore.clearMessages()
    },
    isBanned: computed(() => commentStore.isBanned),
    muteAll: computed(() => commentStore.muteAll),
  }
}
```

**适配现有项目**:

由于现有项目已有 `useComment` 实现，可以创建适配器：

```typescript
// src/subPackages/S/Demo/components/LiveCore/core/adapters/useCommentAdapter.ts
import { computed } from 'vue'
import { useComment as useOriginalComment } from '@/subPackages/S/Demo/components/CourseCommentWrapper/hooks/useComment'

export function useComment() {
  const { commentsPoolReactive, handleCommentSend, isUserBlockedRef } = useOriginalComment()

  return {
    // 适配现有数据结构
    messages: computed(() => commentsPoolReactive.list),
    sendComment: handleCommentSend,
    clearComments: () => {
      commentsPoolReactive.list = []
    },
    isBanned: isUserBlockedRef,
    muteAll: computed(() => false), // 根据实际情况适配
  }
}
```

---

#### useLiveRoomContext 函数

**来源**: `📦 复用-livecore` - `livecore-extract/modules/room/composables/`

**作用**: 获取直播间上下文（包含房间信息和事件总线）

**CommentList 中的使用**:
```typescript
// CommentList/index.vue 中的使用
const { roomInfo, eventBus } = useLiveRoomContext()

const { isLiveMode, liveDetail } = roomInfo
```

**最小实现**:

```typescript
// src/subPackages/S/Demo/components/LiveCore/core/context/useRoomContext.ts
import { inject, provide, reactive, ref, type Ref } from 'vue'
import { useEventBus } from '../event'

const ROOM_CONTEXT_KEY = Symbol('room-context')

export interface RoomInfo {
  isLiveMode: Ref<boolean>
  liveDetail: Ref<any>
  roomId: Ref<string>
}

export interface RoomContext {
  roomInfo: RoomInfo
  eventBus: ReturnType<typeof useEventBus>
}

export function provideRoomContext(context: RoomContext) {
  provide(ROOM_CONTEXT_KEY, context)
}

export function useLiveRoomContext(): RoomContext {
  const context = inject<RoomContext>(ROOM_CONTEXT_KEY)
  if (!context) {
    throw new Error('[useLiveRoomContext] 必须在 Provider 内部使用')
  }
  return context
}
```

---

#### RoomEvents 枚举

**来源**: `📦 复用-livecore` - `livecore-extract/core/event/`

**作用**: 定义房间事件类型

```typescript
// core/event/types.ts
export enum RoomEvents {
  CHAT_SCROLL_TO_BOTTOM = 'chat:scroll-to-bottom',
  PLAYER_ERROR = 'player:error',
  LIVE_START = 'live:start',
  LIVE_END = 'live:end',
  // ...
}
```

**最小实现**:

```typescript
// src/subPackages/S/Demo/components/LiveCore/core/event/types.ts
export enum RoomEvents {
  CHAT_SCROLL_TO_BOTTOM = 'chat:scroll-to-bottom',
  PLAYER_ERROR = 'player:error',
  LIVE_START = 'live:start',
  LIVE_END = 'live:end',
  ONLINE_COUNT_CHANGE = 'online:count-change',
}
```

---

### 3.3 事件总线实现

**来源**: `📦 复用-livecore` - `livecore-extract/core/event/`

**作用**: 模块间通信

```typescript
// src/subPackages/S/Demo/components/LiveCore/core/event/index.ts
import mitt from 'mitt'
import type { Emitter } from 'mitt'
import { RoomEvents } from './types'

type Events = {
  [RoomEvents.CHAT_SCROLL_TO_BOTTOM]: void
  [RoomEvents.PLAYER_ERROR]: { code: string; message: string }
  [RoomEvents.LIVE_START]: void
  [RoomEvents.LIVE_END]: void
}

export function useEventBus(): Emitter<Events> {
  return mitt<Events>()
}
```

---

## 四、最小化引入方案

### 4.1 必须引入的文件

如果选择最小化引入，只需复制以下文件：

```
livecore-extract/
├── ui/components/core/player/player-engine/internal/
│   └── BasePlayer.vue              # ⭐ 必须
├── ui/components/core/comment/CommentList/
│   └── index.vue                   # ⭐ 必须
└── core/
    ├── event/
    │   ├── index.ts                # 事件总线
    │   └── types.ts                # 事件类型
    ├── constants/
    │   └── player.ts               # PlayerType 枚举
    └── types/
        └── player.ts               # PlayerError 类型
```

### 4.2 需要自己实现的适配器

```typescript
// 1. 播放器上下文适配器
// src/subPackages/S/Demo/components/LiveCore/core/adapters/playerContext.ts

// 2. 评论适配器
// src/subPackages/S/Demo/components/LiveCore/core/adapters/useCommentAdapter.ts

// 3. 房间上下文适配器
// src/subPackages/S/Demo/components/LiveCore/core/adapters/roomContext.ts
```

---

## 五、依赖安装

### 5.1 npm 依赖

```bash
# 必须安装
pnpm add mitt z-paging

# 类型定义（如果没有）
pnpm add -D @types/mitt
```

### 5.2 小程序组件配置

```json
// pages.json
{
  "easycom": {
    "autoscan": true,
    "custom": {
      "^z-paging$": "z-paging/components/z-paging/z-paging.vue"
    }
  }
}
```

---

## 六、引入决策树

```
开始
  │
  ├── 是否引入完整 livecore-extract？
  │   │
  │   ├── 是 → 复制整个 livecore-extract 目录
  │   │        配置 @jiuwei/livecore-core 别名
  │   │
  │   └── 否 → 最小化引入
  │            │
  │            ├── 复制 BasePlayer.vue
  │            ├── 复制 CommentList/index.vue
  │            ├── 复制 core/event/
  │            ├── 复制 core/constants/player.ts
  │            ├── 复制 core/types/player.ts
  │            └── 实现适配器
  │
  └── 验证功能
       │
       ├── BasePlayer 能播放？
       │   ├── 是 → 继续
       │   └── 否 → 检查依赖和适配器
       │
       └── CommentList 能显示？
           ├── 是 → 完成
           └── 否 → 检查 useComment 适配
```

---

## 七、常见问题

### Q1: BasePlayer 报错 "必须在 useLiveRoomProvider 内部使用"

**原因**: BasePlayer 依赖 Provider 提供的上下文

**解决方案**:
1. 方案 A：在页面使用 Provider 包裹
2. 方案 B：修改 BasePlayer，移除 Provider 依赖，直接传入 props

### Q2: CommentList 评论不显示

**原因**: useComment 返回的数据结构与 CommentList 期望的不一致

**解决方案**: 创建适配器，转换数据结构

### Q3: 小程序端播放器黑屏

**原因**:
1. 直播流格式不支持
2. 小程序后台未配置域名
3. 类目权限未开通

**解决方案**:
1. 检查流格式（推荐 FLV）
2. 配置合法域名
3. 申请直播类目权限

---

**文档维护者**: AI Assistant
**最后更新**: 2026-04-01
