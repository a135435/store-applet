# 08 - Hooks 分析

> **目标**: 理解核心 Hooks 的实现逻辑

---

## 一、Hooks 概览

| Hook | 文件 | 功能 |
|------|------|------|
| `useExamDetail` | `hooks/useExamDetail.ts` | 课程详情管理 |
| `useAnswerStatus` | `hooks/useAnswerStatus.ts` | 答题状态管理 |
| `useActivityProgram` | `hooks/useActivityProgram.ts` | 活动节目管理 |
| `useActivityProgramStatus` | `hooks/useActivityProgramStatus.ts` | 活动状态管理 |
| `useStreamIntervalData` | `hooks/useStreamIntervalData.ts` | 直播轮询数据 |
| `useLocalTimeCalibration` | `hooks/useLocalTimeCalibration.ts` | 时间校准 |
| `useCheckIn` | `hooks/useCheckIn.ts` | 签到功能 |
| `useLuckBag` | `hooks/useLuckBag.ts` | 福袋功能 |
| `useStorePopup` | `hooks/useStorePopup.ts` | 商城弹窗 |
| `useStoreAutoDownUp` | `hooks/useStoreAutoDownUp.ts` | 商品上下架 |
| `useFinishCountDownInterval` | `hooks/useFinishCountDownInterval.ts` | 完播倒计时 |
| `useExamSystemVar` | `hooks/useExamSystemVar.ts` | 系统变量 |

---

## 二、useExamDetail

### 2.1 功能说明

核心课程数据管理，包含课程详情和直播间配置。

### 2.2 核心状态

```typescript
// 课程详情
const courseDetailReactive = reactive<CourseDetail>({
  courseId: '',
  courseTplId: '',
  courseName: '',
  mediaSrc: '',           // 媒体源地址
  playType: CoursePlayType.Record,
  hasLivePlayback: 0,
  isUseRTM: false,
  status: CourseStatusEnum.idle,
  questionList: [],
  questionTime: 0,        // 答题时间点
  answerCount: 0,         // 答题次数
  courseStartTime: '',    // 课程开始时间
  courseDuration: 0,      // 课程时长
  // ...
})

// 直播间配置
const examRoomConfigReactive = reactive<ExamRoomConfig>({
  userId: '',
  roleType: RoleTypeEnum.Member,
  roomStyle: RoomStyleEnum.NotReady,
  displayCourseDetail: 1,
  commentMaxLength: 50,
  enableComment: 1,
  autoPlay: 1,
  displayProgress: 1,
  enablePause: 1,
  isCanSeek: false,
  ongoingTimeSecond: 30,
  periodPercent: 100,
  isLiveCycle: 0,
  intervalTime: 0,
  isHasProduct: false,
  UIType: CourseUITypeEnum.First
})
```

### 2.3 核心方法

```typescript
// 获取课程详情
async function getExamDetail() {
  const { playType } = courseDetailReactive

  let res
  if (playType === CoursePlayType.Live) {
    res = await getLiveDetail({ courseId })
  } else {
    res = await getWebCourseDetail({ courseId })
  }

  // 更新状态
  Object.assign(courseDetailReactive, res.data.courseDetail)
  Object.assign(examRoomConfigReactive, res.data.roomConfig)

  // 时间校准
  calcDiff(res.data.serverTimestamp)

  return res.data
}

// 检查课程是否结束
function checkCourseEnd() {
  const { courseStartTime, courseDuration } = courseDetailReactive
  const endTime = new Date(courseStartTime).getTime() + courseDuration * 1000
  return Date.now() >= endTime
}

// 启动课程结束检查定时器
function startCheckCourseEndTimer(callback: () => void) {
  const { courseStartTime, courseDuration } = courseDetailReactive
  const endTime = new Date(courseStartTime).getTime() + courseDuration * 1000
  const delay = endTime - Date.now()

  if (delay > 0) {
    setTimeout(callback, delay)
  }
}
```

---

## 三、useActivityProgram

### 3.1 功能说明

管理直播间活动节目（红包、新会员红包等）。

### 3.2 核心逻辑

```typescript
// 活动节目列表
const activityProgramListRef = ref<ActivityProgram[]>([])

// 已参与的活动历史
const activityProgramHistoryListRef = ref<string[]>([])

// 获取活动节目
async function getActivityProgram() {
  const res = await getActivityProgramApi({
    courseId: courseDetailReactive.courseId
  })

  // 过滤已结束的活动
  const nowTime = getDateAfterCalibration().getTime()
  const activeList = res.data.filter(item => {
    // 计算结束时间
    const startTime = calcProgramStartTime(item)
    const endTime = calcProgramEndTime(item)

    // 过滤条件
    const isNotEnded = nowTime < endTime
    const isNotParticipated = !activityProgramHistoryListRef.value.includes(item.id)

    // 新会员红包特殊过滤
    const isNewMemberValid = checkNewMemberCondition(item)

    return isNotEnded && isNotParticipated && isNewMemberValid
  })

  activityProgramListRef.value = activeList
}

// 启动轮询
function startPolling() {
  const randomInterval = 1000 + Math.random() * 2000  // 1-3秒

  pollingTimer = setTimeout(async () => {
    await getActivityProgram()
    startPolling()  // 递归调用
  }, randomInterval)
}
```

