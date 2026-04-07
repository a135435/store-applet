# 录播观看功能 - API接口文档

> **文档版本**: v3.0
> **模块**: API接口文档

---

## 1. 概述

本文档记录录播观看功能涉及的所有API接口，包括课程、答题、评论、商品、积分等模块。

---

## 2. 课程相关接口

### 2.1 获取课程详情

```typescript
// 接口地址
GET /applet/course/courseDetail?id={courseId}

// 返回数据
interface GetCourseDetailResponse {
  courseId: string           // 课程ID
  title: string              // 课程标题
  img: string                // 课程封面
  status: CourseStatusEnum   // 课程状态
  playType: 0 | 1            // 0=录播, 1=直播

  mediaSrc: string           // 媒体源地址
  duration: number           // 总时长（秒）
  videoEntityId: string      // 视频实体ID

  playStartTime: string      // 播放开始时间
  playEndTime: string        // 播放结束时间
  completionTime: number     // 完播所需时长

  watchSec: number           // 已观看时长
  lastPosition: number       // 上次播放位置
  isCompletePlay: boolean    // 是否完播

  questionList: Question[]   // 题目列表
  answerCount: number        // 答题次数
  isCorrect: boolean         // 是否答题正确

  imGroupId: string          // IM群组ID
  isMute: boolean            // 是否禁言

  groupMgrId: string         // 客服ID
  gmName: string             // 客服名称
  gmQrcodeImgUrl: string     // 客服二维码
  dealerId: string           // 经销商ID

  // ... 更多字段
}
```

### 2.2 获取答题详情

```typescript
// 接口地址
POST /applet/live/answerDetail?id={courseId}

// 返回数据
interface GetLiveDetailResponse {
  isCorrect: 0 | 1           // 是否答题正确
  shareId: string            // 分享ID
  status: CourseStatusEnum   // 课程状态
  answerCount: number        // 答题次数
  dealerId: string           // 经销商ID
  groupMgrId: string         // 客服ID
  timeChunks: TimeChunk[]    // 时间片段
  periodId: string           // 期次ID
  activityId: string         // 活动ID
}

// 时间片段
interface TimeChunk {
  st: string                 // 开始时间
  et: string                 // 结束时间
}
```

---

## 3. 答题相关接口

### 3.1 提交答案

```typescript
// 接口地址
POST /applet/answerQuestions

// 请求参数
interface AnswerQuestionsParams {
  courseId: string
  shareId: string
  dealerId: string
  groupMgrId: string
  createBy: string
  videoCode: string
  videoId: string
  questionAnswerIds: Record<string, string[]>  // 题目ID -> 答案ID列表
  wxappEntityId: string
  playType: 0 | 1
  completionSeconds?: number   // 直播完播时长
}

// 返回数据（成功）
interface HBAndPointsReturn {
  answerMoney: string           // 答题奖励金额
  newMemberMoney: string        // 新会员奖励金额
  answerPoint?: number          // 答题奖励积分
  continuousAnswerPoint?: number // 连续答题奖励积分
  continuousAnswerDay?: number  // 连续答题天数
}

// 返回数据（错误）
interface ErrorAnswerReturn {
  isCorrect: boolean
  answerCount: number
}

// 返回数据（今日已领）
type AlreadyGetHBTodayReturn = '210'

// 返回数据（课程已更新）
interface AfterCourseSyncReturn {
  noAnswer: boolean
}
```

### 3.2 上报视频进度

