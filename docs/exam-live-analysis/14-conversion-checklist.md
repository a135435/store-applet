# H5 直播模块 → 小程序转换清单

> **生成时间**: 2026-04-01
> **目标**: uni-app + Vue 3 小程序
> **前提**: 播放器、IM、Vant Weapp 已适配 ✅

---

## 一、转换概览

### 1.1 文件统计

| 类型 | 文件数 | 转换难度 |
|------|--------|---------|
| 核心组件 | 15 | 🟢 低 |
| 交互组件 | 25 | 🟡 中 |
| Hooks | 12 | 🟢 低 |
| 工具函数 | 8 | 🟢 低 |
| API 服务 | 6 | 🟢 低 |
| **总计** | **66** | - |

### 1.2 转换优先级

| 优先级 | 模块 | 文件数 |
|--------|------|--------|
| P0 (必须) | 播放器 + 评论 | 10 |
| P1 (核心) | 答题 + 签到 | 8 |
| P2 (重要) | 抽奖 + 福袋 | 12 |
| P3 (增强) | 商城 | 15 |

---

## 二、核心组件转换清单

### 2.1 直播间主视图

| 原文件 | 目标文件 | 转换内容 |
|--------|----------|----------|
| `views/StreamRoomStyleView/index.vue` | `pages/live/index.vue` | 主视图迁移 |

**具体修改点**:

```diff
- import { showConfirmDialog } from 'vant'
+ import { showConfirmDialog } from '@vant/weapp'

- import { io } from 'socket.io-client'
+ // 使用 uni.connectSocket 或已封装的服务

- <van-popup v-model:show="visible">
+ <van-popup show="{{ visible }}" bind:close="onClose">

- <JMedia />
+ <LivePlayer /> <!-- 使用已适配的播放器 -->
```

### 2.2 评论组件

| 原文件 | 目标文件 | 转换内容 |
|--------|----------|----------|
| `components/CourseCommentWrapper/index.vue` | `components/CommentPanel/index.vue` | 评论容器 |
| `components/CourseCommentInput/index.vue` | `components/CommentInput/index.vue` | 输入框 |

**具体修改点**:

```diff
- <van-field v-model="inputValue" placeholder="说点什么">
+ <input v-model="inputValue" placeholder="说点什么" class="comment-input" />

- import TIM from 'tim-js-sdk'
+ import TIM from 'tim-wx-sdk' <!-- 已适配 -->

- import { useComment } from './hooks/useComment'
+ import { useComment } from '@/composables/useComment'
```

### 2.3 答题组件

| 原文件 | 目标文件 | 转换内容 |
|--------|----------|----------|
| `components/CourseQuestionsWrapper/index.vue` | `components/QAPanel/index.vue` | 答题容器 |
| `views/StreamRoomStyleView/components/QuestionsPopup/index.vue` | `components/QAPopup/index.vue` | 答题弹窗 |

**具体修改点**:

```diff
- <van-popup v-model:show="showQA" round>
+ <view class="qa-popup" v-if="showQA">
+   <view class="qa-mask" @tap="closeQA" />
+   <view class="qa-container">
      <!-- 内容 -->
+   </view>
+ </view>

- <van-button type="primary" @click="submitAnswer">
+ <button class="submit-btn" @tap="submitAnswer">
    提交答案
- </van-button>
+ </button>
```

---

## 三、交互组件转换清单

### 3.1 抽奖组件

| 原文件 | 目标文件 | 转换内容 |
|--------|----------|----------|
| `components/Lottery/LotteryBtn/index.vue` | `components/Lottery/LotteryBtn.vue` | 抽奖按钮 |
| `components/Lottery/LotteryWheelPopup/index.vue` | `components/Lottery/LotteryWheel.vue` | 转盘弹窗 |
| `components/Lottery/JLotteryResult/index.vue` | `components/Lottery/LotteryResult.vue` | 结果弹窗 |
| `components/Lottery/JLotteryAcceptPrize/index.vue` | `components/Lottery/AcceptPrize.vue` | 领奖弹窗 |

**Canvas 绘制修改**:

