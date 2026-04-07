# API 接口汇总

> **创建日期**: 2026-04-01
> **目标**: 统一管理直播功能相关 API 接口

---

## 一、直播相关 API

### 1.1 获取直播详情

```typescript
// POST /applet/live/answerDetail
// 文件: src/services/api/S/stream.ts

export function getLiveDetail(id: string) {
  return JRequest.post({
    url: `/applet/live/answerDetail?id=${id}`,
    requestConfig: { isReturnRawResponse: true }
  })
}

// 响应结构
interface GetLiveDetailResponse {
  courseDetail: CourseDetail
  roomConfig: ExamRoomConfig
  serverTimestamp: number
}
```

### 1.2 获取网页课程详情

```typescript
// POST /applet/live/webAnswerDetail
// 文件: src/services/api/S/stream.ts

export function getWebCourseDetail(id: string) {
  return JRequest.post({
    url: `/applet/live/webAnswerDetail?id=${id}`,
    requestConfig: { isReturnRawResponse: true }
  })
}
```

### 1.3 上传视频进度

```typescript
// POST /applet/anchorPoint/videoProcessV3
// 文件: src/services/api/S/stream.ts

export function postVideoProcess(params: VideoProcessParams) {
  return JRequest.post({
    url: '/applet/anchorPoint/videoProcessV3',
    params: { data: params },
    options: { timeout: 30000 }
  })
}
```

### 1.4 获取观看秒数

```typescript
// POST /applet/getWatchSeconds
// 文件: src/services/api/S/stream.ts

export function getWatchSeconds(params: {
  createBy: string
  courseId: string
}) {
  return JRequest.post({
    url: '/applet/getWatchSeconds',
    params: { data: params }
  })
}
```

### 1.5 进入/退出直播间

```typescript
// GET /applet/live/enterOrExitLive
// 文件: src/services/api/S/stream.ts

export function enterOrExitLive(params: {
  courseTplId: string
  entryOrExit: 0 | 1  // 0=退出, 1=进入
}) {
  return JRequest.get({
    url: '/applet/live/enterOrExitLive',
    params
  })
}
```

---

## 二、签到相关 API

```typescript
// GET /applet/signIn
// 文件: src/services/api/S/checkIn.ts

export function courseSignIn(params: {
  courseId: string
  type: 1 | 2  // 1=签到成功, 2=签到弹窗
}) {
  return JRequest.get({
    url: '/applet/signIn',
    params
  })
}
```

---

## 三、福袋相关 API

### 3.1 获取福袋信息

```typescript
// GET /applet/lottery/getLottery
// 文件: src/services/api/S/luckBag.ts

export function lotteryGet(params: { lotteryId: string }) {
  return JRequest.get({
    url: '/applet/lottery/getLottery',
    params,
    requestConfig: { isQueryParams: true }
  })
}
```

### 3.2 参与福袋

```typescript
// POST /applet/lottery/joinLottery
// 文件: src/services/api/S/luckBag.ts

export function lotteryJoin(params: {
  lotteryId: string
  commentContent: string
}) {
  return JRequest.post({
    url: '/applet/lottery/joinLottery',
    params
  })
}
```

### 3.3 提交领奖信息

```typescript
// POST /applet/lottery/commitLotteryInfo
// 文件: src/services/api/S/luckBag.ts

export function lotteryCommit(params: {
  lotteryId: string
  name: string
  mobile: string
  address?: string
}) {
  return JRequest.post({
    url: '/applet/lottery/commitLotteryInfo',
    params
  })
}
```

### 3.4 查询中奖名单

```typescript
// GET /applet/lottery/queryWinners
// 文件: src/services/api/S/luckBag.ts

export function lotteryQueryWinners(params: { lotteryId: string }) {
  return JRequest.get({
    url: '/applet/lottery/queryWinners',
    params,
    requestConfig: { isQueryParams: true }
  })
}
```

### 3.5 查询参与人数

```typescript
// GET /applet/lottery/queryParticipantsCount
// 文件: src/services/api/S/luckBag.ts

export function queryParticipantsCount(params: { lotteryId: string }) {
  return JRequest.get({
    url: '/applet/lottery/queryParticipantsCount',
    params,
    requestConfig: { isQueryParams: true }
  })
}
```

---

## 四、抽奖相关 API

### 4.1 触发抽奖

```typescript
// GET /applet/live/tryWinPrize
// 文件: src/services/api/S/lottery.ts

export function tryWinPrize(params: { lotteryId: string }) {
  return JRequest.get({
    url: '/applet/live/tryWinPrize',
    params,
    requestConfig: { isQueryParams: true }
  })
}
```

