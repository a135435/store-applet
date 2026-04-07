# 10 - 实时通信

> **目标**: 理解 IM 消息和 Socket 事件的实现方式

---

## 一、通信架构

### 1.1 双通道设计

```
┌─────────────────────────────────────────────────────────────────┐
│                        客户端                                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────┐     ┌─────────────────────┐          │
│  │    腾讯 IM SDK       │     │    WebSocket        │          │
│  │   (tim-js-sdk)      │     │  (socket.io)        │          │
│  │                     │     │                     │          │
│  │  - 评论消息          │     │  - 抽奖消息          │          │
│  │  - 系统通知          │     │  - 福袋消息          │          │
│  │  - 连麦邀请          │     │  - 商品上下架        │          │
│  │  - 禁言/踢人         │     │  - 其他事件          │          │
│  └─────────────────────┘     └─────────────────────┘          │
│           │                           │                        │
│           ▼                           ▼                        │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                   eventsPoolListRef                      │   │
│  │                    (中央事件池)                           │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│                              ▼                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    各功能模块监听                        │   │
│  │  - useLuckBag (福袋)                                    │   │
│  │  - useLotteryWheel (抽奖)                               │   │
│  │  - useStoreAutoDownUp (商品)                            │   │
│  │  - useComment (评论)                                    │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## 二、腾讯 IM 消息类型

### 2.1 消息类型枚举

```typescript
// src/services/api/comments.ts
export const enum CommentTypeEnum {
  comment = 1,              // 普通评论
  delete = 2,               // 删除评论
  block = 3,                // 禁言用户
  deleteAndBlock = 4,       // 删除并禁言
  muteAll = 5,              // 全员禁言
  relieveMute = 6,          // 解除禁言
  kickOff = 7,              // 踢出直播间
  initStorage = 8,          // 初始化存储
  inviteLink = 9,           // 邀请连麦
  rejectLink = 10,          // 拒绝连麦
  relieveMuteAll = 11,      // 解除全员禁言
  goods_up_tip = 12,        // 商品上架提示
  goods_down_tip = 13,      // 商品下架提示
  verify_userid_notify = 14, // 验证用户通知
  imLoginNotify = 15,       // IM 登录通知
  popup = 16,               // 弹窗通知
  liveRecordGenerate = 17,  // 直播录制生成
  liveCoupon = 18           // 直播优惠券
}
```

### 2.2 消息数据结构

```typescript
// 普通评论消息
interface CommentMessage {
  type: CommentTypeEnum.comment
  data: {
    userId: string
    userName: string
    userAvatar: string
    content: string
    commentId: string
    timestamp: number
  }
}

// 禁言消息
interface BlockMessage {
  type: CommentTypeEnum.block
  data: {
    userId: string
    reason?: string
  }
}

// 踢出消息
interface KickOffMessage {
  type: CommentTypeEnum.kickOff
  data: {
    userId: string
    reason?: string
  }
}

// 商品上架提示
interface GoodsUpTipMessage {
  type: CommentTypeEnum.goods_up_tip
  data: {
    goodsId: string
    goodsName: string
    goodsImage: string
    price: number
  }
}
```

---

## 三、福袋/抽奖消息类型

### 3.1 福袋消息

```typescript
// 福袋发布通知
interface LotteryPublishNotify {
  type: 'lottery_publish_notify'
  data: {
    lotteryId: string
    prizeName: string
    prizeImage: string
    duration: number       // 持续时间 (秒)
    commentContent: string // 参与评论内容
  }
}

// 福袋中奖通知
interface LotteryWinningNotify {
  type: 'lottery_winning_notify'
  data: {
    lotteryId: string
    isWin: boolean
    winnerList?: Winner[]
  }
}

// 福袋取消通知
interface LotteryCancelNotify {
  type: 'lottery_cancel_notify'
  data: {
    lotteryId: string
  }
}
```

### 3.2 抽奖消息

```typescript
// 开始抽奖
interface WinPrizeStart {
  type: 'winPrizeStart'
  data: {
    lotteryId: string
    prizeName: string
    prizeImage: string
    duration: number
  }
}

// 抽奖结束
interface WinPrizeFinish {
  type: 'winPrizeFinish'
  data: {
    lotteryId: string
    winnerList: string[]
  }
}

// 其他用户中奖 (用于展示)
interface WinPrizeOther {
  type: 'winPrizeOther'
  data: {
    userName: string
    prizeName: string
  }
}
```

---

## 四、事件池机制

### 4.1 事件池定义

```typescript
// useComment.ts
const eventsPoolListRef = ref<any[]>([])

// 添加事件到池
const addEventToPool = (event: any) => {
  eventsPoolListRef.value.push(event)
}

