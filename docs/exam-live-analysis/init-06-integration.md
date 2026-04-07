# 外部项目集成指南

> **文档类型**: 核心文档
> **适用场景**: 外部项目集成参考
> **最后更新**: 2026-04-02

---

## 一、集成概述

### 1.1 适用场景

本指南适用于以下场景：

- 在其他 Vue 3 项目中集成直播模块
- 将直播功能迁移到新项目
- 参考实现类似的直播课程功能

### 1.2 技术要求

| 要求 | 版本 | 说明 |
|------|------|------|
| Vue | ^3.2.0 | Composition API |
| TypeScript | ^4.7.0 | 类型支持 |
| Node.js | >= 16 | 运行环境 |
| 包管理器 | pnpm >= 7 | 推荐使用 pnpm |

### 1.3 依赖列表

```json
{
  "dependencies": {
    "vue": "^3.2.0",
    "pinia": "^2.0.0",
    "axios": "^1.0.0",
    "dayjs": "^1.0.0",
    "vant": "^4.0.0"
  },
  "devDependencies": {
    "typescript": "^4.7.0",
    "@types/node": "^18.0.0"
  }
}
```

---

## 二、快速开始（5 步）

### 步骤 1: 安装依赖

```bash
# 创建项目（如果没有）
pnpm create vue my-live-project

# 进入项目目录
cd my-live-project

# 安装核心依赖
pnpm add axios pinia dayjs vant

# 安装类型依赖
pnpm add -D @types/node
```

### 步骤 2: 创建目录结构

```bash
mkdir -p src/views/Live
mkdir -p src/views/Live/hooks
mkdir -p src/views/Live/components
mkdir -p src/services/api
mkdir -p src/stores/modules
mkdir -p src/utils/cache
mkdir -p src/enums
```

### 步骤 3: 复制核心文件

从原项目复制以下文件：

```
src/views/Live/
├── index.vue                    # 主入口组件
├── hooks/
│   ├── useCourseId.ts          # 课程 ID 获取
│   ├── useExamDetail.ts        # 课程详情管理
│   └── useExamSystemVar.ts     # 系统变量
├── components/
│   └── VideoPlayer.vue         # 视频播放器
└── type.ts                      # 类型定义

src/services/api/
├── stream.ts                    # 直播 API
└── system.ts                    # 系统 API

src/stores/modules/
└── user.ts                      # 用户 Store

src/utils/cache/
├── storageCache.ts             # 缓存工具
└── config.ts                   # 缓存配置

src/enums/
├── role.ts                      # 角色枚举
└── systemVar.ts                 # 系统变量枚举
```

### 步骤 4: 配置 API

```typescript
// src/services/index.ts

import axios from 'axios'
import { useUserStore } from '@/stores/modules/user'

// 创建 axios 实例
const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: 60000
})

// 请求拦截器
http.interceptors.request.use(
  (config) => {
    const userStore = useUserStore()
    if (userStore.token) {
      config.headers['X-Token'] = userStore.token
    }
    return config
  },
  (error) => Promise.reject(error)
)

// 响应拦截器
http.interceptors.response.use(
  (response) => response.data,
  (error) => Promise.reject(error)
)

export const defHttp = {
  get: <T>(config: { url: string; params?: any }) =>
    http.get<any, T>(config.url, { params: config.params }),

  post: <T>(config: { url: string; params?: any }) =>
    http.post<any, T>(config.url, config.params)
}
```

### 步骤 5: 创建入口组件

