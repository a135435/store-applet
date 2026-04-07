# 09 - API 接口文档

> **目标**: 汇总所有直播相关 API 接口

---

## 一、直播相关 API

### 1.1 获取直播详情

```typescript
// POST /applet/live/getLiveDetail
interface GetLiveDetailParams {
  courseId: string
}

interface GetLiveDetailResponse {
  courseDetail: CourseDetail
  roomConfig: ExamRoomConfig
  serverTimestamp: number
}

export const getLiveDetail = (params: GetLiveDetailParams) =>
  defHttp.post<GetLiveDetailResponse>({ url: '/applet/live/getLiveDetail', params })
```

### 1.2 获取网页课程详情

```typescript
// POST /applet/live/getWebCourseDetail
interface GetWebCourseDetailParams {
  courseId: string
}

export const getWebCourseDetail = (params: GetWebCourseDetailParams) =>
  defHttp.post({ url: '/applet/live/getWebCourseDetail', params })
```

### 1.3 上传视频进度

```typescript
// POST /applet/live/postVideoProcess
interface PostVideoProcessParams {
  courseId: string
  progress: number    // 当前播放进度 (秒)
  duration: number    // 视频总时长 (秒)
}

export const postVideoProcess = (params: PostVideoProcessParams) =>
  defHttp.post({ url: '/applet/live/postVideoProcess', params })
```

### 1.4 获取观看秒数

```typescript
// POST /applet/live/getWatchSeconds
interface GetWatchSecondsParams {
  courseId: string
}

interface GetWatchSecondsResponse {
  watchSeconds: number
}

export const getWatchSeconds = (params: GetWatchSecondsParams) =>
  defHttp.post<GetWatchSecondsResponse>({ url: '/applet/live/getWatchSeconds', params })
```

### 1.5 进入/退出直播

```typescript
// GET /applet/live/enterOrExitLive
interface EnterOrExitLiveParams {
  courseId: string
  type: 'enter' | 'exit'
}

export const enterOrExitLive = (params: EnterOrExitLiveParams) =>
  defHttp.get({ url: '/applet/live/enterOrExitLive', params })
```

### 1.6 课程签到

```typescript
// GET /applet/live/courseSignIn
interface CourseSignInParams {
  courseId: string
  checkInIndex: number
}

export const courseSignIn = (params: CourseSignInParams) =>
  defHttp.get({ url: '/applet/live/courseSignIn', params })
```

### 1.7 获取分片播放时间

```typescript
// POST /applet/live/getChunkTime
interface GetChunkTimeParams {
  courseId: string
}

interface GetChunkTimeResponse {
  playedTime: number
}

export const getChunkTime = (params: GetChunkTimeParams) =>
  defHttp.post<GetChunkTimeResponse>({ url: '/applet/live/getChunkTime', params })
```

---

## 二、答题相关 API

### 2.1 提交答案

```typescript
// POST /applet/answerQuestions
interface AnswerQuestionsParams {
  courseId: string
  answerList: Array<{
    questionId: string
    answer: string
  }>
}

interface AnswerQuestionsResponse {
  type: AnswerResultType
  data: {
    points?: number
    hbAmount?: string
  }
}

export const answerQuestions = (params: AnswerQuestionsParams) =>
  defHttp.post<AnswerQuestionsResponse>({ url: '/applet/answerQuestions', params })
```

---

## 三、活动节目 API

### 3.1 获取活动节目列表

```typescript
// POST /applet/activityProgram/getActivityProgram
interface GetActivityProgramParams {
  courseId: string
}

interface ActivityProgram {
  id: string
  type: ActivityProgramTypeEnum       // 1=红包, 2=新会员红包
  name: string
  startMinutes: number               // 开始时间 (分钟)
  endMinutes: number                 // 结束时间 (分钟)
  ruleType: ActivityProgramRuleTypeEnum
  amount: string
}

export const getActivityProgram = (params: GetActivityProgramParams) =>
  defHttp.post<ActivityProgram[]>({ url: '/applet/activityProgram/getActivityProgram', params })
```

### 3.2 抢红包

