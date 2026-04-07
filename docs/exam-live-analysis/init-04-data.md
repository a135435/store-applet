# 数据处理与状态管理

> **文档类型**: 核心文档
> **适用场景**: 外部项目集成参考
> **最后更新**: 2026-04-02

---

## 一、状态管理架构

### 1.1 状态管理模式

本项目采用 **reactive + hooks** 模式进行状态管理：

```
┌─────────────────────────────────────────────────────────────────┐
│                      状态管理架构                                │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                    全局状态 (Pinia Store)                        │
├─────────────────────────────────────────────────────────────────┤
│  • useUserStore     - 用户信息、Token、权限                      │
│  • useSystemStore   - 系统配置、图片前缀                         │
│  • useScrmStore     - SCRM 上下文环境                           │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    模块级状态 (Hooks + Reactive)                 │
├─────────────────────────────────────────────────────────────────┤
│  • useExamDetail           - 课程详情                           │
│  • useExamSystemVar        - 系统变量                           │
│  • useAnswerStatus         - 答题状态                           │
│  • useActivityProgram      - 活动节目                           │
│  • useCheckIn              - 签到状态                           │
│  • useComment              - 评论状态                           │
│  • useLuckBag              - 福袋状态                           │
│  • useLottery              - 抽奖状态                           │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    本地缓存 (LocalStorage)                       │
├─────────────────────────────────────────────────────────────────┤
│  • VideoProcess        - 视频进度                               │
│  • VideoFinished       - 视频完成状态                           │
│  • StreamProcessSeconds - 直播观看秒数                          │
│  • IsWatched           - 是否观看过                             │
│  • State               - 状态缓存                               │
│  • ApiPrefix           - API 前缀缓存                           │
└─────────────────────────────────────────────────────────────────┘
```

---

## 二、核心状态对象

### 2.1 课程详情状态 (courseDetailReactive)

**源码位置**: `src/views/Exam/hooks/useExamDeatil.ts`

```typescript
interface CourseDetail {
  // ========== 基础信息 ==========
  /** 课程 ID */
  id: string

  /** 课程模板 ID */
  courseTplId: string

  /** 视频唯一标识 */
  videoCode: string

  /** 课程标题 */
  title: string

  /** 课程封面 */
  img: string

  /** 媒体源地址 */
  mediaSrc: string

  /** 视频实体 ID */
  videoEntityId: string

  /** 课程状态 */
  status: CourseStatusEnum

  // ========== 时间信息 ==========
  /** 播放开始时间 */
  playStartTime: string

  /** 播放结束时间 */
  playEndTime: string

  /** 视频时长（秒） */
  duration: number

  /** 直播开始时间 */
  liveStreamingStart?: string

  /** 直播结束时间 */
  liveStreamingEnd?: string

  // ========== 答题信息 ==========
  /** 答题次数 */
  answerCount: number

  /** 题目列表 */
  questionList: QuestionList

  /** 正确答案映射 */
  correctAnswerMap: Record<string, string[]>

  /** 是否答对 */
  isCorrect: boolean

  // ========== 观看信息 ==========
  /** 观看时长（秒） */
  watchSec: number

  /** 是否完播 */
  isCompletePlay: boolean

  /** 课程是否结束 */
  isCourseEnd: boolean

  // ========== 活动信息 ==========
  /** 期数 ID */
  periodId: string

  /** 活动ID */
  activityId: string

  /** 是否初始化活动 */
  isInitActivity: boolean

  // ========== 促转信息 ==========
  /** 促转时长 */
  conversionSeconds: number

  /** 促转链接 */
  conversionUrl: string

  /** 促转资料类型 1=图片 2=视频 */
  conversionProfileType: 1 | 2

  /** 促转资料 */
  conversionProfile: string

  // ========== 配置信息 ==========
  /** 播放类型 0=录播 1=直播 */
  playType: 0 | 1

  /** 分享 ID */
  shareId: string

  /** 分享描述 */
  shareDesc: string

  // ========== 关联信息 ==========
  /** 经销商 ID */
  dealerId: string

  /** 群管 ID */
  groupMgrId: string

  /** 群管名称 */
  gmName: string

  /** 群管二维码 */
  gmQrcodeImgUrl?: string

  // ========== 签到信息 ==========
  /** 是否需要签到 */
  frontSignIn: 0 | 1

  /** 需签到总次数 */
  frontRandomSignInCount: number

  /** 签到弹窗次数 */
  frontPopUpSignInCount: number

  /** 已签到成功次数 */
  frontSignInCount: number

  // ========== 虚拟人数 ==========
  /** 最小虚拟人数 */
  minVirtualNum: number

  /** 最大虚拟人数 */
  maxVirtualNum: number

  // ========== 商品信息 ==========
  /** 商品开关 */
  productSwitch: 0 | 1

  /** 商城 AppID */
  appId?: string

  /** 商城链接 */
  mallLink?: string

  /** 商品 ID */
  stoProductId?: string

  // ========== IM 信息 ==========
  /** IM 群组 ID */
  imGroupId: string

  /** 是否禁言 */
  isMute: boolean

  // ========== 其他 ==========
  /** 是否云直播 */
  isCloudStream: boolean

  /** 链接过期时间 */
  linkExpireDate?: string

  /** 完播时间（直播） */
  completionTime: number

  /** 专属链接 */
  exclusiveLinkUrl?: string

  /** 是否新会员 */
  isNewMember?: boolean

  /** 客服类型 */
  mchType?: string
}

// 创建响应式状态
const courseDetailReactive = reactive<CourseDetail>({
  id: '',
  courseTplId: '',
  videoCode: '',
  title: '',
  img: '',
  mediaSrc: '',
  // ... 初始化所有字段
})
```

