# 06 - 福袋系统模块分析

> **目标**: 理解福袋系统的实现方式

---

## 一、模块概述

### 1.1 功能特性

- 福袋发布通知
- 倒计时参与
- 发送指定评论参与
- 中奖通知
- 领奖信息填写
- 参与人数/中奖名单展示

### 1.2 核心组件

| 组件 | 路径 | 功能 |
|------|------|------|
| `LuckBagBtn` | `components/LuckBagBtn/index.vue` | 福袋入口按钮 |
| `LuckBagPopup` | `components/LuckBagPopup/index.vue` | 福袋弹窗 |
| `LuckBagAwardTip` | `components/LuckBagAwardTip/index.vue` | 中奖提示条 |

---

## 二、状态定义

### 2.1 福袋类型

```typescript
// 福袋类型枚举
enum LuckyBagPopupEnum {
  SUPER_LUCKY_BAG = 1,   // 超级福袋
  RECEIVE_INFO          // 领奖信息
}
```

### 2.2 福袋状态

```typescript
// useLuckBag.ts
enum LuckyBagTypesEnum {
  NOT_PARTICIPATE,      // 未参与
  PARTICIPATE_SUCCESS,  // 参与成功
  WIN_PRIZE,            // 获奖
  NOT_WIN_PRIZE,        // 未获奖
  SUBMIT_INFO           // 提交信息
}

interface LuckyBagState {
  showLuckBagBtn: boolean        // 是否显示福袋按钮
  showLuckBagPopup: boolean      // 是否显示福袋弹窗
  luckyBagType: LuckyBagPopupEnum
  luckyBagOptType: LuckyBagTypesEnum
  luckyBagInfo: LuckyBagInfo | null
  countDown: number              // 倒计时 (秒)
  participantsCount: number      // 参与人数
  winnerList: Winner[]           // 中奖名单
}
```

---

## 三、业务流程

### 3.1 完整流程图

```
┌──────────────────────────────────────────────────────────────┐
│                        主播端发布福袋                          │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│               Socket: lottery_publish_notify                  │
│                      (福袋发布通知)                            │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                    显示福袋按钮 (LuckBagBtn)                   │
│                        开始倒计时                              │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                     用户点击福袋按钮                           │
│                     打开福袋弹窗                               │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                    获取福袋详情                                │
│                    lotteryGet API                             │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                    显示福袋信息                                │
│                  - 奖品名称/图片                               │
│                  - 参与方式 (发送指定评论)                      │
│                  - 倒计时                                      │
│                  - 参与人数                                    │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                   用户发送指定评论参与                         │
│                    lotteryJoin API                            │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                   参与成功，等待开奖                           │
│                   PARTICIPATE_SUCCESS                         │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│               Socket: lottery_winning_notify                  │
│                      (中奖通知)                                │
└────────────────────────────┬─────────────────────────────────┘
                             │
                    ┌────────┴────────┐
                    │                 │
                    ▼                 ▼
            ┌──────────────┐  ┌──────────────┐
            │    中奖      │  │   未中奖     │
            │  WIN_PRIZE   │  │NOT_WIN_PRIZE │
            └──────┬───────┘  └──────────────┘
                   │
                   ▼
            ┌──────────────┐
            │ 显示中奖提示  │
            │LuckBagAwardTip│
            └──────┬───────┘
                   │
                   ▼
            ┌──────────────┐
            │ 填写领奖信息  │
            │lotteryCommit │
            └──────────────┘
```

### 3.2 参与方式

```typescript
// 福袋参与方式：发送指定评论
const handleLuckBagCommentSend = async () => {
  const { commentContent } = luckyBagInfo.value

  // 发送评论
  await imLiveInstance.sendComment(commentContent)

  // 调用参与接口
  await lotteryJoin({
    lotteryId: luckyBagInfo.value.lotteryId,
    commentContent
  })

  // 更新状态
  luckyBagOptType.value = LuckyBagTypesEnum.PARTICIPATE_SUCCESS
}
```

---

## 四、Socket 消息定义

### 4.1 消息类型

