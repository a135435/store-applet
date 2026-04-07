# 11 - 状态管理

> **目标**: 理解状态管理方案

---

## 一、状态管理架构

### 1.1 分层设计

```
┌─────────────────────────────────────────────────────────────────┐
│                    全局状态 (Pinia Store)                        │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  useUserStore                                           │   │
│  │  - userInfo: 用户信息                                    │   │
│  │  - token: 登录令牌                                       │   │
│  │  - routeConfig: 路由配置                                 │   │
│  └─────────────────────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  useSystemStore                                         │   │
│  │  - imgPrefix: 图片前缀                                   │   │
│  │  - storeUrl: 商城 URL                                    │   │
│  │  - cacheOrderCode: 缓存订单号                            │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    模块级状态 (Module State)                     │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  courseDetailReactive (useExamDetail)                   │   │
│  │  - courseId, mediaSrc, playType, status...              │   │
│  └─────────────────────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  examRoomConfigReactive (useExamDetail)                 │   │
│  │  - roomStyle, roleType, enableComment...                │   │
│  └─────────────────────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  examAnswerStatusReactive (useAnswerStatus)             │   │
│  │  - isMediaEnd, isAlreadyAnswer, isCanAnswer...          │   │
│  └─────────────────────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  eventsPoolListRef (useComment)                         │   │
│  │  - 实时事件池                                            │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 二、Pinia Store

### 2.1 User Store

```typescript
// src/stores/modules/user.ts
import { defineStore } from 'pinia'
import { CacheStorage } from '@/utils/cache/storageCache'

interface UserInfo {
  id: string
  name: string
  type: RoleTypeEnum
  groupMgrId: string
  dealerId: string
  mobile: string
  avatarImg: string
  money: number
}

export const useUserStore = defineStore('user', {
  state: () => ({
    _userInfo: null as UserInfo | null,
    _token: '',
    _routeConfig: [],
    _redirectUrl: ''
  }),

  getters: {
    userInfo: (state) => state._userInfo,
    token: (state) => state._token,
    isLogin: (state) => !!state._token,
    routeConfig: (state) => state._routeConfig
  },

  actions: {
    setUserInfo(info: UserInfo) {
      this._userInfo = info
    },

    setToken(token: string) {
      this._token = token
      CacheStorage.set('X-Token', token)
    },

    clearLoginStatus() {
      this._userInfo = null
      this._token = ''
      CacheStorage.remove('X-Token')
    }
  },

  // 持久化
  persist: {
    key: 'user-store',
    storage: localStorage
  }
})
```

### 2.2 System Store

```typescript
// src/stores/modules/system.ts
import { defineStore } from 'pinia'

export const useSystemStore = defineStore('system', {
  state: () => ({
    _imgPrefix: '',
    entryUrl: '',
    _storeUrl: '',
    _cacheOrderCode: ''
  }),

  getters: {
    imgPrefix: (state) => state._imgPrefix,
    storeUrl: (state) => state._storeUrl
  },

  actions: {
    setImgPrefix(prefix: string) {
      this._imgPrefix = prefix
    },

    setCacheOrderCode(code: string) {
      this._cacheOrderCode = code
    }
  }
})
```

---

## 三、模块级状态

### 3.1 实现方式

```typescript
// useExamDetail.ts
// 在模块顶层定义响应式状态
const courseDetailReactive = reactive<CourseDetail>({
  courseId: '',
  courseTplId: '',
  // ...
})

const examRoomConfigReactive = reactive<ExamRoomConfig>({
  roomStyle: RoomStyleEnum.NotReady,
  // ...
})

// 导出函数，所有组件共享同一状态实例
export function useExamDetail() {
  return {
    courseDetailReactive,
    examRoomConfigReactive,
    getExamDetail,
    initExamDetail
  }
}
```

### 3.2 状态共享原理

```typescript
// 组件 A
import { useExamDetail } from './hooks/useExamDetail'

const { courseDetailReactive } = useExamDetail()
// courseDetailReactive 是模块顶层定义的同一个对象

// 组件 B
import { useExamDetail } from './hooks/useExamDetail'

