# BasePlayer 修改指南

> **创建日期**: 2026-04-01
> **目标**: 说明如何修改 BasePlayer.vue 以适配最小化引入方案

---

## 一、修改总览

### 1.1 需要修改的内容

| 修改项 | 原实现 | 修改后 | 原因 |
|--------|--------|--------|------|
| 导入路径 | `@jiuwei/livecore-core` | 相对路径 | 避免别名配置 |
| 上下文获取 | `tryUseLiveRoomContext` | `tryUsePlayerContext` | 简化依赖 |
| Provider 依赖 | 强制要求 | 可选 | 支持独立使用 |

### 1.2 不需要修改的内容

- ✅ 播放器核心逻辑
- ✅ 小程序端条件编译
- ✅ H5/APP 端 renderjs
- ✅ 事件处理
- ✅ 样式

---

## 二、导入路径修改

### 2.1 原始导入

```typescript
// 原始 BasePlayer.vue 中的导入
import type { PlayerError } from '@jiuwei/livecore-core'
import {
  PlayerType,
  tryUseLiveRoomContext,
} from '@jiuwei/livecore-core'
```

### 2.2 修改后导入

```typescript
// 修改后的导入（使用相对路径）
import type { PlayerError } from '../core/types/player'
import { PlayerType } from '../core/constants/player'
import { tryUsePlayerContext } from '../core/context/usePlayerContext'
```

### 2.3 完整修改

```vue
<script setup lang="ts">
// ========== 修改导入路径 ==========
// 原始：
// import type { PlayerError } from '@jiuwei/livecore-core'
// import { PlayerType, tryUseLiveRoomContext } from '@jiuwei/livecore-core'

// 修改后：
import type { PlayerError } from '../core/types/player'
import { PlayerType } from '../core/constants/player'
import { tryUsePlayerContext, type PlayerContext } from '../core/context/usePlayerContext'

// 其他导入保持不变
import {
  computed,
  getCurrentInstance,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  watch,
} from 'vue'

// ... 后续代码
</script>
```

---

## 三、上下文获取修改

### 3.1 原始实现

```typescript
// 原始 BasePlayer.vue 中的上下文获取
const context = tryUseLiveRoomContext()

if (!context) {
  throw new Error(
    '[BasePlayer] 必须在 useLiveRoomProvider 内部使用。\n'
    + 'BasePlayer 是 RoomPlayer 的内部组件，不应该在 Provider 外部使用。',
  )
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

### 3.2 修改后实现（支持可选 Provider）

```typescript
// 修改后的上下文获取
const context = tryUsePlayerContext()

// 如果没有 Provider，创建本地状态
const localState = {
  isReady: ref(false),
  isPlaying: ref(false),
}

// 使用 context 或本地状态
const initialize = async (options: any) => {
  if (context) {
    return context.controls.initialize(options)
  }
  // 本地初始化逻辑
  localState.isReady.value = true
}

const play = async () => {
  if (context) {
    return context.controls.play()
  }
  // 本地播放逻辑（小程序端）
  const playerContext = getPlayerContext()
  playerContext?.play()
  localState.isPlaying.value = true
}

const pause = async () => {
  if (context) {
    return context.controls.pause()
  }
  const playerContext = getPlayerContext()
  playerContext?.pause()
  localState.isPlaying.value = false
}

// 获取播放器上下文（小程序端）
const getPlayerContext = () => {
  // #ifdef MP-WEIXIN
  if (isLiveMode.value) {
    return uni.createLivePlayerContext(props.playerId, instance)
  } else {
    return uni.createVideoContext(props.playerId, instance)
  }
  // #endif
  return null
}
```

### 3.3 完整修改代码

```vue
<script setup lang="ts">
import type { PlayerError } from '../core/types/player'
import { PlayerType } from '../core/constants/player'
import { tryUsePlayerContext, type PlayerContext } from '../core/context/usePlayerContext'
import {
  computed,
  getCurrentInstance,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  watch,
} from 'vue'

// ... props 定义保持不变 ...

const emit = defineEmits<{
  // ... 保持不变 ...
}>()

// ========== 修改上下文获取 ==========
const context = tryUsePlayerContext()

// 本地状态（用于无 Provider 场景）
const localState = {
  isReady: ref(false),
  isPlaying: ref(false),
  isPaused: ref(false),
}

// 获取组件实例
const instance = getCurrentInstance()

// ========== 计算属性（保持不变） ==========
const isLiveMode = computed(
  () => props.playerType === PlayerType.LIVE_PLAYER,
)