```typescript
// 福袋相关消息类型
interface LuckBagMessages {
  // 福袋发布通知
  lottery_publish_notify: {
    type: 'lottery_publish_notify'
    data: {
      lotteryId: string       // 福袋ID
      prizeName: string       // 奖品名称
      prizeImage: string      // 奖品图片
      duration: number        // 持续时间 (秒)
      commentContent: string  // 参与评论内容
    }
  }

  // 中奖通知
  lottery_winning_notify: {
    type: 'lottery_winning_notify'
    data: {
      lotteryId: string
      isWin: boolean          // 是否中奖
      winnerList?: Winner[]   // 中奖名单
    }
  }

  // 福袋取消
  lottery_cancel_notify: {
    type: 'lottery_cancel_notify'
    data: {
      lotteryId: string
    }
  }
}
```

### 4.2 消息监听

```typescript
// useLuckBag.ts
const initLuckBagListener = () => {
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
const handleLuckBagPublish = async (data: LuckBagPublishData) => {
  // 获取福袋详情
  const res = await lotteryGet({ lotteryId: data.lotteryId })

  luckyBagInfo.value = res.data
  showLuckBagBtn.value = true
  countDown.value = data.duration

  // 开始倒计时
  startCountDown()
}

// 处理中奖通知
const handleLuckBagWinning = (data: LuckBagWinningData) => {
  if (data.isWin) {
    luckyBagOptType.value = LuckyBagTypesEnum.WIN_PRIZE
    showLuckBagAwardTip()
  } else {
    luckyBagOptType.value = LuckyBagTypesEnum.NOT_WIN_PRIZE
  }
}
```

---

## 五、倒计时实现

### 5.1 倒计时逻辑

```typescript
// useLuckBag.ts
let countDownTimer: number | null = null

const startCountDown = () => {
  countDownTimer = setInterval(() => {
    countDown.value--

    if (countDown.value <= 0) {
      stopCountDown()
    }
  }, 1000) as unknown as number
}

const stopCountDown = () => {
  if (countDownTimer) {
    clearInterval(countDownTimer)
    countDownTimer = null
  }
}
```

### 5.2 倒计时显示

```vue
<template>
  <view class="luck-bag-btn" @tap="handleClick">
    <image class="icon" src="/static/luckbag.png" />
    <text class="count-down" v-if="countDown > 0">
      {{ formatCountDown(countDown) }}
    </text>
  </view>
</template>

<script setup lang="ts">
const formatCountDown = (seconds: number) => {
  const min = Math.floor(seconds / 60)
  const sec = seconds % 60
  return `${min}:${sec.toString().padStart(2, '0')}`
}
</script>
```

---

## 六、API 接口

| API | 函数 | 用途 |
|-----|------|------|
| `/applet/lottery/getLottery` | `lotteryGet` | 获取福袋信息 |
| `/applet/lottery/joinLottery` | `lotteryJoin` | 参与福袋 |
| `/applet/lottery/commitLotteryInfo` | `lotteryCommit` | 提交领奖信息 |
| `/applet/lottery/queryWinners` | `lotteryQueryWinners` | 查询中奖名单 |
| `/applet/lottery/queryParticipantsCount` | `queryParticipantsCount` | 查询参与人数 |

---

## 七、小程序实现

### 7.1 Pinia Store

```typescript
// stores/luckbag.ts
import { defineStore } from 'pinia'

export const useLuckBagStore = defineStore('luckbag', {
  state: () => ({
    showBtn: false,
    showPopup: false,
    status: 'NOT_PARTICIPATE' as LuckBagStatus,
    info: null as LuckBagInfo | null,
    countDown: 0,
    participantsCount: 0,
    winnerList: [] as Winner[]
  }),

  getters: {
    formatCountDown: (state) => {
      const min = Math.floor(state.countDown / 60)
      const sec = state.countDown % 60
      return `${min}:${sec.toString().padStart(2, '0')}`
    }
  },

  actions: {
    async fetchLuckBagInfo(lotteryId: string) {
      const res = await lotteryGet({ lotteryId })
      this.info = res.data
    },

    async joinLuckBag() {
      if (!this.info) return

      await lotteryJoin({
        lotteryId: this.info.lotteryId,
        commentContent: this.info.commentContent
      })
      this.status = 'PARTICIPATE_SUCCESS'
    },

    async submitPrizeInfo(data: PrizeInfoData) {
      await lotteryCommit(data)
      this.status = 'SUBMIT_INFO'
    },

    reset() {
      this.showBtn = false
      this.showPopup = false
      this.status = 'NOT_PARTICIPATE'
      this.info = null
      this.countDown = 0
    }
  }
})
```