```vue
<!-- src/views/Live/index.vue -->

<template>
  <div class="live-course">
    <div v-if="loading">加载中...</div>
    <div v-else-if="error">{{ error }}</div>
    <template v-else>
      <video
        ref="videoRef"
        :src="courseDetail.mediaSrc"
        controls
        @loadedmetadata="onVideoLoaded"
        @ended="onVideoEnd"
      />
      <h1>{{ courseDetail.title }}</h1>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { defHttp } from '@/services'

const loading = ref(true)
const error = ref('')
const videoRef = ref<HTMLVideoElement>()

const courseDetail = reactive({
  courseId: '',
  title: '',
  mediaSrc: '',
  status: 0,
  watchSec: 0
})

// 获取课程 ID
async function getCourseId(): Promise<string> {
  const params = new URLSearchParams(location.search)
  return params.get('state') || ''
}

// 获取课程详情
async function getCourseDetail(courseId: string) {
  const resp: any = await defHttp.post({
    url: '/applet/live/answerDetail',
    params: { id: courseId }
  })
  return resp.data
}

// 初始化
onMounted(async () => {
  try {
    const courseId = await getCourseId()
    const detail = await getCourseDetail(courseId)

    Object.assign(courseDetail, detail)

  } catch (e: any) {
    error.value = e.message || '加载失败'
  } finally {
    loading.value = false
  }
})

// 视频加载完成
function onVideoLoaded() {
  if (videoRef.value && courseDetail.watchSec > 0) {
    videoRef.value.currentTime = courseDetail.watchSec
  }
}

// 视频结束
function onVideoEnd() {
  console.log('视频播放结束')
}
</script>
```

---

## 三、核心模块集成

### 3.1 用户状态管理

```typescript
// src/stores/modules/user.ts

import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUserStore = defineStore('user', () => {
  const token = ref('')
  const userInfo = ref({
    id: '',
    nickName: '',
    avatar: '',
    type: 1,  // 1=会员, 2=管理员, 3=经销商
    groupMgrId: '',
    dealerId: ''
  })

  function setToken(newToken: string) {
    token.value = newToken
    localStorage.setItem('X-Token', newToken)
  }

  function setUserInfo(info: any) {
    userInfo.value = info
  }

  function logout() {
    token.value = ''
    userInfo.value = {} as any
    localStorage.removeItem('X-Token')
  }

  return {
    token,
    userInfo,
    setToken,
    setUserInfo,
    logout
  }
})
```

### 3.2 缓存工具

```typescript
// src/utils/cache/storageCache.ts

interface CacheData {
  value: any
  timestamp: number
}

interface CacheConfig {
  key: string
  expire: number  // 过期时间（毫秒）
}

export function createStorage(config: CacheConfig) {
  return {
    set(value: any, subKey?: string): void {
      const key = subKey ? `${config.key}_${subKey}` : config.key
      const data: CacheData = {
        value,
        timestamp: Date.now()
      }
      localStorage.setItem(key, JSON.stringify(data))
    },

    get(subKey?: string): any | null {
      const key = subKey ? `${config.key}_${subKey}` : config.key
      const raw = localStorage.getItem(key)

      if (!raw) return null

      try {
        const data: CacheData = JSON.parse(raw)

        // 检查过期
        if (Date.now() - data.timestamp > config.expire) {
          localStorage.removeItem(key)
          return null
        }

        return data.value
      } catch {
        return null
      }
    },

    remove(subKey?: string): void {
      const key = subKey ? `${config.key}_${subKey}` : config.key
      localStorage.removeItem(key)
    }
  }
}

// src/utils/cache/config.ts
export const CacheConfig = {
  VideoProcess: {
    key: 'VIDEO_PROCESS',
    expire: 7 * 24 * 60 * 60 * 1000  // 7天
  },
  VideoFinished: {
    key: 'VIDEO_FINISHED',
    expire: 7 * 24 * 60 * 60 * 1000
  },
  StreamProcessSeconds: {
    key: 'STREAM_PROCESS_SECONDS',
    expire: 7 * 24 * 60 * 60 * 1000
  },
  IsWatched: {
    key: 'IS_WATCHED',
    expire: 7 * 24 * 60 * 60 * 1000
  }
}
```

### 3.3 API 服务封装