```typescript
// 接口地址
POST /applet/anchorPoint/videoProcessV3

// 请求参数
interface NewVideoProcessParams {
  courseId: string
  playFlag: 0 | 1 | 2         // 0=初始, 1=完成, 2=进行中
  shareId: string
  wxappEntityId: string
  createBy: string
  groupMgrId: string
  dealerId: string
  videoPlayStartTime: string   // 播放开始时间
  videoPlayEndTime: string     // 播放结束时间
  courseStartDate: string      // 课程开始日期
  courseEndDate: string        // 课程结束日期
  isLiveCycle: 0 | 1           // 是否循环播放
  durationTime: number         // 持续时长
  videoId: string
  periodPercent: number        // 完播百分比
  periodInterval: number       // 上报间隔
  courseType: 0 | 1            // 课程类型
  lastPositionSeconds?: number // 上次位置
  completionSeconds?: number   // 完播时长（直播）
  liveStreamingStart?: string  // 直播开始时间
  liveStreamingEnd?: string    // 直播结束时间
}
```

### 3.3 获取观看时长

```typescript
// 接口地址
POST /applet/getWatchSeconds

// 请求参数
interface GetWatchSecondsParams {
  createBy: string
  courseId: string
}

// 返回数据
// number: 观看时长（秒）
```

---

## 4. 评论相关接口

### 4.1 发送评论

```typescript
// 接口地址
POST /applet/live/sendComment

// 请求参数
interface SendCommentParams {
  comment: string
  type: CommentTypeEnum
  courseId: string
  playStartTime: string
  playEndTime: string
  groupMgrId: string
  memberId: string
  nickName?: string
  img?: string
  courseTplId?: string
}
```

### 4.2 获取直播评论

```typescript
// 接口地址
POST /applet/live/getLiveComment

// 请求参数
interface GetLiveCommentParams {
  searchMils: number          // 搜索时间戳
  courseTplId?: string        // 课程模板ID（直播）
  courseId?: string           // 课程ID（录播）
}

// 返回数据
interface GetCommentResponseItem[] {
  id: string
  comment: string
  createTime: string
  type: CommentTypeEnum
  memberId: string
  nickName: string
  img: string
  groupMgrId: string
  isDeleted: boolean
  imCommentId?: string
}
```

---

## 5. 商品相关接口

### 5.1 获取商品列表

```typescript
// 接口地址
POST /applet/product/getProductList

// 请求参数
interface GetProductListParams {
  courseTplId: string
  page: number
  pageSize: number
}

// 返回数据
interface ProductInfo[] {
  id: string
  frontName: string
  img: string
  price: number
  originalPrice: number
  description: string
  productShelfTime: number
  productShelfDownTime: number
  shelfDownType: 0 | 1
  isAutoShelf: 0 | 1
  isRecommend: 0 | 1
  shelfTipWord: string
  productAutoConfigList?: ProductAutoConfig[]
}
```

### 5.2 获取商品详情

```typescript
// 接口地址
GET /applet/product/getProductDetail?id={productId}

// 返回数据
interface ProductDetail extends ProductInfo {
  skuList: SkuInfo[]
  detailImages: string[]
  specList: SpecInfo[]
}

interface SkuInfo {
  id: string
  productId: string
  name: string
  price: number
  stock: number
  specs: SpecValue[]
}

interface SpecInfo {
  name: string
  values: string[]
}
```

---

## 6. 积分相关接口

### 6.1 视频完播积分

```typescript
// 接口地址
POST /applet/points/videoCompletion

// 请求参数
interface VideoCompletionParams {
  courseId: string
  videoId: string
  type?: JPointsNoticeV2TypeEnum
}

// 返回数据
interface VideoCompletionData {
  firstTimeViewingPoint: number
  completionPoint: number
  continuousCompletionPoint: number
  continuousCompletionDay: number
}
```

### 6.2 完成积分任务

```typescript
// 接口地址
POST /applet/points/completePointTask

// 请求参数
interface CompletePointTaskParams {
  type: PointRuleTypeEnum
  courseId?: string
}

// 返回数据
interface PointTaskResult {
  point: number
  continuousDay?: number
}
```

---

## 7. 红包相关接口

### 7.1 红包倒计时

```typescript
// 接口地址
POST /applet/hbCountdown

// 请求参数
interface HBCountdownParams {
  courseId: string
}

// 返回数据
interface HBCountdownResponse {
  countdown: number           // 倒计时（秒）
  amount: number              // 红包金额
}
```

