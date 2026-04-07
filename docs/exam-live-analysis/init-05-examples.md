# 代码示例集合

> **文档类型**: 核心文档
> **适用场景**: 外部项目集成参考
> **最后更新**: 2026-04-02

---

## 一、完整初始化示例

### 1.1 最小化初始化代码

```typescript
// min-init.ts - 最小化初始化示例

import { reactive, onMounted, onBeforeUnmount } from 'vue'
import { defHttp } from '@/services'

// 1. 定义状态
const courseState = reactive({
  courseId: '',
  title: '',
  mediaSrc: '',
  status: 0,
  watchSec: 0
})

// 2. 获取课程 ID
async function getCourseId(): Promise<string> {
  const params = new URLSearchParams(location.search)
  return params.get('state') || ''
}

// 3. 获取课程详情
async function getCourseDetail(courseId: string) {
  const resp = await defHttp.post({
    url: '/applet/live/answerDetail',
    params: { id: courseId }
  })
  return resp.data
}

// 4. 初始化流程
onMounted(async () => {
  try {
    // 获取课程 ID
    const courseId = await getCourseId()

    // 获取课程详情
    const detail = await getCourseDetail(courseId)

    // 更新状态
    Object.assign(courseState, {
      courseId: detail.courseId,
      title: detail.title,
      mediaSrc: detail.mediaSrc,
      status: detail.status,
      watchSec: detail.watchSec || 0
    })

  } catch (e) {
    console.error('初始化失败', e)
  }
})
```

---

## 二、权限验证示例

### 2.1 课程状态验证

```typescript
// permission-check.ts

enum CourseStatusEnum {
  success = 1,
  noAuth = 3,
  block = 2,
  expriration = 5
}

// 验证是否有权限访问
function hasCourseAccess(status: CourseStatusEnum): boolean {
  return status === CourseStatusEnum.success
}

// 验证是否可以答题
function canAnswer(status: CourseStatusEnum, answerCount: number, maxCount: number): boolean {
  // 1. 检查课程状态
  const noAuthStatusList = [
    CourseStatusEnum.block,
    CourseStatusEnum.noAuth,
    CourseStatusEnum.expriration
  ]
  if (noAuthStatusList.includes(status)) {
    return false
  }

  // 2. 检查答题次数
  if (answerCount >= maxCount) {
    return false
  }

  return true
}

// 使用示例
const courseStatus = courseState.status
const answerCount = courseState.answerCount
const maxCount = 3

if (hasCourseAccess(courseStatus)) {
  console.log('有权限访问课程')

  if (canAnswer(courseStatus, answerCount, maxCount)) {
    console.log('可以答题')
  } else {
    console.log('不可答题')
  }
} else {
  console.log('无权限访问课程')
}
```

### 2.2 链接有效期验证

```typescript
// link-expire-check.ts

import dayjs from 'dayjs'

interface LinkCheckParams {
  linkExpireDate: string
  isCanEnterCourseWhenExpired: boolean
  watchSec: number
  courseId: string
}

function checkLinkExpire(params: LinkCheckParams): {
  isExpired: boolean
  message?: string
} {
  const { linkExpireDate, isCanEnterCourseWhenExpired, watchSec, courseId } = params

  // 没有过期时间，直接通过
  if (!linkExpireDate) {
    return { isExpired: false }
  }

  const expireTimestamp = dayjs(linkExpireDate).valueOf()
  const nowTimestamp = Date.now()

  // 未过期
  if (nowTimestamp <= expireTimestamp) {
    return { isExpired: false }
  }

  // 已过期
  if (isCanEnterCourseWhenExpired) {
    // 允许过期后进入，检查是否观看过
    const isWatched = localStorage.getItem(`watched_${courseId}`)
    if (!isWatched && !watchSec) {
      return {
        isExpired: true,
        message: '链接已过期，且未观看过此课程'
      }
    }
    // 已观看过，允许进入
    return { isExpired: false }
  }

  return {
    isExpired: true,
    message: `当前链接有效期到 ${linkExpireDate}，请联系群管`
  }
}

// 使用示例
const result = checkLinkExpire({
  linkExpireDate: '2026-04-10 23:59:59',
  isCanEnterCourseWhenExpired: true,
  watchSec: 120,
  courseId: 'course_001'
})

if (result.isExpired) {
  alert(result.message)
}
```