```diff
- // H5 Canvas
- const ctx = canvas.getContext('2d')

+ // 小程序 Canvas
+ const ctx = uni.createCanvasContext('lotteryCanvas')
+ // 注意：小程序需要使用 canvas-id 而不是 DOM 元素

- ctx.drawImage(img, x, y, w, h)
+ ctx.drawImage(img, x, y, w, h) // 相同
+ ctx.draw() // 小程序需要调用 draw()
```

### 3.2 福袋组件

| 原文件 | 目标文件 | 转换内容 |
|--------|----------|----------|
| `components/LuckBagBtn/index.vue` | `components/LuckBag/LuckBagBtn.vue` | 福袋按钮 |
| `components/LuckBagPopup/index.vue` | `components/LuckBag/LuckBagPopup.vue` | 福袋弹窗 |
| `components/LuckBagAwardTip/index.vue` | `components/LuckBag/LuckBagAwardTip.vue` | 中奖提示 |

**修改点**:

```diff
- <van-count-down :time="countDown" @finish="onFinish">
+ <view class="count-down">{{ formatCountDown }}</view>
+ <!-- 需要自己实现倒计时逻辑 -->

- <van-popup v-model:show="showPopup" position="bottom" round>
+ <view class="luckbag-popup" v-if="showPopup">
+   <view class="mask" @tap="closePopup" />
+   <view class="container bottom-popup">
      <!-- 内容 -->
+   </view>
+ </view>
```

### 3.3 商城组件

| 原文件 | 目标文件 | 转换内容 |
|--------|----------|----------|
| `components/StorePopup/index.vue` | `components/Store/StorePanel.vue` | 商城容器 |
| `components/StorePopup/Pages/GoodsList/index.vue` | `components/Store/GoodsList.vue` | 商品列表 |
| `components/StorePopup/Pages/GoodsDetail/index.vue` | `components/Store/GoodsDetail.vue` | 商品详情 |
| `components/StorePopup/Pages/ConfirmOrder/index.vue` | `components/Store/ConfirmOrder.vue` | 确认订单 |
| `components/StorePopup/Pages/AddressList/index.vue` | `components/Store/AddressList.vue` | 地址列表 |
| `components/StorePopup/Pages/EditAddress/index.vue` | `components/Store/EditAddress.vue` | 编辑地址 |
| `components/StorePopup/components/GoodsSkuModal/index.vue` | `components/Store/SkuSelector.vue` | SKU 选择 |

**修改点**:

```diff
- // 页面路由
- const pageIndexMap = { 1: 'GoodsList', 2: 'GoodsDetail', ... }
- const navigateTo = (page) => { ... }

+ // 组件切换
+ const currentPage = ref('GoodsList')
+ <GoodsList v-if="currentPage === 'GoodsList'" />
+ <GoodsDetail v-if="currentPage === 'GoodsDetail'" />

- <van-address-list v-model="chosenAddressId" :list="addressList" />
+ <view class="address-list">
+   <view v-for="item in addressList" :key="item.id" class="address-item">
+     <!-- 自定义地址卡片 -->
+   </view>
+ </view>
```

---

## 四、Hooks 转换清单

### 4.1 直接迁移 (无需修改)

| 原文件 | 目标文件 | 说明 |
|--------|----------|------|
| `hooks/useExamDetail.ts` | `composables/useExamDetail.ts` | 仅改目录名 |
| `hooks/useAnswerStatus.ts` | `composables/useAnswerStatus.ts` | 仅改目录名 |
| `hooks/useActivityProgram.ts` | `composables/useActivityProgram.ts` | 仅改目录名 |
| `hooks/useActivityProgramStatus.ts` | `composables/useActivityProgramStatus.ts` | 仅改目录名 |
| `hooks/useStreamIntervalData.ts` | `composables/useStreamIntervalData.ts` | 仅改目录名 |
| `hooks/useLocalTimeCalibration.ts` | `composables/useLocalTimeCalibration.ts` | 仅改目录名 |
| `hooks/useCheckIn.ts` | `composables/useCheckIn.ts` | 仅改目录名 |
| `hooks/useAnswerStatus.ts` | `composables/useAnswerStatus.ts` | 仅改目录名 |

