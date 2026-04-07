# 05 - 抽奖系统模块分析

> **目标**: 理解抽奖系统的实现方式

---

## 一、模块概述

### 1.1 功能特性

- 转盘抽奖动画
- Socket 实时消息触发
- 中奖结果展示
- 领奖信息填写
- 中奖用户列表

### 1.2 核心组件

| 组件 | 路径 | 功能 |
|------|------|------|
| `LotteryBtn` | `Lottery/LotteryBtn/index.vue` | 抽奖入口按钮 |
| `LotteryWheelPopup` | `Lottery/LotteryWheelPopup/index.vue` | 抽奖转盘弹窗 |
| `JLotteryResult` | `Lottery/JLotteryResult/index.vue` | 抽奖结果弹窗 |
| `JLotteryAcceptPrize` | `Lottery/JLotteryAcceptPrize/index.vue` | 领奖信息弹窗 |
| `JLotteryUserList` | `Lottery/JLotteryUserList/index.vue` | 中奖用户列表 |

---

## 二、状态机设计

### 2.1 抽奖流程状态

```typescript
// useLotteryWheel.ts
enum CurrentLotteryTypesEnum {
  NOT_PARTICIPATE,      // 未参与抽奖
  PARTICIPATE_SUCCESS,  // 参与成功，开始抽奖中
  WIN_PRIZE,            // 获奖状态
  NOT_WIN_PRIZE,        // 未获奖
  SUBMIT_INFO,          // 提交信息
  FINISH_PARTICIPATE    // 整个抽奖流程结束
}
```

### 2.2 轮盘运行状态

```typescript
enum LuckyLotteryWheelTypeEnum {
  NOT_START,      // 未开始
  RUNNING,        // 运行中
  NEED_TO_FINISH, // 接收到结束动作，开始降速
  FINISH          // 已结束
}
```

### 2.3 状态流转图

```
┌─────────────────┐
│ NOT_PARTICIPATE │ ◀────────────────────────┐
│   (未参与)      │                           │
└────────┬────────┘                           │
         │ winPrizeStart                      │
         ▼                                    │
┌─────────────────┐                           │
│PARTICIPATE_SUCC │                           │
│  (参与成功)     │                           │
└────────┬────────┘                           │
         │ 轮盘旋转                           │
         ▼                                    │
┌─────────────────┐                           │
│    RUNNING      │                           │
│   (轮盘运行)    │                           │
└────────┬────────┘                           │
         │ winPrizeFinish / 超时              │
         ▼                                    │
    ┌────┴────┐                               │
    │         │                               │
    ▼         ▼                               │
┌───────┐ ┌───────┐                           │
│WIN    │ │NOT_WIN│                           │
│PRIZE  │ │PRIZE  │                           │
│(中奖) │ │(未中) │                           │
└───┬───┘ └───┬───┘                           │
    │         │                               │
    ▼         │                               │
┌───────┐     │                               │
│SUBMIT │     │                               │
│INFO   │     │                               │
│(领奖) │     │                               │
└───┬───┘     │                               │
    │         │                               │
    ▼         ▼                               │
┌─────────────────┐                           │
│FINISH_PARTICIPATE│ ─────────────────────────┘
│   (流程结束)    │       下次抽奖
└─────────────────┘
```

---

## 三、业务流程

### 3.1 完整流程图

```
┌──────────────────────────────────────────────────────────────┐
│                        主播端发起抽奖                          │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                    Socket: winPrizeStart                      │
│                     (所有用户收到开始抽奖消息)                  │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                    显示抽奖按钮 (LotteryBtn)                   │
│                         开始 60 秒倒计时                       │
└────────────────────────────┬─────────────────────────────────┘
                             │
                    ┌────────┴────────┐
                    │                 │
                    ▼                 ▼
            ┌──────────────┐  ┌──────────────┐
            │ 用户点击抽奖  │  │  60秒超时    │
            └──────┬───────┘  └──────┬───────┘
                   │                 │
                   ▼                 │
            ┌──────────────┐         │
            │ 打开转盘弹窗  │         │
            │ 轮盘自动旋转  │         │
            └──────┬───────┘         │
                   │                 │
                   └────────┬────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────────┐
│                   Socket: winPrizeFinish                      │
│                     (抽奖结束消息)                             │
└────────────────────────────┬─────────────────────────────────┘
                             │
                             ▼
┌──────────────────────────────────────────────────────────────┐
│                  调用 API: winPrizeInfo                       │
│                    获取当前用户中奖信息                        │
└────────────────────────────┬─────────────────────────────────┘
                             │
                    ┌────────┴────────┐
                    │                 │
                    ▼                 ▼
            ┌──────────────┐  ┌──────────────┐
            │    中奖      │  │   未中奖     │
            │  WIN_PRIZE   │  │ NOT_WIN_PRIZE│
            └──────┬───────┘  └──────┬───────┘
                   │                 │
                   ▼                 │
            ┌──────────────┐         │
            │ 显示中奖结果  │         │
            └──────┬───────┘         │
                   │                 │
                   ▼                 │
            ┌──────────────┐         │
            │ 填写领奖信息  │         │
            │commitPrizeGet│         │
            └──────┬───────┘         │
                   │                 │
                   └────────┬────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────────┐
│                      流程结束                                 │
│                  隐藏抽奖按钮                                 │
└──────────────────────────────────────────────────────────────┘
```