---

## 三、进度上报示例

### 3.1 定时进度上报

```typescript
// progress-report.ts

interface ProgressReportParams {
  courseId: string
  videoId: string
  durationTime: number
  videoPlayStartTime: string
  videoPlayEndTime: string
}

class ProgressReporter {
  private timer: number | null = null
  private interval: number = 30000  // 30秒
  private lostDuration: number = 0
  private isReporting: boolean = false

  constructor(interval?: number) {
    if (interval) {
      this.interval = interval
    }
  }

  // 开始定时上报
  start(params: ProgressReportParams) {
    this.stop()

    const report = async () => {
      if (this.isReporting) return

      this.isReporting = true
      try {
        await this.reportProgress({
          ...params,
          durationTime: this.interval / 1000 + this.lostDuration
        })
        this.lostDuration = 0
      } catch (e) {
        // 上报失败，记录丢失时长
        this.lostDuration = this.interval / 1000
        console.error('进度上报失败', e)
      } finally {
        this.isReporting = false
      }
    }

    // 立即上报一次
    report()

    // 定时上报
    this.timer = window.setInterval(report, this.interval)
  }

  // 停止上报
  stop() {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  // 上报接口
  private async reportProgress(params: ProgressReportParams) {
    return defHttp.post({
      url: '/applet/anchorPoint/videoProcessV3',
      params: {
        ...params,
        playFlag: 2  // 进行中
      }
    })
  }
}

// 使用示例
const reporter = new ProgressReporter(30000)

// 开始上报
reporter.start({
  courseId: 'course_001',
  videoId: 'video_001',
  durationTime: 30,
  videoPlayStartTime: '2026-04-02 10:00:00',
  videoPlayEndTime: '2026-04-02 10:00:30'
})

// 停止上报
onBeforeUnmount(() => {
  reporter.stop()
})
```

### 3.2 完播上报

```typescript
// complete-report.ts

async function reportComplete(courseId: string, videoId: string) {
  const params = {
    courseId,
    videoId,
    playFlag: 0,  // 结束
    durationTime: 0,
    videoPlayStartTime: '',
    videoPlayEndTime: new Date().toISOString()
  }

  try {
    await defHttp.post({
      url: '/applet/anchorPoint/videoProcessV3',
      params
    })

    // 标记已完播
    localStorage.setItem(`finished_${videoId}`, 'true')

    return true
  } catch (e) {
    console.error('完播上报失败', e)
    return false
  }
}

// 使用示例
// 在视频播放结束时调用
onVideoEnd(async () => {
  const success = await reportComplete(
    courseState.courseId,
    courseState.videoId
  )

  if (success) {
    console.log('完播上报成功')
  }
})
```

---

## 四、缓存管理示例

### 4.1 创建缓存工具

```typescript
// cache-util.ts

interface CacheConfig {
  key: string
  expire: number  // 过期时间（毫秒）
}

class StorageCache {
  private config: CacheConfig

  constructor(config: CacheConfig) {
    this.config = config
  }

  // 设置缓存
  set(value: any, subKey?: string): void {
    const key = subKey ? `${this.config.key}_${subKey}` : this.config.key
    const data = {
      value,
      timestamp: Date.now()
    }
    localStorage.setItem(key, JSON.stringify(data))
  }

  // 获取缓存
  get(subKey?: string): any | null {
    const key = subKey ? `${this.config.key}_${subKey}` : this.config.key
    const raw = localStorage.getItem(key)

    if (!raw) return null

    try {
      const data = JSON.parse(raw)

      // 检查是否过期
      if (Date.now() - data.timestamp > this.config.expire) {
        this.remove(subKey)
        return null
      }

      return data.value
    } catch {
      return null
    }
  }

  // 删除缓存
  remove(subKey?: string): void {
    const key = subKey ? `${this.config.key}_${subKey}` : this.config.key
    localStorage.removeItem(key)
  }

  // 清空所有相关缓存
  clear(): void {
    const prefix = this.config.key
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i)
      if (key && key.startsWith(prefix)) {
        localStorage.removeItem(key)
      }
    }
  }
}

// 使用示例
const videoProcessCache = new StorageCache({
  key: 'VIDEO_PROCESS',
  expire: 7 * 24 * 60 * 60 * 1000  // 7天
})

// 设置进度
videoProcessCache.set(120, 'video_001')  // 120秒

// 获取进度
const process = videoProcessCache.get('video_001')  // 120

// 删除进度
videoProcessCache.remove('video_001')
```