### 7.2 福袋按钮组件

```vue
<!-- components/LuckBagBtn/index.vue -->
<template>
  <view
    v-if="luckBagStore.showBtn"
    class="luck-bag-btn"
    @tap="handleClick"
  >
    <image class="icon" src="/static/icons/luckbag.png" mode="aspectFit" />
    <text class="count-down">{{ luckBagStore.formatCountDown }}</text>
  </view>
</template>

<script setup lang="ts">
import { useLuckBagStore } from '@/stores/luckbag'

const luckBagStore = useLuckBagStore()

const handleClick = () => {
  luckBagStore.showPopup = true
}
</script>

<style lang="scss">
.luck-bag-btn {
  position: fixed;
  right: 30rpx;
  bottom: 300rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20rpx;
  background: linear-gradient(135deg, #ff6b6b 0%, #ffa500 100%);
  border-radius: 50%;
  box-shadow: 0 4rpx 20rpx rgba(255, 107, 107, 0.4);

  .icon {
    width: 60rpx;
    height: 60rpx;
  }

  .count-down {
    margin-top: 10rpx;
    font-size: 20rpx;
    color: #fff;
  }
}
</style>
```

### 7.3 福袋弹窗组件

```vue
<!-- components/LuckBagPopup/index.vue -->
<template>
  <view v-if="visible" class="luck-bag-popup">
    <view class="mask" @tap="handleClose" />
    <view class="container">
      <!-- 奖品信息 -->
      <view class="prize-info">
        <image class="prize-image" :src="info.prizeImage" />
        <text class="prize-name">{{ info.prizeName }}</text>
      </view>

      <!-- 参与方式 -->
      <view class="participate-section">
        <text class="tip">发送评论参与抽奖</text>
        <view class="comment-template">
          <text>{{ info.commentContent }}</text>
        </view>
      </view>

      <!-- 状态展示 -->
      <view class="status-section">
        <text v-if="status === 'NOT_PARTICIPATE'" class="status-text">
          倒计时: {{ formatCountDown }}
        </text>
        <text v-else-if="status === 'PARTICIPATE_SUCCESS'" class="status-text">
          已参与，等待开奖...
        </text>
        <text v-else-if="status === 'WIN_PRIZE'" class="status-text win">
          恭喜中奖！
        </text>
        <text v-else-if="status === 'NOT_WIN_PRIZE'" class="status-text">
          很遗憾，未中奖
        </text>
      </view>

      <!-- 操作按钮 -->
      <view class="action-section">
        <button
          v-if="status === 'NOT_PARTICIPATE'"
          class="join-btn"
          @tap="handleJoin"
        >
          发送评论参与
        </button>
        <button
          v-else-if="status === 'WIN_PRIZE'"
          class="receive-btn"
          @tap="handleReceive"
        >
          填写领奖信息
        </button>
      </view>

      <!-- 参与人数 -->
      <view class="participants">
        <text>已有 {{ participantsCount }} 人参与</text>
      </view>
    </view>
  </view>
</template>
```

---

## 八、关键文件

| 文件 | 功能 |
|------|------|
| `src/views/Exam/views/StreamRoomStyleView/components/LuckBagBtn/index.vue` | 福袋按钮 |
| `src/views/Exam/views/StreamRoomStyleView/components/LuckBagPopup/index.vue` | 福袋弹窗 |
| `src/views/Exam/views/StreamRoomStyleView/components/LuckBagAwardTip/index.vue` | 中奖提示 |
| `src/views/Exam/hooks/useLuckBag.ts` | 福袋 Hook |
| `src/services/api/stream.ts` | 福袋 API |