const { courseDetailReactive } = useExamDetail()
// 同样引用的是模块顶层定义的同一个对象
// 因此 A 和 B 共享状态
```

### 3.3 主要模块状态

| 状态 | Hook | 用途 |
|------|------|------|
| `courseDetailReactive` | useExamDetail | 课程详情 |
| `examRoomConfigReactive` | useExamDetail | 直播间配置 |
| `examAnswerStatusReactive` | useAnswerStatus | 答题状态 |
| `examSystemVarReactive` | useExamSystemVar | 系统变量 |
| `commentsPoolReactive` | useComment | 评论数据 |
| `eventsPoolListRef` | useComment | 事件池 |
| `activityProgramListRef` | useActivityProgram | 活动节目 |
| `activityProgramStatusReactive` | useActivityProgramStatus | 活动状态 |
| `steamIntervalDataReative` | useStreamIntervalData | 直播轮询 |

---

## 四、小程序状态管理建议

### 4.1 使用 Pinia

uni-app 支持 Pinia，推荐继续使用。

```typescript
// stores/live.ts
import { defineStore } from 'pinia'

export const useLiveStore = defineStore('live', {
  state: () => ({
    courseDetail: null as CourseDetail | null,
    roomConfig: null as ExamRoomConfig | null,
    playStatus: {
      status: 'stop',
      currentTime: 0,
      duration: 0
    }
  }),

  getters: {
    isPlaying: (state) => state.playStatus.status === 'play'
  },

  actions: {
    async fetchCourseDetail(courseId: string) {
      const res = await getLiveDetail({ courseId })
      this.courseDetail = res.data.courseDetail
      this.roomConfig = res.data.roomConfig
    },

    updatePlayStatus(status: Partial<PlayStatus>) {
      this.playStatus = { ...this.playStatus, ...status }
    }
  }
})
```

### 4.2 模块化拆分

```typescript
// stores/index.ts
import { createPinia } from 'pinia'

export const pinia = createPinia()

// stores/live/index.ts
export * from './course'
export * from './comment'
export * from './interaction'
export * from './store'

// stores/live/course.ts
export const useCourseStore = defineStore('course', {
  // 课程相关状态
})

// stores/live/comment.ts
export const useCommentStore = defineStore('comment', {
  // 评论相关状态
})

// stores/live/interaction.ts
export const useInteractionStore = defineStore('interaction', {
  // 互动相关状态 (抽奖、福袋等)
})

// stores/live/store.ts
export const useStoreStore = defineStore('store', {
  // 商城相关状态
})
```

### 4.3 状态持久化

```typescript
// stores/user.ts
import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUserStore = defineStore('user', () => {
  const token = ref(uni.getStorageSync('token') || '')
  const userInfo = ref<UserInfo | null>(null)

  const setToken = (newToken: string) => {
    token.value = newToken
    uni.setStorageSync('token', newToken)
  }

  const clearToken = () => {
    token.value = ''
    uni.removeStorageSync('token')
  }

  return {
    token,
    userInfo,
    setToken,
    clearToken
  }
})
```

---

## 五、状态同步策略

### 5.1 跨页面通信

```typescript
// 使用 uni.$emit / uni.$on
// 发送事件
uni.$emit('courseDetailUpdate', courseDetail)

// 接收事件
uni.$on('courseDetailUpdate', (data) => {
  courseStore.updateCourseDetail(data)
})

// 移除监听
uni.$off('courseDetailUpdate')
```

### 5.2 全局事件总线

```typescript
// utils/eventBus.ts
class EventBus {
  private events: Map<string, Function[]> = new Map()

  on(event: string, callback: Function) {
    if (!this.events.has(event)) {
      this.events.set(event, [])
    }
    this.events.get(event)!.push(callback)
  }

  emit(event: string, ...args: any[]) {
    const callbacks = this.events.get(event)
    if (callbacks) {
      callbacks.forEach(callback => callback(...args))
    }
  }

  off(event: string, callback?: Function) {
    if (!callback) {
      this.events.delete(event)
    } else {
      const callbacks = this.events.get(event)
      if (callbacks) {
        const index = callbacks.indexOf(callback)
        if (index > -1) {
          callbacks.splice(index, 1)
        }
      }
    }
  }
}

export const eventBus = new EventBus()
```

---

## 六、关键文件

| 文件 | 功能 |
|------|------|
| `src/stores/modules/user.ts` | 用户状态 |
| `src/stores/modules/system.ts` | 系统状态 |
| `src/stores/modules/scrm.ts` | SCRM 状态 |
| `src/views/Exam/hooks/useExamDetail.ts` | 课程详情状态 |
| `src/views/Exam/hooks/useAnswerStatus.ts` | 答题状态 |
| `src/views/Exam/hooks/useComment.ts` | 评论状态 |