```typescript
// POST /applet/activityProgram/redPacketGrabbing
interface RedPacketGrabbingParams {
  programId: string
  courseId: string
}

export const redPacketGrabbing = (params: RedPacketGrabbingParams) =>
  defHttp.post({ url: '/applet/activityProgram/redPacketGrabbing', params })
```

---

## 四、福袋相关 API

### 4.1 获取福袋信息

```typescript
// GET /applet/lottery/getLottery
interface GetLotteryParams {
  lotteryId: string
}

interface LotteryInfo {
  lotteryId: string
  prizeName: string
  prizeImage: string
  duration: number
  commentContent: string
  participantsCount: number
}

export const lotteryGet = (params: GetLotteryParams) =>
  defHttp.get<LotteryInfo>({ url: '/applet/lottery/getLottery', params })
```

### 4.2 参与福袋

```typescript
// POST /applet/lottery/joinLottery
interface JoinLotteryParams {
  lotteryId: string
  commentContent: string
}

export const lotteryJoin = (params: JoinLotteryParams) =>
  defHttp.post({ url: '/applet/lottery/joinLottery', params })
```

### 4.3 提交领奖信息

```typescript
// POST /applet/lottery/commitLotteryInfo
interface CommitLotteryInfoParams {
  lotteryId: string
  name: string
  mobile: string
  address?: string
}

export const lotteryCommit = (params: CommitLotteryInfoParams) =>
  defHttp.post({ url: '/applet/lottery/commitLotteryInfo', params })
```

### 4.4 查询中奖名单

```typescript
// GET /applet/lottery/queryWinners
interface QueryWinnersParams {
  lotteryId: string
}

export const lotteryQueryWinners = (params: QueryWinnersParams) =>
  defHttp.get({ url: '/applet/lottery/queryWinners', params })
```

### 4.5 查询参与人数

```typescript
// GET /applet/lottery/queryParticipantsCount
interface QueryParticipantsCountParams {
  lotteryId: string
}

export const queryParticipantsCount = (params: QueryParticipantsCountParams) =>
  defHttp.get<{ count: number }>({ url: '/applet/lottery/queryParticipantsCount', params })
```

---

## 五、抽奖相关 API

### 5.1 触发抽奖

```typescript
// GET /applet/live/tryWinPrize
interface TryWinPrizeParams {
  lotteryId: string
}

export const tryWinPrize = (params: TryWinPrizeParams) =>
  defHttp.get({ url: '/applet/live/tryWinPrize', params })
```

### 5.2 获取中奖信息

```typescript
// GET /applet/live/winPrizeInfo
interface WinPrizeInfoParams {
  lotteryId: string
}

interface WinPrizeInfoResponse {
  isWin: boolean
  prizeInfo?: {
    prizeName: string
    prizeImage: string
  }
}

export const winPrizeInfo = (params: WinPrizeInfoParams) =>
  defHttp.get<WinPrizeInfoResponse>({ url: '/applet/live/winPrizeInfo', params })
```

### 5.3 提交领奖信息

```typescript
// POST /applet/live/prizeGetInfo
interface CommitPrizeGetInfoParams {
  lotteryId: string
  name: string
  mobile: string
  address?: string
}

export const commitPrizeGetInfo = (params: CommitPrizeGetInfoParams) =>
  defHttp.post({ url: '/applet/live/prizeGetInfo', params })
```

---

## 六、评论相关 API

### 6.1 获取当前评论数量

```typescript
// POST /applet/comment/getCurrentCommentsSize
interface GetCurrentCommentsSizeParams {
  courseId: string
}

export const getCurrentCommentsSize = (params: GetCurrentCommentsSizeParams) =>
  defHttp.post<{ size: number }>({ url: '/applet/comment/getCurrentCommentsSize', params })
```

### 6.2 获取课程评论

```typescript
// POST /applet/comment/getCourseComment
interface GetCourseCommentParams {
  courseId: string
  page: number
  pageSize: number
}

export const getCourseComment = (params: GetCourseCommentParams) =>
  defHttp.post({ url: '/applet/comment/getCourseComment', params })
```

### 6.3 发送课程评论