---

### 2.2 房间配置状态 (examRoomConfigReactive)

```typescript
interface ExamRoomConfig {
  // ========== 用户信息 ==========
  /** 用户 ID */
  userId: string

  /** 用户角色 */
  roleType: RoleTypeEnum

  // ========== 样式配置 ==========
  /** 直播间风格 */
  roomStyle: RoomStyleEnum

  /** UI 类型 */
  UIType: CourseUITypeEnum

  // ========== 评论配置 ==========
  /** 是否开启评论 */
  enableComment: 0 | 1

  /** 评论最大字数 */
  commentMaxLength: number

  // ========== 播放配置 ==========
  /** 自动播放 */
  autoPlay: 0 | 1

  /** 是否显示进度条 */
  displayProgress: 0 | 1

  /** 是否允许暂停 */
  enablePause: 0 | 1

  /** 是否可以跳转 */
  isCanSeek: boolean

  // ========== 答题配置 ==========
  /** 是否显示课程详情 */
  displayCourseDetail: 0 | 1

  /** 完播百分比 */
  periodPercent: number

  // ========== 轮播配置 ==========
  /** 是否轮播 */
  isLiveCycle: 0 | 1

  /** 轮播间隔（分钟） */
  intervalTime: number

  /** 是否直播间轮播 */
  isStreamCycleMode: boolean

  // ========== 上报配置 ==========
  /** 进度上报间隔（秒） */
  ongoingTimeSecond: number

  // ========== 功能开关 ==========
  /** 是否开启促转 */
  isConversion: 0 | 1

  /** 是否开启榜单 */
  frontSupportShareTop: 0 | 1

  /** 是否有商品 */
  isHasProduct: boolean
}

const examRoomConfigReactive = reactive<ExamRoomConfig>({
  userId: '',
  roleType: RoleTypeEnum.Member,
  roomStyle: RoomStyleEnum.NotReady,
  enableComment: 1,
  commentMaxLength: 50,
  autoPlay: 1,
  displayProgress: 1,
  enablePause: 1,
  isCanSeek: false,
  displayCourseDetail: 1,
  periodPercent: 100,
  isLiveCycle: 0,
  intervalTime: 0,
  isStreamCycleMode: false,
  ongoingTimeSecond: 30,
  isConversion: 0,
  frontSupportShareTop: 0,
  isHasProduct: false,
  UIType: CourseUITypeEnum.First
})
```

---

### 2.3 答题状态 (examAnswerStatusReactive)

```typescript
interface ExamAnswerStatus {
  // ========== 媒体状态 ==========
  /** 视频是否完播 */
  isMediaEnd: boolean

  /** 视频初始化状态 -1=初始化 1=成功 2=已上传锚点 */
  isInit: -1 | 1 | 2

  /** 是否重复播放 */
  isRepeatPlay: boolean

  // ========== 答题状态 ==========
  /** 是否已经提交 */
  isAlreadyAnswer: boolean

  /** 是否可以提交 */
  isCanAnswer: boolean

  /** 答错后是否允许重置 */
  isCanReset: boolean

  /** 答错最大次数 */
  answerMaxCount: number

  // ========== 奖励信息 ==========
  /** 新会员奖励金额 */
  newMemberMoney: string

  /** 本次答题金额 */
  answerMoney: string

  // ========== 时间信息 ==========
  /** 提交时间 */
  answerTimestamp?: number

  /** 视频开始播放时间 */
  videoPlayStartTime?: string
}

const examAnswerStatusReactive = reactive<ExamAnswerStatus>({
  isMediaEnd: false,
  isInit: -1,
  isRepeatPlay: false,
  isAlreadyAnswer: false,
  isCanAnswer: false,
  isCanReset: false,
  answerMaxCount: 3,
  newMemberMoney: '',
  answerMoney: ''
})
```