---

## 四、useStreamIntervalData

### 4.1 功能说明

管理直播轮播模式下的时间分片数据。

### 4.2 核心逻辑

```typescript
interface UseStreamIntervalDataParams {
  courseIntervalSec: number      // 轮播间隔 (秒)
  courseStartTime: string        // 课程开始时间
  courseMediaDurationSec: number // 课程时长 (秒)
  timeChunks: TimeChunk[]        // 时间分块
  courseId: string
}

interface TimeChunk {
  st: string   // 开始时间
  et: string   // 结束时间
}

// 当前播放进度 (秒)
function getStreamProgress() {
  const chunks = getChunks()
  if (!chunks) return 0

  const nowDate = getDateAfterCalibration()

  // 判断是否在轮播间隔中
  if (nowDate.getTime() < chunks.et - (courseIntervalSec * 1000)) {
    const timeDiff = getTimeDiffByCourseStartTime()
    return Math.floor(timeDiff / 1000)
  }

  return 0
}

// 判断是否在轮播间隔中
function isNowTimeInStreamInterval() {
  const chunks = getChunks()
  if (!chunks) return false

  const nowDate = getDateAfterCalibration()
  const intervalStart = chunks.et - (courseIntervalSec * 1000)

  return nowDate.getTime() >= intervalStart && nowDate.getTime() < chunks.et
}

// 获取当前时间块
function getChunks(): TimeChunk | null {
  const nowDate = getDateAfterCalibration()

  for (const chunk of timeChunks) {
    const startTime = new Date(chunk.st).getTime()
    const endTime = new Date(chunk.et).getTime()

    if (nowDate.getTime() >= startTime && nowDate.getTime() < endTime) {
      return chunk
    }
  }

  return null
}

// 同步服务器播放时间
async function syncChunkTime() {
  const res = await getChunkTime({ courseId })
  steamIntervalDataReative.playedTime = res.data.playedTime
}
```

---

## 五、useLocalTimeCalibration

### 5.1 功能说明

本地时间校准，消除服务器时间差。

### 5.2 核心实现

```typescript
let _diff = 0  // 时间差值 (服务器时间 - 本地时间)

// 计算时间差
function calcDiff(comparativeTimestamp: number) {
  const nowTimestamp = new Date().getTime()

  // 小于2秒的误差忽略
  const diff = comparativeTimestamp - nowTimestamp
  _diff = Math.abs(diff) < 2000 ? 0 : diff
}

// 获取校准后的时间
function getDateAfterCalibration() {
  const nowTimestamp = new Date().getTime()
  return new Date(nowTimestamp + _diff)
}

// 获取时间差
function getTimeDiff() {
  return _diff
}
```

### 5.3 使用示例

```typescript
// 获取课程详情时计算时间差
const res = await getLiveDetail({ courseId })
calcDiff(res.data.serverTimestamp)

// 后续时间计算都使用校准后的时间
const nowTime = getDateAfterCalibration()
const progress = Math.floor((nowTime.getTime() - startTime.getTime()) / 1000)
```

---

## 六、useCheckIn

### 6.1 功能说明

视频播放过程中的随机签到。

### 6.2 核心逻辑

```typescript
// 签到时间点
const checkInPoints = ref<number[]>([])

// 当前签到次数
const currentCheckInCount = ref(0)

// 是否全部签到成功
const isCheckInAllSuccess = ref(false)

// 是否显示签到弹窗
const showCheckIn = ref(false)

// 计算签到时间点
function computedCheckInTime() {
  const { randomPauseTime, courseDuration } = examRoomConfigReactive

  if (randomPauseTime <= 0) return []

  const points: number[] = []
  const minTime = 30           // 最早30秒
  const maxTime = courseDuration - 30  // 最晚结束前30秒
  const interval = (maxTime - minTime) / randomPauseTime

  for (let i = 0; i < randomPauseTime; i++) {
    // 在每个区间内随机生成时间点
    const baseTime = minTime + interval * i
    const randomOffset = Math.random() * interval * 0.8
    points.push(Math.floor(baseTime + randomOffset))
  }

  checkInPoints.value = points
}

// 监听播放进度
watch(nowVideoTimeRef, (time) => {
  const nextCheckInTime = checkInPoints.value[currentCheckInCount.value]

  if (nextCheckInTime && time >= nextCheckInTime) {
    showCheckIn.value = true
  }
})

// 签到
async function handleCheckIn() {
  const res = await courseSignIn({
    courseId: courseDetailReactive.courseId,
    checkInIndex: currentCheckInCount.value
  })

  if (res.success) {
    currentCheckInCount.value++
    showCheckIn.value = false

    // 检查是否全部签到
    if (currentCheckInCount.value >= checkInPoints.value.length) {
      isCheckInAllSuccess.value = true
    }
  }
}
```