---

## 四、Socket 消息定义

### 4.1 消息类型

```typescript
// 抽奖相关消息类型
interface LotteryMessages {
  // 开始抽奖
  winPrizeStart: {
    type: 'winPrizeStart'
    data: {
      lotteryId: string      // 抽奖ID
      prizeName: string      // 奖品名称
      prizeImage: string     // 奖品图片
      duration: number       // 持续时间 (秒)
    }
  }

  // 抽奖结束
  winPrizeFinish: {
    type: 'winPrizeFinish'
    data: {
      lotteryId: string
      winnerList: string[]   // 中奖用户ID列表
    }
  }

  // 其他用户中奖 (用于展示)
  winPrizeOther: {
    type: 'winPrizeOther'
    data: {
      userName: string
      prizeName: string
    }
  }
}
```

### 4.2 消息监听

```typescript
// useLotteryWheel.ts
const initLotteryListener = () => {
  // 监听事件池
  watch(eventsPoolListRef, (events) => {
    for (const event of events) {
      switch (event.type) {
        case 'winPrizeStart':
          handleWinPrizeStart(event.data)
          break

        case 'winPrizeFinish':
          handleWinPrizeFinish(event.data)
          break

        case 'winPrizeOther':
          handleWinPrizeOther(event.data)
          break
      }
    }
  })
}

// 处理开始抽奖
const handleWinPrizeStart = (data: WinPrizeStartData) => {
  // 1. 保存抽奖信息
  lotteryInfoRef.value = data

  // 2. 显示抽奖按钮
  showLotteryBtn.value = true

  // 3. 开始倒计时
  startCountDown(data.duration)

  // 4. 缓存到本地 (支持重进恢复)
  livePrizeInfoCache.set(data.lotteryId, data)
}

// 处理抽奖结束
const handleWinPrizeFinish = async (data: WinPrizeFinishData) => {
  // 1. 停止倒计时
  stopCountDown()

  // 2. 轮盘降速
  wheelStatus.value = LuckyLotteryWheelTypeEnum.NEED_TO_FINISH

  // 3. 获取中奖信息
  const result = await winPrizeInfo({ lotteryId: data.lotteryId })

  // 4. 更新状态
  if (result.isWin) {
    currentLotteryType.value = CurrentLotteryTypesEnum.WIN_PRIZE
    prizeInfo.value = result.prizeInfo
  } else {
    currentLotteryType.value = CurrentLotteryTypesEnum.NOT_WIN_PRIZE
  }

  // 5. 轮盘停止
  wheelStatus.value = LuckyLotteryWheelTypeEnum.FINISH
}
```

---

## 五、轮盘动画

### 5.1 动画状态控制

```typescript
// 轮盘状态
const wheelStatus = ref<LuckyLotteryWheelTypeEnum>(LuckyLotteryWheelTypeEnum.NOT_START)

// 轮盘旋转角度
const wheelRotation = ref(0)

// 动画定时器
let animationTimer: number | null = null

// 开始旋转
const startWheel = () => {
  wheelStatus.value = LuckyLotteryWheelTypeEnum.RUNNING

  // 随机初始速度
  let speed = 10 + Math.random() * 5

  animationTimer = setInterval(() => {
    wheelRotation.value += speed

    // 降速逻辑
    if (wheelStatus.value === LuckyLotteryWheelTypeEnum.NEED_TO_FINISH) {
      speed = Math.max(1, speed * 0.95)
    }

    // 停止条件
    if (speed <= 1 && wheelStatus.value === LuckyLotteryWheelTypeEnum.NEED_TO_FINISH) {
      stopWheel()
    }
  }, 16) as unknown as number
}

// 停止旋转
const stopWheel = () => {
  if (animationTimer) {
    clearInterval(animationTimer)
    animationTimer = null
  }
  wheelStatus.value = LuckyLotteryWheelTypeEnum.FINISH

  // 显示结果
  showLotteryResult()
}
```