---

### 2.4 系统变量状态 (examSystemVarReactive)

```typescript
interface ExamSystemVar {
  // ========== 答题配置 ==========
  /** 答错最大次数 */
  maxResetCount: number

  /** 是否可重置 */
  canReset: boolean

  // ========== 时间配置 ==========
  /** 进度上报最小间隔 */
  ongoingUpdateTimeMin: number

  /** 进度上报最大间隔 */
  ongoingUpdateTimeMax: number

  // ========== 功能开关 ==========
  /** 完播后是否可答题 */
  isCanAnswerWhenCompleted: boolean

  /** 是否显示客服信息 */
  isShowExamMgrInfo: boolean

  /** 是否显示关注公众号 */
  isShowFollowwxOffical: boolean

  /** 播放结束后是否允许答题 */
  allowAnswerAfterPlayEndTime: boolean

  /** 过期后是否可进入 */
  isCanEnterCourseWhenExpired: boolean

  // ========== 金额配置 ==========
  /** 是否限制会员金额 */
  limitMemberMoney: boolean

  /** 会员金额上限 */
  memberMoneyUpperLimit: number

  // ========== 商城配置 ==========
  /** 是否开启商城 */
  isOpenMall: boolean

  /** 商城是否发布 */
  isMallRelease: boolean

  /** 商城 AppID */
  mallAppId: string

  // ========== 显示配置 ==========
  /** 是否显示红包金额 */
  isShowHbAmount: boolean

  /** 评论发送间隔 */
  liveCommentSendIntervalTime: number

  /** 是否开启专属链接 */
  isOpenExclusiveLink: boolean

  /** 直播回放模式 */
  streamPlaybackMode: string

  /** 是否显示水印 */
  showVideoWatermark: boolean
}

const examSystemVarReactive = reactive<ExamSystemVar>({
  maxResetCount: 3,
  canReset: false,
  ongoingUpdateTimeMin: 30,
  ongoingUpdateTimeMax: 60,
  isCanAnswerWhenCompleted: false,
  isShowExamMgrInfo: true,
  // ... 其他默认值
})
```

---

## 三、状态更新机制

### 3.1 Hooks 暴露更新函数

```typescript
// useExamDetail.ts
export function useExamDetail() {
  // 设置课程详情字段
  function setExamDetailVal<T extends keyof CourseDetail>(
    key: T,
    val: CourseDetail[T]
  ) {
    courseDetailReactive[key] = val
  }

  // 设置房间配置字段
  function setExamRoomConfigVal<T extends keyof ExamRoomConfig>(
    key: T,
    val: ExamRoomConfig[T]
  ) {
    examRoomConfigReactive[key] = val
  }

  return {
    courseDetailReactive,
    examRoomConfigReactive,
    setExamDetailVal,
    setExamRoomConfigVal,
    getExamDetail
  }
}
```

### 3.2 使用示例

```typescript
// 在组件中使用
import { useExamDetail } from './hooks/useExamDeatil'

const {
  courseDetailReactive,
  examRoomConfigReactive,
  setExamDetailVal,
  setExamRoomConfigVal
} = useExamDetail()

// 更新单个字段
setExamDetailVal('title', '新课程标题')
setExamRoomConfigVal('autoPlay', 1)

// 直接访问响应式数据
console.log(courseDetailReactive.title)
console.log(examRoomConfigReactive.autoPlay)
```

---

## 四、本地缓存策略

### 4.1 缓存工具封装

**源码位置**: `src/utils/cache/storageCache.ts`

```typescript
import { createStorage } from '@/utils/cache/storage'

// 创建缓存实例
const videoProcessStorage = createStorage(CacheConfig.VideoProcess)
const videoFinishedStorage = createStorage(CacheConfig.VideoFinished)
const streamProcessSecStorage = createStorage(CacheConfig.StreamProcessSeconds)
const isWatchedStorage = createStorage(CacheConfig.IsWatched)

// 使用示例
// 设置缓存 - 带 key
videoProcessStorage.set('120', 'video_001')  // 120秒, video_001

// 获取缓存
const process = videoProcessStorage.get('video_001')  // 120

// 删除缓存
videoProcessStorage.remove('video_001')

// 清空缓存
videoProcessStorage.clear()
```