### 4.2 获取中奖信息

```typescript
// GET /applet/live/winPrizeInfo
// 文件: src/services/api/S/lottery.ts

export function winPrizeInfo(params: { lotteryId: string }) {
  return JRequest.get({
    url: '/applet/live/winPrizeInfo',
    params
  })
}
```

### 4.3 提交领奖信息

```typescript
// POST /applet/live/prizeGetInfo
// 文件: src/services/api/S/lottery.ts

export function commitPrizeGetInfo(params: {
  lotteryId: string
  name: string
  mobile: string
  address?: string
}) {
  return JRequest.post({
    url: '/applet/live/prizeGetInfo',
    params
  })
}
```

---

## 五、评论相关 API

### 5.1 IM 接口

```typescript
// 文件: src/services/api/S/comments.ts

// 生成用户签名
export function genUserSign(params: { userId: string }) {
  return JRequest.get({
    url: '/applet/im/genUserSign',
    params
  })
}

// 获取历史评论
export function getHistoryComment(params: {
  groupId: string
  page: number
  pageSize: number
}) {
  return JRequest.get({
    url: '/applet/im/getHistoryComment',
    params
  })
}

// 获取在线人数
export function getOnlineMemberNum(params: { groupId: string }) {
  return JRequest.get({
    url: '/applet/im/getOnlineMemberNum',
    params
  })
}

// 获取 SDK AppID
export function getAppInfo() {
  return JRequest.get({
    url: '/applet/im/getAppInfo'
  })
}

// IM 发送评论
export function imSendComment(params: SendCommentParams) {
  return JRequest.post({
    url: '/applet/im/imSendComment',
    params
  })
}
```

### 5.2 课程评论接口

```typescript
// 文件: src/services/api/S/comments.ts

// 获取当前评论数量
export function getCurrentCommentsSize(params: { courseId: string }) {
  return JRequest.post({
    url: '/applet/comment/getCurrentCommentsSize',
    params: { data: params }
  })
}

// 获取课程评论
export function getCourseComment(params: {
  courseId: string
  page: number
  pageSize: number
}) {
  return JRequest.post({
    url: '/applet/comment/getCourseComment',
    params: { data: params }
  })
}

// 发送课程评论
export function sendCourseComment(params: SendCommentParams) {
  return JRequest.post({
    url: '/applet/comment/sendCourseComment',
    params: { data: params }
  })
}
```

---

## 六、商品相关 API

```typescript
// 文件: src/services/api/S/product.ts

// 获取商品列表
export function getGoodsList(params: {
  categoryId?: string
  keyword?: string
  page: number
  pageSize: number
}) {
  return JRequest.get({
    url: '/applet/goods/list',
    params
  })
}

// 获取商品详情
export function getGoodsDetail(params: { goodsId: string }) {
  return JRequest.get({
    url: '/applet/goods/detail',
    params
  })
}

// 创建订单
export function createOrder(params: {
  goodsId: string
  skuId: string
  quantity: number
  addressId: string
  couponId?: string
}) {
  return JRequest.post({
    url: '/applet/order/create',
    params
  })
}
```

---

## 七、API 文件索引

| 文件路径 | 功能模块 |
|---------|---------|
| `src/services/api/S/stream.ts` | 直播/课程相关 |
| `src/services/api/S/comments.ts` | 评论/IM相关 |
| `src/services/api/S/product.ts` | 商品/订单相关 |
| `src/services/api/S/luckBag.ts` | 福袋相关（新增） |
| `src/services/api/S/lottery.ts` | 抽奖相关（新增） |
| `src/services/api/S/checkIn.ts` | 签到相关（新增） |

---

## 八、请求封装说明

项目使用 `JRequest` 封装类进行 HTTP 请求：

```typescript
import { JRequest } from '@/services'

// GET 请求
JRequest.get({ url: '/api/xxx', params })

// POST 请求
JRequest.post({ url: '/api/xxx', params })

// 带配置的请求
JRequest.get({
  url: '/api/xxx',
  params,
  requestConfig: {
    enableTokenRefresh: true,  // 启用 Token 自动刷新
    isQueryParams: true,       // 参数作为 query string
    isReturnRawResponse: true  // 返回原始响应
  }
})
```

---

**相关文档**:
- [exam-live-analysis/09-api-reference](../exam-live-analysis/09-api-reference.md)
- [10-Socket消息定义](./10-Socket消息定义.md)