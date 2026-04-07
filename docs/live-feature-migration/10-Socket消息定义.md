# Socket 消息定义

> **创建日期**: 2026-04-01
> **目标**: 统一管理直播功能相关 Socket 消息格式

---

## 一、消息架构

### 1.1 双通道设计

```
┌─────────────────────────────────────────────────────────────────┐
│                        客户端                                   │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────┐     ┌─────────────────────┐          │
│  │    腾讯 IM SDK       │     │    WebSocket        │          │
│  │   (tim-wx-sdk)      │     │  (uni.connectSocket)│          │
│  │                     │     │                     │          │
│  │  - 评论消息          │     │  - 抽奖消息          │          │
│  │  - 系统通知          │     │  - 福袋消息          │          │
│  │  - 禁言/踢人         │     │  - 商品上下架        │          │
│  └─────────────────────┘     └─────────────────────┘          │
│           │                           │                        │
│           ▼                           ▼                        │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                   eventsPoolListRef                      │   │
│  │                    (中央事件池)                           │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### 1.2 消息处理流程

```
IM/WebSocket 收到消息
        ↓
解析消息类型 (type)
        ↓
┌───────┴───────┐
│               │
▼               ▼
普通评论      事件消息
(直接显示)    (加入事件池)
                ↓
        各模块监听事件池
                ↓
        根据类型处理消息
```

---

## 二、评论消息类型

### 2.1 消息类型枚举

```typescript
// src/enum/CommentTypeEnum.ts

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
  liveCoupon = 18,          // 直播优惠券
}
```

### 2.2 评论消息结构

```typescript
// 普通评论消息
interface CommentMessage {
  type: CommentTypeEnum.comment  // 1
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
  type: CommentTypeEnum.block  // 3
  data: {
    userId: string
    reason?: string
  }
}

// 踢出消息
interface KickOffMessage {
  type: CommentTypeEnum.kickOff  // 7
  data: {
    userId: string
    reason?: string
  }
}

// 全员禁言消息
interface MuteAllMessage {
  type: CommentTypeEnum.muteAll  // 5
  data: {
    enabled: boolean
  }
}
```

---

## 三、商品消息类型

### 3.1 商品上架提示

```typescript
interface GoodsUpTipMessage {
  type: CommentTypeEnum.goods_up_tip  // 12
  data: {
    goodsId: string         // 商品ID
    goodsName: string       // 商品名称
    goodsImage: string      // 商品图片
    price: number           // 商品价格
    shelfTipWord?: string   // 上架提示语
  }
}
```

### 3.2 商品下架提示

```typescript
interface GoodsDownTipMessage {
  type: CommentTypeEnum.goods_down_tip  // 13
  data: {
    goodsId: string         // 商品ID
    goodsName: string       // 商品名称
  }
}
```

---

## 四、福袋消息类型

### 4.1 福袋发布通知

```typescript
interface LuckBagPublishMessage {
  type: 'lottery_publish_notify'
  data: {
    lotteryId: string       // 福袋ID
    prizeName: string       // 奖品名称
    prizeImage: string      // 奖品图片
    duration: number        // 持续时间（秒）
    commentContent: string  // 参与评论内容
    prizeCount: number      // 奖品数量
  }
}
```

### 4.2 中奖通知

```typescript
interface LuckBagWinningMessage {
  type: 'lottery_winning_notify'
  data: {
    lotteryId: string
    isWin: boolean          // 是否中奖
    winnerList?: Winner[]   // 中奖名单
  }
}

interface Winner {
  userId: string
  userName: string
  userAvatar: string
  prizeName: string
}
```

### 4.3 福袋取消

```typescript
interface LuckBagCancelMessage {
  type: 'lottery_cancel_notify'
  data: {
    lotteryId: string
  }
}
```

### 4.4 参与人数更新

```typescript
interface LuckBagParticipantUpdateMessage {
  type: 'lottery_participant_update'
  data: {
    lotteryId: string
    count: number           // 当前参与人数
  }
}
```

---

## 五、抽奖消息类型

### 5.1 开始抽奖

```typescript
interface WinPrizeStartMessage {
  type: 'winPrizeStart'
  data: {
    lotteryId: string       // 抽奖ID
    prizeName: string       // 奖品名称
    prizeImage: string      // 奖品图片
    duration: number        // 持续时间（秒）
    prizes: Prize[]         // 奖品列表（转盘展示）
  }
}