### 4.2 缓存配置

```typescript
// src/utils/cache/config.ts
export const CacheConfig = {
  /** 视频进度 */
  VideoProcess: {
    key: 'VIDEO_PROCESS',
    expire: 7 * 24 * 60 * 60 * 1000  // 7天
  },

  /** 视频完成状态 */
  VideoFinished: {
    key: 'VIDEO_FINISHED',
    expire: 7 * 24 * 60 * 60 * 1000
  },

  /** 直播观看秒数 */
  StreamProcessSeconds: {
    key: 'STREAM_PROCESS_SECONDS',
    expire: 7 * 24 * 60 * 60 * 1000
  },

  /** 是否观看过 */
  IsWatched: {
    key: 'IS_WATCHED',
    expire: 7 * 24 * 60 * 60 * 1000
  },

  /** 状态缓存 */
  State: {
    key: 'STATE',
    expire: 24 * 60 * 60 * 1000  // 1天
  },

  /** API 前缀 */
  ApiPrefix: {
    key: 'API_PREFIX',
    expire: 24 * 60 * 60 * 1000
  }
}
```

---

## 五、数据流转流程

### 5.1 完整数据流

```
┌─────────────────────────────────────────────────────────────────┐
│                        数据流转流程                              │
└─────────────────────────────────────────────────────────────────┘

API 请求
    │
    ▼
┌─────────────────┐
│  数据处理       │  ← 数据转换、格式化、校验
│  (Hooks 中)    │
└─────────────────┘
    │
    ▼
┌─────────────────┐
│  状态更新       │  ← reactive 赋值
│  (Reactive)    │
└─────────────────┘
    │
    ├──────────────────┬──────────────────┐
    │                  │                  │
    ▼                  ▼                  ▼
┌─────────┐     ┌─────────┐      ┌─────────┐
│ UI 响应  │     │ 本地缓存 │      │ 其他组件 │
│ (渲染)   │     │ (持久化) │      │ (inject) │
└─────────┘     └─────────┘      └─────────┘
```

### 5.2 课程详情数据流

```typescript
// 1. API 请求
const rawData = await getLiveDetail(courseId)

// 2. 数据处理
const resp = rawData.data
calcDiff(Number(rawData.timestamp))  // 时间校准

// 3. 状态更新
courseDetailReactive.id = resp.courseId
courseDetailReactive.title = resp.title
courseDetailReactive.status = resp.status
// ... 更多字段

// 4. 缓存更新
if (examRoomConfigReactive.roomStyle == RoomStyleEnum.stream) {
  streamProcessSecStorage.set(
    courseDetailReactive.watchSec,
    courseDetailReactive.videoCode
  )
}

// 5. UI 自动响应 (Vue 响应式)
// 模板中直接使用 courseDetailReactive.title 即可
```

---

## 六、跨组件状态共享

### 6.1 provide/inject 模式

```typescript
// 父组件 - provide
import { provide } from 'vue'
import { useExamDetail } from './hooks/useExamDeatil'

const { courseDetailReactive, examRoomConfigReactive } = useExamDetail()

provide('courseDetail', courseDetailReactive)
provide('examRoomConfig', examRoomConfigReactive)

// 子组件 - inject
import { inject } from 'vue'

const courseDetail = inject('courseDetail')
const examRoomConfig = inject('examRoomConfig')

console.log(courseDetail.title)
```

### 6.2 Hooks 单例模式

```typescript
// hooks/useExamDeatil.ts
// 模块顶层定义响应式对象（单例）
const courseDetailReactive = reactive<CourseDetail>({ ... })

// 导出函数，每次调用返回同一实例
export function useExamDetail() {
  return {
    courseDetailReactive,
    // ...
  }
}

// 不同组件调用获取同一状态
// 组件 A
const { courseDetailReactive } = useExamDetail()

// 组件 B
const { courseDetailReactive } = useExamDetail()  // 同一实例
```

---

## 七、相关文档

- [初始化流程详解](./init-01-flow.md)
- [API 接口参考](./init-02-api.md)
- [权限控制体系](./init-03-permission.md)
- [代码示例集合](./init-05-examples.md)