### 4.2 需要适配的 Hooks

| 原文件 | 目标文件 | 修改内容 |
|--------|----------|----------|
| `hooks/useLuckBag.ts` | `composables/useLuckBag.ts` | Socket 消息监听改为 uni 事件 |
| `hooks/useComment.ts` | `composables/useComment.ts` | IM SDK 引用路径修改 |
| `hooks/useStoreAutoDownUp.ts` | `composables/useStoreAutoDownUp.ts` | 事件监听方式修改 |

**Socket 监听适配**:

```diff
- // H5: watch eventsPoolListRef
- watch(eventsPoolListRef, (events) => {
-   const latestEvent = events[events.length - 1]
-   // ...
- })

+ // 小程序: 使用 uni.$on
+ onMounted(() => {
+   uni.$on('lottery_publish_notify', handleLuckBagPublish)
+   uni.$on('lottery_winning_notify', handleLuckBagWinning)
+ })
+
+ onUnmounted(() => {
+   uni.$off('lottery_publish_notify')
+   uni.$off('lottery_winning_notify')
+ })
```

---

## 五、API 服务转换清单

### 5.1 直接迁移

| 原文件 | 目标文件 | 说明 |
|--------|----------|------|
| `services/api/stream.ts` | `services/api/live.ts` | 接口不变 |
| `services/api/comments.ts` | `services/api/comment.ts` | 接口不变 |
| `services/api/activityProgram.ts` | `services/api/activity.ts` | 接口不变 |
| `services/api/product.ts` | `services/api/product.ts` | 接口不变 |
| `services/api/order.ts` | `services/api/order.ts` | 接口不变 |

### 5.2 HTTP 客户端适配

```diff
- // H5: axios
- import axios from 'axios'
- const res = await axios.post(url, params)

+ // 小程序: uni.request
+ const res = await new Promise((resolve, reject) => {
+   uni.request({
+     url: baseUrl + url,
+     method: 'POST',
+     data: params,
+     header: {
+       'Content-Type': 'application/json',
+       'X-Token': token
+     },
+     success: (res) => resolve(res.data),
+     fail: (err) => reject(err)
+   })
+ })
```

---

## 六、工具函数转换清单

### 6.1 直接迁移

| 原文件 | 目标文件 | 说明 |
|--------|----------|------|
| `utils/dateUtils.ts` | `utils/date.ts` | dayjs 兼容 |
| `utils/crypto.ts` | `utils/crypto.ts` | crypto-js 兼容 |
| `utils/isUtils.ts` | `utils/is.ts` | 纯函数 |
| `utils/commonUtils.ts` | `utils/common.ts` | 纯函数 |

### 6.2 需要替换的工具

| 原工具 | 替换方案 | 修改内容 |
|--------|----------|----------|
| `clipboard` | `uni.setClipboardData` | API 替换 |
| `qrcode` | canvas 绘制或服务端 | 生成方式 |
| `html2canvas` | 不支持 | 使用 canvas 自绘或服务端 |

**Clipboard 替换**:

```diff
- import { copyText } from '@/utils/clipboardUtils'
- await copyText(text)

+ uni.setClipboardData({
+   data: text,
+   success: () => uni.showToast({ title: '已复制' })
+ })
```

---

## 七、依赖替换清单

### 7.1 已适配 ✅

| 依赖 | H5 | 小程序 | 状态 |
|------|-----|--------|------|
| UI 组件 | `vant` | `@vant/weapp` | ✅ 已有 |
| IM SDK | `tim-js-sdk` | `tim-wx-sdk` | ✅ 已适配 |
| 播放器 | `veplayer` | 小程序播放器 | ✅ 已适配 |

### 7.2 需要替换

| 依赖 | H5 | 小程序 | 难度 |
|------|-----|--------|------|
| WebSocket | `socket.io-client` | `uni.connectSocket` | 🟡 中 |
| Lottie 动画 | `lottie-web` | `lottie-miniprogram` 或 CSS | 🟡 中 |
| 剪贴板 | `clipboard` | `uni.setClipboardData` | 🟢 低 |
| 海报生成 | `html2canvas` | canvas 自绘/服务端 | 🔴 高 |