interface Prize {
  id: string
  name: string
  image: string
  color?: string
}
```

### 5.2 抽奖结束

```typescript
interface WinPrizeFinishMessage {
  type: 'winPrizeFinish'
  data: {
    lotteryId: string
    winnerList: string[]    // 中奖用户ID列表
  }
}
```

### 5.3 其他用户中奖

```typescript
interface WinPrizeOtherMessage {
  type: 'winPrizeOther'
  data: {
    userName: string
    prizeName: string
  }
}
```

---

## 六、签到消息类型

### 6.1 签到开始

```typescript
interface CheckInStartMessage {
  type: 'check_in_start'
  data: {
    checkInId: string       // 签到ID
    duration: number        // 持续时间（秒）
    rewardPoints: number    // 奖励积分
    probability: number     // 成功概率 (0-100)
  }
}
```

### 6.2 签到结束

```typescript
interface CheckInEndMessage {
  type: 'check_in_end'
  data: {
    checkInId: string
    totalParticipants: number
    successCount: number
  }
}
```

---

## 七、事件池实现

### 7.1 事件池定义

```typescript
// hooks/useComment.ts

const eventsPoolListRef = ref<any[]>([])

// 添加事件到池
const addEventToPool = (event: any) => {
  eventsPoolListRef.value.push({
    ...event,
    isUsed: false  // 标记是否已处理
  })
}

// 清空事件池
const clearEventPool = () => {
  eventsPoolListRef.value = []
}
```

### 7.2 消息分发

```typescript
// IM 消息处理
const handleIMMessage = (event: TIM.Message) => {
  const data = JSON.parse(event.payload.data)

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

### 7.3 事件监听示例

```typescript
// useLuckBag.ts
watch(eventsPoolListRef, (events) => {
  for (const event of events) {
    if (event.isUsed) continue

    switch (event.type) {
      case 'lottery_publish_notify':
        handleLuckBagPublish(event.data)
        event.isUsed = true
        break
      case 'lottery_winning_notify':
        handleLuckBagWinning(event.data)
        event.isUsed = true
        break
    }
  }
}, { deep: true })
```

---

## 八、消息类型汇总表

| 类型值 | 类型名称 | 来源 | 处理模块 |
|-------|---------|------|---------|
| 1 | comment | IM | 评论组件 |
| 2 | delete | IM | 评论组件 |
| 3 | block | IM | 评论组件 |
| 5 | muteAll | IM | 评论组件 |
| 7 | kickOff | IM | 评论组件 |
| 12 | goods_up_tip | IM | 商品组件 |
| 13 | goods_down_tip | IM | 商品组件 |
| - | lottery_publish_notify | IM | 福袋组件 |
| - | lottery_winning_notify | IM | 福袋组件 |
| - | lottery_participant_update | IM | 福袋组件 |
| - | winPrizeStart | IM | 抽奖组件 |
| - | winPrizeFinish | IM | 抽奖组件 |
| - | check_in_start | IM | 签到组件 |

---

## 九、小程序适配要点

### 9.1 SDK 替换

| H5 | 小程序 |
|-----|--------|
| `tim-js-sdk` | `tim-wx-sdk` |
| `socket.io-client` | `uni.connectSocket` |

### 9.2 IM 服务封装

```typescript
// services/im/tim-service.ts
import TIM from 'tim-wx-sdk'
import TIMUploadPlugin from 'tim-upload-plugin'

class TIMService {
  private instance: any = null

  async init(config: { appId: string; userId: string; userSign: string }) {
    // 创建实例
    this.instance = TIM.create({ SDKAppID: config.appId })

    // 注册上传插件（小程序必需）
    this.instance.registerPlugin({
      'tim-upload-plugin': TIMUploadPlugin
    })

    // 登录
    await this.instance.login({
      userID: config.userId,
      userSig: config.userSign
    })
  }
}

export const timService = new TIMService()
```

---

**相关文档**:
- [exam-live-analysis/10-realtime-communication](../exam-live-analysis/10-realtime-communication.md)
- [09-API接口汇总](./09-API接口汇总.md)