```typescript
// POST /applet/comment/sendCourseComment
interface SendCourseCommentParams {
  courseId: string
  content: string
}

export const sendCourseComment = (params: SendCourseCommentParams) =>
  defHttp.post({ url: '/applet/comment/sendCourseComment', params })
```

---

## 七、IM 相关 API

### 7.1 生成用户签名

```typescript
// GET /applet/im/genUserSign
interface GenUserSignParams {
  userId: string
}

export const genUserSign = (params: GenUserSignParams) =>
  defHttp.get<{ userSign: string }>({ url: '/applet/im/genUserSign', params })
```

### 7.2 获取历史评论

```typescript
// GET /applet/im/getHistoryComment
interface GetHistoryCommentParams {
  groupId: string
  page: number
  pageSize: number
}

export const getHistoryComment = (params: GetHistoryCommentParams) =>
  defHttp.get({ url: '/applet/im/getHistoryComment', params })
```

### 7.3 获取在线人数

```typescript
// GET /applet/im/getOnlineMemberNum
interface GetOnlineMemberNumParams {
  groupId: string
}

export const getOnlineMemberNum = (params: GetOnlineMemberNumParams) =>
  defHttp.get<{ count: number }>({ url: '/applet/im/getOnlineMemberNum', params })
```

### 7.4 获取 SDK AppID

```typescript
// GET /applet/im/getAppInfo
export const getAppInfo = () =>
  defHttp.get<{ appId: string }>({ url: '/applet/im/getAppInfo' })
```

---

## 八、商城相关 API

### 8.1 获取商品列表

```typescript
// GET /applet/goods/list
interface GetGoodsListParams {
  categoryId?: string
  keyword?: string
  page: number
  pageSize: number
}

export const getGoodsList = (params: GetGoodsListParams) =>
  defHttp.get({ url: '/applet/goods/list', params })
```

### 8.2 获取商品详情

```typescript
// GET /applet/goods/detail
interface GetGoodsDetailParams {
  goodsId: string
}

export const getGoodsDetail = (params: GetGoodsDetailParams) =>
  defHttp.get({ url: '/applet/goods/detail', params })
```

### 8.3 创建订单

```typescript
// POST /applet/order/create
interface CreateOrderParams {
  goodsId: string
  skuId: string
  quantity: number
  addressId: string
  couponId?: string
}

export const createOrder = (params: CreateOrderParams) =>
  defHttp.post<{ orderNo: string }>({ url: '/applet/order/create', params })
```

### 8.4 查询订单支付参数

```typescript
// GET /applet/order/payment
interface QueryOrderPaymentParams {
  orderNo: string
}

interface PaymentInfo {
  timeStamp: string
  nonceStr: string
  package: string
  signType: string
  paySign: string
}

export const queryOrderPayment = (params: QueryOrderPaymentParams) =>
  defHttp.get<PaymentInfo>({ url: '/applet/order/payment', params })
```

---

## 九、RTC 连麦相关 API

### 9.1 获取 RTC Token

```typescript
// POST /applet/rtc/getToken
interface GetRTCTokenParams {
  roomId: string
}

interface RTCTokenInfo {
  appId: string
  roomId: string
  token: string
  uid: string
}

export const getRTCToken = (params: GetRTCTokenParams) =>
  defHttp.post<RTCTokenInfo>({ url: '/applet/rtc/getToken', params })
```

### 9.2 请求连麦

```typescript
// POST /applet/rtc/requestStreaming
interface RequestStreamingParams {
  courseId: string
  userId: string
}

export const requestStreaming = (params: RequestStreamingParams) =>
  defHttp.post({ url: '/applet/rtc/requestStreaming', params })
```

---

## 十、API 文件位置

| 文件 | 功能 |
|------|------|
| `src/services/api/stream.ts` | 直播相关 API |
| `src/services/api/comments.ts` | 评论相关 API |
| `src/services/api/imComments.ts` | IM 评论 API |
| `src/services/api/activityProgram.ts` | 活动节目 API |
| `src/services/api/order.ts` | 订单相关 API |
| `src/services/api/product.ts` | 商品相关 API |