### 7.3 可直接复用

```
✅ pinia      - 状态管理
✅ dayjs      - 日期处理
✅ crypto-js  - 加密
✅ qs         - 参数序列化
```

---

## 八、文件转换详情

### 8.1 按模块分类

#### 直播核心 (10 个文件)

| 序号 | 原文件 | 目标文件 | 修改程度 |
|------|--------|----------|----------|
| 1 | `views/StreamRoomStyleView/index.vue` | `pages/live/index.vue` | 🟡 中 |
| 2 | `hooks/useExamDetail.ts` | `composables/useExamDetail.ts` | 🟢 低 |
| 3 | `hooks/useStreamIntervalData.ts` | `composables/useStreamIntervalData.ts` | 🟢 低 |
| 4 | `hooks/useLocalTimeCalibration.ts` | `composables/useLocalTimeCalibration.ts` | 🟢 低 |
| 5 | `hooks/useExamSystemVar.ts` | `composables/useExamSystemVar.ts` | 🟢 低 |
| 6 | `components/VirtualNumber/index.vue` | `components/VirtualNumber.vue` | 🟢 低 |
| 7 | `components/Watermark/index.vue` | `components/Watermark.vue` | 🟢 低 |
| 8 | `components/StreamStatusWidget/index.vue` | `components/StreamStatus.vue` | 🟢 低 |
| 9 | `services/api/stream.ts` | `services/api/live.ts` | 🟢 低 |
| 10 | `type.ts` | `types/live.ts` | 🟢 低 |

#### 评论系统 (5 个文件)

| 序号 | 原文件 | 目标文件 | 修改程度 |
|------|--------|----------|----------|
| 1 | `components/CourseCommentWrapper/index.vue` | `components/Comment/CommentPanel.vue` | 🟡 中 |
| 2 | `components/CourseCommentInput/index.vue` | `components/Comment/CommentInput.vue` | 🟡 中 |
| 3 | `hooks/useComment.ts` | `composables/useComment.ts` | 🟡 中 |
| 4 | `hooks/useIMComment.ts` | `services/im/tim-service.ts` | 🟡 中 |
| 5 | `services/api/comments.ts` | `services/api/comment.ts` | 🟢 低 |

#### 答题系统 (4 个文件)

| 序号 | 原文件 | 目标文件 | 修改程度 |
|------|--------|----------|----------|
| 1 | `components/CourseQuestionsWrapper/index.vue` | `components/QA/QAPanel.vue` | 🟡 中 |
| 2 | `views/.../QuestionsPopup/index.vue` | `components/QA/QAPopup.vue` | 🟡 中 |
| 3 | `hooks/useAnswerStatus.ts` | `composables/useAnswerStatus.ts` | 🟢 低 |
| 4 | `utils/answerReturnAssert.ts` | `utils/answerAssert.ts` | 🟢 低 |

#### 签到系统 (2 个文件)

| 序号 | 原文件 | 目标文件 | 修改程度 |
|------|--------|----------|----------|
| 1 | `components/CourseCheckInWrapper/index.vue` | `components/CheckIn/index.vue` | 🟡 中 |
| 2 | `hooks/useCheckIn.ts` | `composables/useCheckIn.ts` | 🟢 低 |

#### 抽奖系统 (5 个文件)

| 序号 | 原文件 | 目标文件 | 修改程度 |
|------|--------|----------|----------|
| 1 | `components/Lottery/LotteryBtn/index.vue` | `components/Lottery/LotteryBtn.vue` | 🟡 中 |
| 2 | `components/Lottery/LotteryWheelPopup/index.vue` | `components/Lottery/LotteryWheel.vue` | 🟡 中 |
| 3 | `components/Lottery/JLotteryResult/index.vue` | `components/Lottery/LotteryResult.vue` | 🟡 中 |
| 4 | `components/Lottery/JLotteryAcceptPrize/index.vue` | `components/Lottery/AcceptPrize.vue` | 🟡 中 |
| 5 | `hooks/useLotteryWheel.ts` | `composables/useLottery.ts` | 🟡 中 |