// ... 其他计算属性保持不变 ...

// ========== 播放器上下文获取 ==========
let playerContext: any = null

const getPlayerContext = () => {
  if (!playerContext) {
    // #ifdef MP-WEIXIN
    if (isLiveMode.value) {
      playerContext = uni.createLivePlayerContext(props.playerId, instance)
    } else {
      playerContext = uni.createVideoContext(props.playerId, instance)
    }
    // #endif
  }
  return playerContext
}

// ========== 初始化方法 ==========
const initialize = async (options: any) => {
  if (context) {
    return context.controls.initialize(options)
  }

  // 本地初始化
  localState.isReady.value = true
  console.log('[BasePlayer] 本地初始化完成')
}

// ========== 控制方法 ==========
const play = async () => {
  if (context) {
    return context.controls.play()
  }

  const ctx = getPlayerContext()
  if (ctx) {
    // #ifdef MP-WEIXIN
    ctx.play({
      success: () => {
        localState.isPlaying.value = true
        localState.isPaused.value = false
        emit('play')
      },
      fail: (err: any) => {
        console.error('[BasePlayer] 播放失败:', err)
      },
    })
    // #endif
  }
}

const pause = async () => {
  if (context) {
    return context.controls.pause()
  }

  const ctx = getPlayerContext()
  if (ctx) {
    // #ifdef MP-WEIXIN
    ctx.pause({
      success: () => {
        localState.isPlaying.value = false
        localState.isPaused.value = true
        emit('pause')
      },
    })
    // #endif
  }
}

const stop = async () => {
  if (context) {
    return context.controls.stop()
  }

  const ctx = getPlayerContext()
  if (ctx?.stop) {
    ctx.stop()
  } else if (ctx) {
    ctx.pause()
    ctx.seek?.(0)
  }
  localState.isPlaying.value = false
}

const seek = async (position: number) => {
  if (context) {
    return context.controls.seek(position)
  }

  const ctx = getPlayerContext()
  ctx?.seek(position)
}

const destroy = () => {
  if (context) {
    return context.controls.destroy()
  }

  playerContext = null
  localState.isReady.value = false
  localState.isPlaying.value = false
}

// ========== 生命周期 ==========
onMounted(async () => {
  // ... 保持原有逻辑 ...

  // 初始化
  const options = {
    id: props.playerId,
    url: props.src,
    mode: isLiveMode.value ? 'live' : 'video',
    autoPlay: props.autoplay,
    playerType: isLiveMode.value ? PlayerType.LIVE_PLAYER : PlayerType.VIDEO,
    componentInstance: instance,
  }

  await initialize(options)
  emit('ready')
})

onUnmounted(() => {
  destroy()
})

// ========== 暴露方法 ==========
defineExpose({
  play,
  pause,
  stop,
  seek,
  isReady: computed(() => context?.state.isReady ?? localState.isReady.value),
  isPlaying: computed(() => context?.state.isPlaying ?? localState.isPlaying.value),
})
</script>
```

---

## 四、精简版 BasePlayer（仅小程序）

如果只需要小程序端支持，可以创建精简版：

```vue
<!-- player/BasePlayerMini.vue -->
<template>
  <view class="base-player">
    <!-- #ifdef MP-WEIXIN -->
    <!-- 直播播放器 -->
    <live-player
      v-if="isLiveMode"
      :id="playerId"
      class="internal-live-player"
      :src="src"
      mode="live"
      :autoplay="autoplay"
      :muted="muted"
      :object-fit="objectFit"
      @statechange="handleStateChange"
      @error="handleError"
    />

    <!-- 录播播放器 -->
    <video
      v-else
      :id="playerId"
      class="internal-video-player"
      :src="src"
      :autoplay="autoplay"
      :muted="muted"
      :controls="controls"
      :loop="loop"
      :poster="poster"
      @play="handlePlay"
      @pause="handlePause"
      @ended="handleEnded"
      @error="handleError"
      @timeupdate="handleTimeUpdate"
    />
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, onMounted, onUnmounted, ref } from 'vue'

// 播放器类型
export enum PlayerType {
  LIVE_PLAYER = 'live-player',
  VIDEO = 'video',
}

// Props
interface Props {
  playerId: string
  src: string
  playerType?: PlayerType
  autoplay?: boolean
  muted?: boolean
  controls?: boolean
  loop?: boolean
  poster?: string
  objectFit?: 'contain' | 'fillCrop' | 'fill'
}