### 5.2 Canvas 绘制 (小程序)

```typescript
// 小程序 Canvas 绘制转盘
const drawWheel = (ctx: UniApp.CanvasContext, prizes: Prize[]) => {
  const centerX = 150
  const centerY = 150
  const radius = 140
  const anglePerPrize = (2 * Math.PI) / prizes.length

  prizes.forEach((prize, index) => {
    const startAngle = index * anglePerPrize
    const endAngle = startAngle + anglePerPrize

    // 绘制扇形
    ctx.beginPath()
    ctx.moveTo(centerX, centerY)
    ctx.arc(centerX, centerY, radius, startAngle, endAngle)
    ctx.closePath()
    ctx.setFillStyle(prize.color)
    ctx.fill()

    // 绘制文字
    ctx.save()
    ctx.translate(centerX, centerY)
    ctx.rotate(startAngle + anglePerPrize / 2)
    ctx.setFillStyle('#fff')
    ctx.setFontSize(12)
    ctx.fillText(prize.name, radius / 2, 5)
    ctx.restore()
  })

  ctx.draw()
}
```

---

## 六、API 接口

| API | 函数 | 用途 |
|-----|------|------|
| `/applet/live/tryWinPrize` | `tryWinPrize` | 触发抽奖 |
| `/applet/live/winPrizeInfo` | `winPrizeInfo` | 获取中奖信息 |
| `/applet/live/prizeGetInfo` | `commitPrizeGetInfo` | 提交领奖信息 |
| `/applet/live/livePrizeRecordPage` | `livePrizeRecordPage` | 中奖记录列表 |

---

## 七、小程序实现要点

### 7.1 组件结构

```
components/Lottery/
├── LotteryBtn.vue          # 抽奖按钮
├── LotteryWheel.vue        # 转盘组件
├── LotteryResult.vue       # 结果弹窗
└── LotteryAcceptPrize.vue  # 领奖弹窗
```

### 7.2 状态管理 (Pinia)

```typescript
// stores/lottery.ts
import { defineStore } from 'pinia'

export const useLotteryStore = defineStore('lottery', {
  state: () => ({
    showBtn: false,
    showPopup: false,
    status: 'NOT_PARTICIPATE' as LotteryStatus,
    lotteryInfo: null as LotteryInfo | null,
    prizeInfo: null as PrizeInfo | null,
    countDown: 0
  }),

  actions: {
    startLottery(info: LotteryInfo) {
      this.showBtn = true
      this.lotteryInfo = info
      this.countDown = info.duration
      this.status = 'PARTICIPATE_SUCCESS'
    },

    finishLottery(isWin: boolean, prize?: PrizeInfo) {
      this.status = isWin ? 'WIN_PRIZE' : 'NOT_WIN_PRIZE'
      if (prize) this.prizeInfo = prize
    },

    reset() {
      this.showBtn = false
      this.showPopup = false
      this.status = 'NOT_PARTICIPATE'
      this.lotteryInfo = null
      this.prizeInfo = null
    }
  }
})
```

### 7.3 关键代码

```vue
<!-- components/Lottery/LotteryWheel.vue -->
<template>
  <view class="lottery-wheel" :style="{ transform: `rotate(${rotation}deg)` }">
    <canvas
      canvas-id="wheelCanvas"
      class="wheel-canvas"
      @touchstart="onTouchStart"
    />
    <view class="wheel-pointer" />
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

const rotation = ref(0)
let ctx: UniApp.CanvasContext | null = null

onMounted(() => {
  ctx = uni.createCanvasContext('wheelCanvas')
  drawWheel()
})

const drawWheel = () => {
  if (!ctx) return
  // ... 绘制逻辑
}
</script>
```

---

## 八、关键文件

| 文件 | 功能 |
|------|------|
| `src/views/Exam/views/StreamRoomStyleView/components/Lottery/LotteryBtn/index.vue` | 抽奖按钮 |
| `src/views/Exam/views/StreamRoomStyleView/components/Lottery/LotteryWheelPopup/index.vue` | 转盘弹窗 |
| `src/views/Exam/views/StreamRoomStyleView/components/Lottery/LotteryWheelPopup/hooks/useLotteryWheel.ts` | 抽奖 Hook |
| `src/services/api/stream.ts` | 抽奖 API |