#### 福袋系统 (4 个文件)

| 序号 | 原文件 | 目标文件 | 修改程度 |
|------|--------|----------|----------|
| 1 | `components/LuckBagBtn/index.vue` | `components/LuckBag/LuckBagBtn.vue` | 🟡 中 |
| 2 | `components/LuckBagPopup/index.vue` | `components/LuckBag/LuckBagPopup.vue` | 🟡 中 |
| 3 | `components/LuckBagAwardTip/index.vue` | `components/LuckBag/LuckBagAwardTip.vue` | 🟡 中 |
| 4 | `hooks/useLuckBag.ts` | `composables/useLuckBag.ts` | 🟡 中 |

#### 商城系统 (12 个文件)

| 序号 | 原文件 | 目标文件 | 修改程度 |
|------|--------|----------|----------|
| 1 | `components/StorePopup/index.vue` | `components/Store/StorePanel.vue` | 🟡 中 |
| 2 | `components/StorePopup/Pages/GoodsList/index.vue` | `components/Store/GoodsList.vue` | 🟡 中 |
| 3 | `components/StorePopup/Pages/GoodsDetail/index.vue` | `components/Store/GoodsDetail.vue` | 🟡 中 |
| 4 | `components/StorePopup/Pages/ConfirmOrder/index.vue` | `components/Store/ConfirmOrder.vue` | 🟡 中 |
| 5 | `components/StorePopup/Pages/AddressList/index.vue` | `components/Store/AddressList.vue` | 🟡 中 |
| 6 | `components/StorePopup/Pages/EditAddress/index.vue` | `components/Store/EditAddress.vue` | 🟡 中 |
| 7 | `components/StorePopup/components/GoodsSkuModal/index.vue` | `components/Store/SkuSelector.vue` | 🟡 中 |
| 8 | `components/StorePopup/components/IntegralModal/index.vue` | `components/Store/IntegralModal.vue` | 🟡 中 |
| 9 | `components/CartBtn/index.vue` | `components/Store/CartBtn.vue` | 🟡 中 |
| 10 | `hooks/useStorePopup.ts` | `composables/useStore.ts` | 🟢 低 |
| 11 | `hooks/useStoreAutoDownUp.ts` | `composables/useGoodsAutoTip.ts` | 🟡 中 |
| 12 | `services/api/product.ts` | `services/api/product.ts` | 🟢 低 |

---

## 九、转换时间估算 (已简化 - Vant Weapp 已有)

| 模块 | 文件数 | 预计时间 | 说明 |
|------|--------|----------|------|
| 直播核心 | 10 | 1 天 | 播放器已适配 |
| 评论系统 | 5 | 0.5 天 | IM 已适配 |
| 答题系统 | 4 | 0.5 天 | 纯 UI |
| 签到系统 | 2 | 0.5 天 | 纯 UI |
| 抽奖系统 | 5 | 1 天 | Canvas 适配 |
| 福袋系统 | 4 | 0.5 天 | Socket 消息 |
| 商城系统 | 12 | 2 天 | 页面较多 |
| 工具/API | 6 | 0.5 天 | 接口复用 |
| **总计** | **48** | **~6.5 天** | **比原计划节省 ~5 天** |

---

## 十、验证清单

### 10.1 功能验证

- [ ] 直播播放正常 (RTM/FLV/HLS)
- [ ] 点播播放正常
- [ ] 评论发送/接收正常
- [ ] 禁言/踢人正常
- [ ] 答题提交流程正常
- [ ] 签到功能正常
- [ ] 抽奖流程正常
- [ ] 福袋流程正常
- [ ] 商品浏览正常
- [ ] 下单支付正常
- [ ] 地址管理正常

### 10.2 性能验证

- [ ] 首屏加载 < 3s
- [ ] 直播延迟 < 2s
- [ ] 评论实时性 < 500ms
- [ ] 内存占用 < 200MB