---

## 七、useLuckBag

### 7.1 功能说明

管理直播间福袋抽奖。

### 7.2 核心状态

```typescript
const showLuckBagPopup = ref(false)
const showLuckBagBtn = ref(false)
const luckyBagType = ref<LuckyBagPopupEnum>(LuckyBagPopupEnum.SUPER_LUCKY_BAG)
const luckyBagOptType = ref<LuckyBagTypesEnum>(LuckyBagTypesEnum.NOT_PARTICIPATE)
const luckyBagInfo = ref<LuckyBagInfo | null>(null)
const countDown = ref(0)
```

### 7.3 核心逻辑

```typescript
// 初始化福袋监听
function initLuckBagListener() {
  watch(eventsPoolListRef, (events) => {
    for (const event of events) {
      switch (event.type) {
        case 'lottery_publish_notify':
          handleLuckBagPublish(event.data)
          break
        case 'lottery_winning_notify':
          handleLuckBagWinning(event.data)
          break
        case 'lottery_cancel_notify':
          handleLuckBagCancel(event.data)
          break
      }
    }
  })
}

// 处理福袋发布
async function handleLuckBagPublish(data: LuckBagPublishData) {
  const res = await lotteryGet({ lotteryId: data.lotteryId })
  luckyBagInfo.value = res.data
  showLuckBagBtn.value = true
  countDown.value = data.duration
  startCountDown()
}

// 参与福袋
async function handleLuckBagJoin() {
  const { commentContent, lotteryId } = luckyBagInfo.value!

  // 发送指定评论
  await handleLuckBagCommentSend(commentContent)

  // 调用参与接口
  await lotteryJoin({ lotteryId, commentContent })

  luckyBagOptType.value = LuckyBagTypesEnum.PARTICIPATE_SUCCESS
}

// 倒计时
function startCountDown() {
  countDownTimer = setInterval(() => {
    countDown.value--
    if (countDown.value <= 0) {
      stopCountDown()
    }
  }, 1000)
}
```

---

## 八、useStoreAutoDownUp

### 8.1 功能说明

处理直播间商品自动上架/下架提示。

### 8.2 核心逻辑

```typescript
// 商品上架提示
const showGoodsUpTip = ref(false)
const goodsUpTipInfo = ref<GoodsTipInfo | null>(null)

// 商品下架提示
const showGoodsDownTip = ref(false)
const goodsDownTipInfo = ref<GoodsTipInfo | null>(null)

// 上次播报时间 (5分钟内不重复)
const lastUpTipTime = ref(0)
const lastDownTipTime = ref(0)

// 初始化监听
function initAutoDownUpListener() {
  watch(eventsPoolListRef, (events) => {
    const now = Date.now()

    for (const event of events) {
      // 商品上架
      if (event.type === CommentTypeEnum.goods_up_tip) {
        if (now - lastUpTipTime.value > 5 * 60 * 1000) {
          showGoodsUpTip.value = true
          goodsUpTipInfo.value = event.data
          lastUpTipTime.value = now
        }
      }

      // 商品下架
      if (event.type === CommentTypeEnum.goods_down_tip) {
        if (now - lastDownTipTime.value > 5 * 60 * 1000) {
          showGoodsDownTip.value = true
          goodsDownTipInfo.value = event.data
          lastDownTipTime.value = now
        }
      }
    }
  })
}
```

---

## 九、小程序适配建议

### 9.1 Composables 替代 Hooks

```typescript
// composables/useExamDetail.ts
import { defineStore } from 'pinia'

export const useExamDetailStore = defineStore('examDetail', {
  state: () => ({
    courseDetail: {} as CourseDetail,
    roomConfig: {} as ExamRoomConfig
  }),

  actions: {
    async fetchCourseDetail(courseId: string) {
      // ...
    }
  }
})
```

### 9.2 时间校准工具

```typescript
// utils/time-calibration.ts
class TimeCalibration {
  private diff = 0

  calcDiff(serverTimestamp: number) {
    const localTime = Date.now()
    this.diff = serverTimestamp - localTime
  }

  getCalibratedTime(): Date {
    return new Date(Date.now() + this.diff)
  }
}

export const timeCalibration = new TimeCalibration()
```

---

## 十、关键文件

| 文件 | 功能 |
|------|------|
| `src/views/Exam/hooks/useExamDetail.ts` | 课程详情 |
| `src/views/Exam/hooks/useAnswerStatus.ts` | 答题状态 |
| `src/views/Exam/hooks/useActivityProgram.ts` | 活动节目 |
| `src/views/Exam/hooks/useStreamIntervalData.ts` | 直播轮询 |
| `src/views/Exam/hooks/useLocalTimeCalibration.ts` | 时间校准 |
| `src/views/Exam/hooks/useCheckIn.ts` | 签到 |
| `src/views/Exam/hooks/useLuckBag.ts` | 福袋 |
| `src/views/Exam/hooks/useStoreAutoDownUp.ts` | 商品上下架 |