### 7.2 领取时长红包

```typescript
// 接口地址
POST /applet/receiveTimeHb

// 请求参数
interface ReceiveTimeHbParams {
  courseId: string
}

// 返回数据
interface ReceiveTimeHbResponse {
  amount: number              // 领取金额
  totalReceived: number       // 累计领取
}
```

### 7.3 首次完播标记

```typescript
// 接口地址
GET /applet/course/fakeLive/firstFinish?courseId={courseId}

// 说明
// 录播时，如果首次达到完播条件，调用此接口
// 后端将设置 courseFirstFinishStatus = true
```

---

## 8. 优惠券相关接口

### 8.1 获取录播优惠券列表

```typescript
// 接口地址
GET /applet/coupon/getReplayCouponList?courseId={courseId}

// 返回数据
interface CouponInfo[] {
  id: string
  name: string
  type: CouponType
  value: number
  minAmount: number
  startTime: string
  endTime: string
  isReceived: boolean
  status: CouponStatus
}
```

### 8.2 领取优惠券

```typescript
// 接口地址
POST /applet/coupon/receiveReplayCoupon

// 请求参数
interface ReceiveCouponParams {
  couponId: string
  courseId: string
}
```

---

## 9. 系统配置接口

### 9.1 获取系统变量

```typescript
// 接口地址
POST /applet/system/getSystemVarValueByList

// 请求参数
interface GetSystemVarParams {
  keys: SystemVarEnum[]
}

// 返回数据
interface SystemVarValue[] {
  key: string
  value: string
}

// 系统变量枚举
export const enum SystemVarEnum {
  ErrorAnswerMaxCount = 'errorAnswerMaxCount',           // 答错最大次数
  IsCanExamResetByMaxTime = 'isCanExamResetByMaxTime',   // 是否允许多轮答题
  ongoingUpdateTimeMin = 'ongoingUpdateTimeMin',         // 上报最小间隔
  ongoingUpdateTimeMax = 'ongoingUpdateTimeMax',         // 上报最大间隔
  isCanAnswerWhenCompleted = 'isCanAnswerWhenCompleted', // 完播后可答题
  isShowExamMgrInfo = 'isShowExamMgrInfo',               // 显示客服信息
  isShowFollowwxOffical = 'isShowFollowwxOffical',       // 显示关注公众号
  allowAnswerAfterPlayEndTime = 'allowAnswerAfterPlayEndTime', // 课程结束后可答题
  limitMemberMoney = 'limitMemberMoney',                 // 限制会员金额
  memberMoneyUpperLimit = 'memberMoneyUpperLimit',       // 会员金额上限
  isOpenMall = 'isOpenMall',                             // 开启商城
  isMallRelease = 'isMallRelease',                       // 商城发布
  isShowHbAmount = 'isShowHbAmount',                     // 显示红包金额
  mallAppID = 'mallAppID',                               // 商城AppID
  liveCommentSendIntervalTime = 'liveCommentSendIntervalTime', // 评论发送间隔
  isOpenExclusiveLink = 'isOpenExclusiveLink',           // 开启专属链接
  streamPlaybackMode = 'streamPlaybackMode',             // 直播回放模式
  showVideoWatermark = 'showVideoWatermark',             // 显示水印
}
```

---

## 10. 错误码说明

| 错误码 | 说明 |
|--------|------|
| 200 | 成功 |
| 210 | 今日已领取红包 |
| 400 | 参数错误 |
| 401 | 未授权 |
| 403 | 无权限 |
| 500 | 服务器错误 |

---

## 11. 相关文档

- [09-数据结构文档](./09-数据结构文档.md) - 数据类型定义
- [10-配置规则文档](./10-配置规则文档.md) - 系统配置

---

**文档维护者**: AI Assistant
**最后更新**: 2026-04-01