```typescript
// src/services/api/stream.ts

import { defHttp } from '@/services'

export interface GetLiveDetailParams {
  id: string
}

export interface CourseDetailResponse {
  courseId: string
  title: string
  img: string
  mediaSrc: string
  status: number
  playType: 0 | 1
  duration: number
  watchSec: number
  playStartTime: string
  playEndTime: string
  // ... 更多字段
}

export interface GetLiveDetailResponse {
  data: CourseDetailResponse
  timestamp: string
}

// 获取直播详情
export function getLiveDetail(courseId: string) {
  return defHttp.post<GetLiveDetailResponse>({
    url: `/applet/live/answerDetail?id=${courseId}`
  })
}

// 获取网页课程详情
export function getWebCourseDetail(courseId: string) {
  return defHttp.post<GetLiveDetailResponse>({
    url: `/applet/live/webAnswerDetail?id=${courseId}`
  })
}

// 获取观看秒数
export function getWatchSeconds(params: {
  createBy: string
  courseId: string
}) {
  return defHttp.get<number>({
    url: '/applet/getWatchSeconds',
    params
  })
}

// 上报进度
export function postVideoProcess(params: {
  courseId: string
  playFlag: number
  durationTime: number
  videoId: string
  videoPlayStartTime: string
  videoPlayEndTime: string
  // ... 更多参数
}) {
  return defHttp.post({
    url: '/applet/anchorPoint/videoProcessV3',
    params
  })
}
```

---

## 四、常见问题

### Q1: 如何处理跨域问题？

**解决方案**:

1. 开发环境配置代理：

```typescript
// vite.config.ts
export default defineConfig({
  server: {
    proxy: {
      '/applet': {
        target: 'https://your-api-domain.com',
        changeOrigin: true
      }
    }
  }
})
```

2. 生产环境使用 Nginx 反向代理

### Q2: 如何获取 API 基础路径？

**解决方案**:

```typescript
// 从远程获取 API 域名
async function initApiDomain() {
  const resp = await axios.get('https://redirect-url/apiDomainV2')
  const apiPrefix = resp.data.data

  // 缓存 API 前缀
  localStorage.setItem('API_PREFIX', apiPrefix)

  return apiPrefix
}

// 在应用初始化时调用
const apiPrefix = await initApiDomain()
```

### Q3: 如何实现 Token 自动刷新？

**解决方案**:

```typescript
// 在响应拦截器中处理
http.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    if (error.response?.status === 401) {
      // Token 过期，尝试刷新
      const newToken = await refreshToken()
      if (newToken) {
        // 重试原请求
        error.config.headers['X-Token'] = newToken
        return http.request(error.config)
      } else {
        // 刷新失败，跳转登录
        router.push('/login')
      }
    }
    return Promise.reject(error)
  }
)
```

### Q4: 如何实现时间校准？

**解决方案**:

```typescript
// 时间校准工具
let timeDiff = 0

function calcDiff(serverTimestamp: number) {
  const localTimestamp = Date.now()
  timeDiff = serverTimestamp * 1000 - localTimestamp
}

function getDateAfterCalibration(): Date {
  return new Date(Date.now() + timeDiff)
}

// 在获取课程详情时校准
const resp = await getLiveDetail(courseId)
calcDiff(Number(resp.timestamp))
```

### Q5: 如何实现进度断点续播？

**解决方案**:

```typescript
// 1. 获取上次观看进度
const watchSec = await getWatchSeconds({
  createBy: userStore.userInfo.id,
  courseId: courseDetail.id
})

// 2. 视频加载后跳转到上次位置
function onVideoLoaded() {
  if (videoRef.value && watchSec > 0) {
    videoRef.value.currentTime = watchSec
  }
}

// 3. 定时上报进度
setInterval(() => {
  if (videoRef.value) {
    postVideoProcess({
      courseId: courseDetail.id,
      durationTime: 30,
      videoPlayStartTime: lastReportTime,
      videoPlayEndTime: new Date().toISOString(),
      // ...
    })
    lastReportTime = new Date().toISOString()
  }
}, 30000)
```

---

## 五、检查清单

### 集成前检查

- [ ] Node.js 版本 >= 16
- [ ] Vue 3 项目已创建
- [ ] 核心依赖已安装
- [ ] 目录结构已创建

### 核心功能检查

- [ ] 课程详情获取正常
- [ ] 视频播放正常
- [ ] 进度上报正常
- [ ] 权限验证正常
- [ ] 缓存读写正常

### 优化项检查

- [ ] 错误处理完善
- [ ] 加载状态处理
- [ ] 时间校准实现
- [ ] Token 管理实现

---

## 六、相关文档

- [初始化流程详解](./init-01-flow.md)
- [API 接口参考](./init-02-api.md)
- [权限控制体系](./init-03-permission.md)
- [数据处理与状态管理](./init-04-data.md)
- [代码示例集合](./init-05-examples.md)