const props = withDefaults(defineProps<Props>(), {
  playerType: PlayerType.LIVE_PLAYER,
  autoplay: true,
  muted: false,
  controls: false,
  loop: false,
  objectFit: 'contain',
})

const emit = defineEmits<{
  play: []
  pause: []
  ended: []
  error: [error: any]
  timeupdate: [event: any]
  statechange: [event: any]
  ready: []
}>()

// 状态
const instance = getCurrentInstance()
const isLiveMode = computed(() => props.playerType === PlayerType.LIVE_PLAYER)
const isReady = ref(false)
const isPlaying = ref(false)

let playerContext: any = null

// 获取播放器上下文
const getPlayerContext = () => {
  if (!playerContext) {
    // #ifdef MP-WEIXIN
    if (isLiveMode.value) {
      playerContext = uni.createLivePlayerContext(props.playerId, instance)
    } else {
      playerContext = uni.createVideoContext(props.playerId, instance)
    }
    // #endif
  }
  return playerContext
}

// 事件处理
const handleStateChange = (e: any) => {
  const code = e.detail.code
  emit('statechange', e)

  if (code === 2007) {
    isPlaying.value = true
    emit('play')
  } else if (code === 2006) {
    isPlaying.value = false
    emit('pause')
  } else if (code === 2004) {
    isPlaying.value = false
    emit('ended')
  }
}

const handleError = (e: any) => {
  emit('error', e.detail || e)
}

const handlePlay = () => {
  isPlaying.value = true
  emit('play')
}

const handlePause = () => {
  isPlaying.value = false
  emit('pause')
}

const handleEnded = () => {
  isPlaying.value = false
  emit('ended')
}

const handleTimeUpdate = (e: any) => {
  emit('timeupdate', e)
}

// 控制方法
const play = () => {
  getPlayerContext()?.play()
}

const pause = () => {
  getPlayerContext()?.pause()
}

const stop = () => {
  const ctx = getPlayerContext()
  if (ctx?.stop) {
    ctx.stop()
  } else {
    ctx?.pause()
  }
}

const seek = (position: number) => {
  getPlayerContext()?.seek(position)
}

// 生命周期
onMounted(() => {
  isReady.value = true
  emit('ready')
})

onUnmounted(() => {
  playerContext = null
})

// 暴露方法
defineExpose({
  play,
  pause,
  stop,
  seek,
  isReady,
  isPlaying,
})
</script>

<style scoped>
.base-player {
  width: 100%;
  height: 100%;
  background-color: #000;
}

.internal-live-player,
.internal-video-player {
  width: 100%;
  height: 100%;
}
</style>
```

---

## 五、CommentList 修改指南

### 5.1 需要修改的内容

```typescript
// 原始导入
import {
  RoomEvents,
  useComment,
  useLiveRoomContext,
} from '@jiuwei/livecore-core'

// 修改后导入
import { RoomEvents } from '../core/event/types'
import { useRoomContext } from '../core/context/useRoomContext'
import { useComment } from '../core/adapters/useCommentAdapter'
```

### 5.2 上下文使用修改

```typescript
// 原始
const { roomInfo, eventBus } = useLiveRoomContext()

// 修改后
const { roomInfo, eventBus } = useRoomContext()
```

---

## 六、修改检查清单

### 6.1 BasePlayer.vue

- [ ] 修改 `@jiuwei/livecore-core` 导入为相对路径
- [ ] 将 `tryUseLiveRoomContext` 改为 `tryUsePlayerContext`
- [ ] 添加本地状态支持（可选 Provider）
- [ ] 测试小程序端播放
- [ ] 测试直播/录播切换

### 6.2 CommentList/index.vue

- [ ] 修改导入路径
- [ ] 将 `useLiveRoomContext` 改为 `useRoomContext`
- [ ] 适配 `useComment` 返回值
- [ ] 测试评论显示
- [ ] 测试新消息提示

---

## 七、常见问题

### Q1: 修改后报错 "Cannot find module"

**原因**: 相对路径不正确

**解决方案**: 检查文件相对位置，确保路径正确

### Q2: 播放器无法播放

**原因**: 上下文未正确初始化

**解决方案**: 确保在 `onMounted` 后调用 `getPlayerContext()`

### Q3: 评论不显示

**原因**: `useComment` 返回的数据结构不匹配

**解决方案**: 检查适配器中的数据转换逻辑

---

**相关文档**:
- [16-适配器实现指南](./16-适配器实现指南.md)
- [15-Core层依赖说明](./15-Core层依赖说明.md)

---

**文档维护者**: AI Assistant
**最后更新**: 2026-04-01