// 清空事件池
const clearEventPool = () => {
  eventsPoolListRef.value = []
}
```

### 4.2 事件分发

```typescript
// IM 消息处理
const handleIMMessage = (event: TIM.Message) => {
  const data = JSON.parse(event.payload.data)

  // 根据类型分发到不同模块
  switch (data.type) {
    case CommentTypeEnum.comment:
      // 评论消息 -> 评论组件处理
      addComment(data)
      break

    case CommentTypeEnum.block:
    case CommentTypeEnum.kickOff:
      // 禁言/踢人 -> 评论组件 + 状态更新
      handleUserOperation(data)
      break

    case CommentTypeEnum.goods_up_tip:
    case CommentTypeEnum.goods_down_tip:
      // 商品上下架 -> 事件池
      addEventToPool(data)
      break

    case 'lottery_publish_notify':
    case 'lottery_winning_notify':
    case 'winPrizeStart':
    case 'winPrizeFinish':
      // 福袋/抽奖 -> 事件池
      addEventToPool(data)
      break

    default:
      // 其他事件 -> 事件池
      addEventToPool(data)
  }
}
```

### 4.3 事件监听模式

```typescript
// 各模块通过 watch 监听事件池
// useLuckBag.ts
watch(eventsPoolListRef, (newEvents, oldEvents) => {
  // 只处理新增的事件
  const addedEvents = newEvents.slice(oldEvents.length)

  for (const event of addedEvents) {
    if (event.type === 'lottery_publish_notify') {
      handleLuckBagPublish(event.data)
    }
    if (event.type === 'lottery_winning_notify') {
      handleLuckBagWinning(event.data)
    }
  }
})
```

---

## 五、小程序适配方案

### 5.1 SDK 替换

| H5 | 小程序 |
|-----|--------|
| `tim-js-sdk` | `tim-wx-sdk` |
| `socket.io-client` | `uni.connectSocket` |

### 5.2 IM 服务封装

```typescript
// services/im/tim-service.ts
import TIM from 'tim-wx-sdk'
import TIMUploadPlugin from 'tim-upload-plugin'

class TIMService {
  private instance: any = null
  private isReady = false

  async init(config: { appId: string; userId: string; userSign: string }) {
    // 创建实例
    this.instance = TIM.create({ SDKAppID: config.appId })

    // 注册上传插件 (小程序必需)
    this.instance.registerPlugin({
      'tim-upload-plugin': TIMUploadPlugin
    })

    // 设置日志级别
    this.instance.setLogLevel(1)

    // 绑定事件
    this.bindEvents()

    // 登录
    await this.instance.login({
      userID: config.userId,
      userSig: config.userSign
    })
  }

  private bindEvents() {
    this.instance.on(TIM.EVENT.SDK_READY, () => {
      this.isReady = true
    })

    this.instance.on(TIM.EVENT.MESSAGE_RECEIVED, (event: any) => {
      // 分发消息
      this.handleMessage(event.data)
    })

    this.instance.on(TIM.EVENT.KICKED_OUT, () => {
      // 被踢出处理
      this.handleKickedOut()
    })
  }

  async joinGroup(groupId: string) {
    await this.instance.joinGroup({ groupID: groupId })
  }

  async sendMessage(groupId: string, content: string) {
    const message = this.instance.createTextMessage({
      to: groupId,
      conversationType: TIM.TYPES.CONV_GROUP,
      payload: { text: content }
    })
    await this.instance.sendMessage(message)
  }

  async logout() {
    await this.instance.logout()
    this.instance = null
    this.isReady = false
  }
}

export const timService = new TIMService()
```

### 5.3 WebSocket 服务封装

```typescript
// services/websocket/socket-service.ts
class SocketService {
  private socketTask: UniApp.SocketTask | null = null
  private messageHandlers: Map<string, Function[]> = new Map()

  connect(url: string) {
    this.socketTask = uni.connectSocket({
      url,
      success: () => console.log('WebSocket 连接成功'),
      fail: (err) => console.error('WebSocket 连接失败', err)
    })

    this.socketTask.onMessage((res) => {
      const data = JSON.parse(res.data as string)
      this.handleMessage(data)
    })

    this.socketTask.onClose(() => {
      console.log('WebSocket 连接关闭')
    })

    this.socketTask.onError((err) => {
      console.error('WebSocket 错误', err)
    })
  }

  on(event: string, handler: Function) {
    if (!this.messageHandlers.has(event)) {
      this.messageHandlers.set(event, [])
    }
    this.messageHandlers.get(event)!.push(handler)
  }

  off(event: string, handler: Function) {
    const handlers = this.messageHandlers.get(event)
    if (handlers) {
      const index = handlers.indexOf(handler)
      if (index > -1) {
        handlers.splice(index, 1)
      }
    }
  }

  private handleMessage(data: any) {
    const handlers = this.messageHandlers.get(data.type)
    if (handlers) {
      handlers.forEach(handler => handler(data))
    }
  }

  send(data: any) {
    if (this.socketTask) {
      this.socketTask.send({
        data: JSON.stringify(data)
      })
    }
  }

  close() {
    if (this.socketTask) {
      this.socketTask.close()
      this.socketTask = null
    }
  }
}

export const socketService = new SocketService()
```

### 5.4 事件总线实现

```typescript
// utils/event-bus.ts
import { ref } from 'vue'

class EventBus {
  private events = ref<any[]>([])

  emit(event: any) {
    this.events.value = [...this.events.value, event]
  }

  getEvents() {
    return this.events
  }

  clear() {
    this.events.value = []
  }
}

export const eventBus = new EventBus()

// 使用方式
// composables/useLottery.ts
import { watch } from 'vue'
import { eventBus } from '@/utils/event-bus'

export function useLottery() {
  watch(eventBus.getEvents(), (events) => {
    const latestEvent = events[events.length - 1]
    if (latestEvent?.type === 'winPrizeStart') {
      handleWinPrizeStart(latestEvent.data)
    }
  })
}
```

---

## 六、关键文件

| 文件 | 功能 |
|------|------|
| `src/views/Exam/components/CourseCommentWrapper/hooks/useIMComment.ts` | IM 实例 |
| `src/views/Exam/components/CourseCommentWrapper/hooks/useComment.ts` | 评论管理 |
| `src/services/api/comments.ts` | 评论 API |
| `src/services/api/imComments.ts` | IM API |