### 4.2 观看进度管理

```typescript
// watch-progress.ts

class WatchProgressManager {
  private cache: StorageCache

  constructor() {
    this.cache = new StorageCache({
      key: 'WATCH_PROGRESS',
      expire: 7 * 24 * 60 * 60 * 1000
    })
  }

  // 保存进度
  save(videoCode: string, seconds: number) {
    this.cache.set(seconds, videoCode)
  }

  // 获取进度
  get(videoCode: string): number {
    return this.cache.get(videoCode) || 0
  }

  // 标记已观看
  markWatched(courseId: string) {
    localStorage.setItem(`watched_${courseId}`, '1')
  }

  // 检查是否已观看
  isWatched(courseId: string): boolean {
    return localStorage.getItem(`watched_${courseId}`) === '1'
  }

  // 标记已完播
  markFinished(videoCode: string) {
    localStorage.setItem(`finished_${videoCode}`, '1')
  }

  // 检查是否已完播
  isFinished(videoCode: string): boolean {
    return localStorage.getItem(`finished_${videoCode}`) === '1'
  }
}

// 使用示例
const progressManager = new WatchProgressManager()

// 保存进度
progressManager.save('video_001', 120)

// 获取进度
const lastProgress = progressManager.get('video_001')
console.log(`上次观看到 ${lastProgress} 秒`)

// 标记已观看
progressManager.markWatched('course_001')

// 检查是否已观看
if (progressManager.isWatched('course_001')) {
  console.log('已观看过此课程')
}
```

---

## 五、时间校准示例

### 5.1 服务器时间校准

```typescript
// time-calibration.ts

class TimeCalibration {
  private timeDiff: number = 0  // 服务器时间与本地时间的差值

  // 设置时间差
  setDiff(serverTimestamp: number) {
    const localTimestamp = Date.now()
    this.timeDiff = serverTimestamp * 1000 - localTimestamp
  }

  // 获取校准后的时间
  getCalibratedTime(): Date {
    return new Date(Date.now() + this.timeDiff)
  }

  // 获取校准后的时间戳
  getCalibratedTimestamp(): number {
    return Date.now() + this.timeDiff
  }

  // 格式化校准后的时间
  formatCalibratedTime(format: string = 'YYYY-MM-DD HH:mm:ss'): string {
    const date = this.getCalibratedTime()
    // 使用 dayjs 格式化
    return dayjs(date).format(format)
  }
}

// 使用示例
const timeCalibration = new TimeCalibration()

// 从服务器响应中获取时间戳并校准
async function initTimeCalibration() {
  const resp = await defHttp.post({
    url: '/applet/live/answerDetail',
    params: { id: 'course_001' },
    requestConfig: {
      isReturnRawResponse: true  // 返回原始响应，包含 timestamp
    }
  })

  // 设置时间差
  timeCalibration.setDiff(Number(resp.timestamp))

  console.log('服务器时间:', timeCalibration.formatCalibratedTime())
}

// 检查课程是否已结束
function isCourseEnded(endTime: string): boolean {
  const endTimeTimestamp = new Date(endTime).getTime()
  const nowTimestamp = timeCalibration.getCalibratedTimestamp()
  return nowTimestamp > endTimeTimestamp
}
```

---

## 六、错误处理示例

### 6.1 统一错误处理

```typescript
// error-handler.ts

enum ErrorCode {
  NETWORK_ERROR = 'NETWORK_ERROR',
  AUTH_ERROR = 'AUTH_ERROR',
  COURSE_NOT_FOUND = 'COURSE_NOT_FOUND',
  LINK_EXPIRED = 'LINK_EXPIRED'
}

interface AppError {
  code: ErrorCode
  message: string
  detail?: any
}

class ErrorHandler {
  // 处理 API 错误
  handleApiError(error: any): AppError {
    if (!error.response) {
      // 网络错误
      return {
        code: ErrorCode.NETWORK_ERROR,
        message: '网络连接失败，请检查网络'
      }
    }

    const status = error.response.status
    const data = error.response.data

    switch (status) {
      case 401:
        return {
          code: ErrorCode.AUTH_ERROR,
          message: '登录已过期，请重新登录'
        }

      case 404:
        return {
          code: ErrorCode.COURSE_NOT_FOUND,
          message: '课程不存在'
        }

      case 403:
        return {
          code: ErrorCode.AUTH_ERROR,
          message: data.message || '无权限访问'
        }

      default:
        return {
          code: ErrorCode.NETWORK_ERROR,
          message: data.message || '请求失败'
        }
    }
  }

  // 记录错误日志
  async logError(error: AppError) {
    try {
      await defHttp.post({
        url: '/applet/error/log',
        params: {
          code: error.code,
          message: error.message,
          detail: error.detail,
          url: location.href,
          userAgent: navigator.userAgent,
          timestamp: Date.now()
        }
      })
    } catch (e) {
      console.error('错误日志上报失败', e)
    }
  }

  // 显示错误提示
  showError(error: AppError) {
    alert(error.message)
  }
}

// 使用示例
const errorHandler = new ErrorHandler()

async function initCourse() {
  try {
    const courseId = await getCourseId()
    const detail = await getCourseDetail(courseId)
    return detail
  } catch (e) {
    const error = errorHandler.handleApiError(e)
    await errorHandler.logError(error)
    errorHandler.showError(error)
    throw error
  }
}
```

---

## 七、完整组件示例

### 7.1 直播课程组件

```vue
<!-- LiveCourse.vue - 完整示例 -->

<template>
  <div class="live-course">
    <!-- 加载状态 -->
    <div v-if="loading" class="loading">
      加载中...
    </div>

    <!-- 错误状态 -->
    <div v-else-if="error" class="error">
      {{ error }}
    </div>

    <!-- 正常内容 -->
    <template v-else>
      <!-- 视频播放器 -->
      <video
        ref="videoRef"
        :src="courseState.mediaSrc"
        @timeupdate="onTimeUpdate"
        @ended="onVideoEnd"
      />

      <!-- 课程信息 -->
      <div class="course-info">
        <h1>{{ courseState.title }}</h1>
        <p>观看进度: {{ courseState.watchSec }}秒</p>
      </div>

      <!-- 答题按钮 -->
      <button
        v-if="canAnswer"
        @click="showQuestion"
      >
        开始答题
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'

// 状态
const loading = ref(true)
const error = ref('')
const videoRef = ref<HTMLVideoElement>()

const courseState = reactive({
  courseId: '',
  title: '',
  mediaSrc: '',
  status: 0,
  watchSec: 0,
  answerCount: 0
})

// 计算属性
const canAnswer = computed(() => {
  return courseState.status === 1 && courseState.answerCount < 3
})

// 初始化
onMounted(async () => {
  try {
    const courseId = await getCourseId()
    const detail = await getCourseDetail(courseId)

    Object.assign(courseState, detail)

    // 恢复播放进度
    if (videoRef.value && courseState.watchSec > 0) {
      videoRef.value.currentTime = courseState.watchSec
    }

  } catch (e) {
    error.value = '加载失败，请重试'
  } finally {
    loading.value = false
  }
})

// 播放进度更新
function onTimeUpdate() {
  if (!videoRef.value) return

  const currentTime = Math.floor(videoRef.value.currentTime)
  if (currentTime % 30 === 0) {  // 每30秒上报一次
    reportProgress(currentTime)
  }
}

// 视频播放结束
function onVideoEnd() {
  reportComplete()
}

// 上报进度
async function reportProgress(seconds: number) {
  // ... 上报逻辑
}

// 上报完播
async function reportComplete() {
  // ... 上报逻辑
}

// 显示题目
function showQuestion() {
  // ... 显示题目逻辑
}
</script>
```

---

## 八、相关文档

- [初始化流程详解](./init-01-flow.md)
- [API 接口参考](./init-02-api.md)
- [权限控制体系](./init-03-permission.md)
- [数据处理与状态管理](./init-04-data.md)
- [外部项目集成指南](./init-06-integration.md)
