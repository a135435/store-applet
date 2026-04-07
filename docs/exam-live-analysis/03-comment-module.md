# 03 - 评论互动模块分析

> **目标**: 理解评论系统的实现方式

---

## 一、模块概述

### 1.1 技术选型

| 功能 | 技术方案 | 依赖包 |
|------|----------|--------|
| IM 通信 | 腾讯云 IM | `tim-js-sdk` (H5) / `tim-wx-sdk` (小程序) |
| 消息存储 | 本地 + 服务端 | 自定义 |

### 1.2 核心组件

| 组件 | 路径 | 功能 |
|------|------|------|
| `CourseCommentWrapper` | `components/CourseCommentWrapper/index.vue` | 评论列表容器 |
| `CourseCommentInput` | `components/CourseCommentInput/index.vue` | 评论输入框 |

---

## 二、腾讯 IM 集成

### 2.1 IMLiveInstance 类

```typescript
// src/views/Exam/components/CourseCommentWrapper/hooks/useIMComment.ts

class IMLiveInstance {
  private instance: any = null
  private isReady: boolean = false

  // 初始化
  async init(config: {
    appId: string
    userId: string
    userSign: string
    groupId: string
  }) {
    // 1. 获取 SDK AppID
    const appInfo = await getAppInfo()

    // 2. 生成用户签名
    const sign = await genUserSign({ userId: config.userId })

    // 3. 创建 TIM 实例
    this.instance = TIM.create({ SDKAppID: appInfo.appId })

    // 4. 登录
    await this.instance.login({ userID: config.userId, userSig: sign })

    // 5. 加入群组
    await this.instance.joinGroup({ groupID: config.groupId })

    // 6. 初始化存储
    await initImSendComment({ groupId: config.groupId })

    this.bindEvents()
  }

  // 绑定事件
  private bindEvents() {
    const tim = this.instance

    // SDK 就绪
    tim.on(TIM.EVENT.SDK_READY, () => {
      this.isReady = true
    })

    // 收到消息
    tim.on(TIM.EVENT.MESSAGE_RECEIVED, this.handleMessage)

    // 被踢出
    tim.on(TIM.EVENT.KICKED_OUT, this.handleKickedOut)

    // 网络状态
    tim.on(TIM.EVENT.NET_STATE_CHANGE, this.handleNetState)
  }

  // 发送评论
  async sendComment(content: string) {
    const message = this.instance.createTextMessage({
      to: this.groupId,
      conversationType: TIM.TYPES.CONV_GROUP,
      payload: { text: content }
    })
    await this.instance.sendMessage(message)
  }

  // 登出
  async logout() {
    await this.instance.logout()
    this.instance = null
    this.isReady = false
  }
}
```

### 2.2 初始化流程

```
┌─────────────────┐
│  getAppInfo     │  获取 SDK AppID
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  genUserSign    │  生成用户签名
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  TIM.create     │  创建 TIM 实例
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  instance.login │  登录
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  joinGroup      │  加入群组
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  initImSend     │  初始化存储
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  bindEvents     │  绑定事件
└─────────────────┘
```

---

## 三、消息类型定义

### 3.1 评论消息结构

```typescript
// 评论数据结构
interface CommentMessage {
  type: CommentTypeEnum        // 消息类型
  userId: string               // 用户ID
  userName: string             // 用户名
  userAvatar: string           // 头像
  content: string              // 内容
  timestamp: number            // 时间戳
  commentId: string            // 评论ID
}

// 评论类型枚举
enum CommentTypeEnum {
  comment = 1,              // 普通评论
  delete = 2,               // 删除评论
  block = 3,                // 禁言
  deleteAndBlock = 4,       // 删除并禁言
  muteAll = 5,              // 全员禁言
  relieveMute = 6,          // 解除禁言
  kickOff = 7,              // 踢出
  initStorage = 8,          // 初始化存储
  inviteLink = 9,           // 邀请连麦
  rejectLink = 10,          // 拒绝连麦
  relieveMuteAll = 11,      // 解除全员禁言
  goods_up_tip = 12,        // 商品上架提示
  goods_down_tip = 13,      // 商品下架提示
  verify_userid_notify = 14, // 验证用户
  imLoginNotify = 15,       // IM 登录通知
  popup = 16,               // 弹窗
  liveRecordGenerate = 17,  // 直播录制生成
  liveCoupon = 18           // 直播优惠券
}
```

### 3.2 消息解析

```typescript
const handleMessage = (event: any) => {
  const messages = event.data

  for (const item of messages) {
    // 群消息
    if (item.conversationType === TIM.TYPES.CONV_GROUP) {
      const data = JSON.parse(item.payload.data)
      const customData = item.payload.userDefinedField
        ? JSON.parse(item.payload.userDefinedField)
        : null

      switch (data.type) {
        case CommentTypeEnum.comment:
          // 添加评论到列表
          addComment(data)
          break

        case CommentTypeEnum.delete:
          // 删除评论
          removeComment(data.commentId)
          break

        case CommentTypeEnum.block:
          // 禁言用户
          handleBlockUser(data.userId)
          break

        case CommentTypeEnum.muteAll:
          // 全员禁言
          setMuteAll(true)
          break

        case CommentTypeEnum.kickOff:
          // 踢出用户
          handleKickOff(data.userId)
          break

        case CommentTypeEnum.goods_up_tip:
          // 商品上架提示
          showGoodsUpTip(data)
          break

        case CommentTypeEnum.goods_down_tip:
          // 商品下架提示
          showGoodsDownTip(data)
          break

        default:
          // 其他消息放入事件池
          eventsPoolListRef.value.push(data)
      }
    }
  }
}
```

---

## 四、评论状态管理

### 4.1 useComment Hook

```typescript
// src/views/Exam/components/CourseCommentWrapper/hooks/useComment.ts

// 评论池
const commentsPoolReactive = reactive({
  list: [] as CommentMessage[],
  onlineCount: 0,
  isMuteAll: false,
  isMuted: false
})

// 事件池 (用于抽奖、福袋等)
const eventsPoolListRef = ref<any[]>([])

// 添加评论
const addComment = (comment: CommentMessage) => {
  commentsPoolReactive.list.push(comment)

  // 限制列表长度
  if (commentsPoolReactive.list.length > 100) {
    commentsPoolReactive.list.shift()
  }
}

// 删除评论
const removeComment = (commentId: string) => {
  const index = commentsPoolReactive.list.findIndex(
    c => c.commentId === commentId
  )
  if (index > -1) {
    commentsPoolReactive.list.splice(index, 1)
  }
}

// 发送评论
const sendComment = async (content: string) => {
  // 检查禁言状态
  if (commentsPoolReactive.isMuteAll || commentsPoolReactive.isMuted) {
    showToast('您已被禁言')
    return
  }

  // 检查发送间隔
  if (!canSendComment()) {
    showToast('发送太频繁')
    return
  }

  // 发送
  await imLiveInstance.sendComment(content)
  lastSendTime.value = Date.now()
}

// 发送间隔检查
const canSendComment = () => {
  const interval = examSystemVarReactive.liveCommentSendIntervalTime || 3
  return Date.now() - lastSendTime.value > interval * 1000
}
```

### 4.2 禁言/踢人机制

```typescript
// 禁言用户
const handleBlockUser = (userId: string) => {
  if (userId === userStore.userInfo.id) {
    commentsPoolReactive.isMuted = true
    showToast('您已被禁言')
  }
}

// 解除禁言
const handleRelieveMute = (userId: string) => {
  if (userId === userStore.userInfo.id) {
    commentsPoolReactive.isMuted = false
    showToast('已解除禁言')
  }
}

// 全员禁言
const setMuteAll = (mute: boolean) => {
  commentsPoolReactive.isMuteAll = mute
  showToast(mute ? '已开启全员禁言' : '已解除全员禁言')
}

// 踢出用户
const handleKickOff = (userId: string) => {
  if (userId === userStore.userInfo.id) {
    showToast('您已被踢出直播间')
    // 跳转离开页面
    router.push('/home')
  }
}
```

---

## 五、评论输入组件

### 5.1 组件结构

```vue
<!-- CourseCommentInput/index.vue -->
<template>
  <div class="comment-input-wrapper">
    <van-field
      v-model="inputValue"
      :placeholder="placeholderText"
      :disabled="isDisabled"
      @focus="handleFocus"
      @blur="handleBlur"
    >
      <template #button>
        <van-button
          size="small"
          type="primary"
          :disabled="!canSend"
          @click="handleSend"
        >
          发送
        </van-button>
      </template>
    </van-field>
  </div>
</template>

<script setup lang="ts">
const inputValue = ref('')
const isFocused = ref(false)

const placeholderText = computed(() => {
  if (commentsPoolReactive.isMuteAll) {
    return '全员禁言中'
  }
  if (commentsPoolReactive.isMuted) {
    return '您已被禁言'
  }
  return '说点什么...'
})

const isDisabled = computed(() => {
  return commentsPoolReactive.isMuteAll || commentsPoolReactive.isMuted
})

const canSend = computed(() => {
  return inputValue.value.trim() && !isDisabled.value
})

const handleSend = async () => {
  if (!canSend.value) return

  await sendComment(inputValue.value.trim())
  inputValue.value = ''
}
</script>
```

---

## 六、小程序适配方案

### 6.1 SDK 替换

```typescript
// H5
import TIM from 'tim-js-sdk'

// 小程序
import TIM from 'tim-wx-sdk'  // 官方小程序版本
```

### 6.2 小程序 IM 实现

```typescript
// services/im/tim-instance.ts
import TIM from 'tim-wx-sdk'
import TIMUploadPlugin from 'tim-upload-plugin'

class MiniProgramIM {
  private instance: any = null

  async init(config: IMConfig) {
    // 创建实例
    this.instance = TIM.create({
      SDKAppID: config.appId
    })

    // 注册插件 (小程序需要)
    this.instance.registerPlugin({
      'tim-upload-plugin': TIMUploadPlugin
    })

    // 设置日志级别
    this.instance.setLogLevel(1) // 0: debug, 1: log, 2: warn, 3: error

    // 登录
    await this.instance.login({
      userID: config.userId,
      userSig: config.userSign
    })

    return this.instance
  }

  getInstance() {
    return this.instance
  }
}

// 单例导出
export const miniProgramIM = new MiniProgramIM()
```

### 6.3 评论组件实现

```vue
<!-- components/CommentPanel/index.vue -->
<template>
  <view class="comment-panel">
    <!-- 评论列表 -->
    <scroll-view
      class="comment-list"
      scroll-y
      :scroll-top="scrollTop"
      @scrolltoupper="loadMore"
    >
      <view
        v-for="item in commentList"
        :key="item.commentId"
        class="comment-item"
      >
        <image class="avatar" :src="item.userAvatar" />
        <view class="content">
          <text class="name">{{ item.userName }}</text>
          <text class="text">{{ item.content }}</text>
        </view>
      </view>
    </scroll-view>

    <!-- 输入框 -->
    <view class="input-area">
      <input
        v-model="inputValue"
        :placeholder="placeholderText"
        :disabled="isDisabled"
        class="input"
        @confirm="handleSend"
      />
      <button
        class="send-btn"
        :disabled="!canSend"
        @tap="handleSend"
      >
        发送
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useCommentStore } from '@/stores/comment'

const commentStore = useCommentStore()
const inputValue = ref('')

const commentList = computed(() => commentStore.list)
const isDisabled = computed(() => commentStore.isMuted || commentStore.isMuteAll)

const placeholderText = computed(() => {
  if (commentStore.isMuteAll) return '全员禁言中'
  if (commentStore.isMuted) return '您已被禁言'
  return '说点什么...'
})

const canSend = computed(() => {
  return inputValue.value.trim() && !isDisabled.value
})

const handleSend = async () => {
  if (!canSend.value) return
  await commentStore.sendComment(inputValue.value.trim())
  inputValue.value = ''
}

const loadMore = async () => {
  await commentStore.loadHistory()
}
</script>
```

---

## 七、API 接口

### 7.1 评论相关 API

| API | 函数 | 用途 |
|-----|------|------|
| `/applet/im/genUserSign` | `genUserSign` | 生成用户签名 |
| `/applet/im/getHistoryComment` | `getHistoryComment` | 获取历史评论 |
| `/applet/im/getOnlineMemberNum` | `getOnlineMemberNum` | 获取在线人数 |
| `/applet/im/getBannedMemberList` | `getBannedMemberList` | 获取禁言列表 |
| `/applet/im/imSendComment` | `imSendComment` | IM 发送评论 |
| `/applet/im/getAppInfo` | `getAppInfo` | 获取 SDK AppID |
| `/applet/im/bindUserId` | `bindUserId` | 绑定用户 ID |

### 7.2 课程评论 API

| API | 函数 | 用途 |
|-----|------|------|
| `/applet/comment/getCurrentCommentsSize` | `getCurrentCommentsSize` | 获取评论数量 |
| `/applet/comment/getCourseComment` | `getCourseComment` | 获取课程评论 |
| `/applet/comment/sendCourseComment` | `sendCourseComment` | 发送课程评论 |

---

## 八、关键文件清单

| 文件 | 功能 |
|------|------|
| `src/views/Exam/components/CourseCommentWrapper/index.vue` | 评论容器组件 |
| `src/views/Exam/components/CourseCommentWrapper/hooks/useComment.ts` | 评论 Hook |
| `src/views/Exam/components/CourseCommentWrapper/hooks/useIMComment.ts` | IM Hook |
| `src/views/Exam/components/CourseCommentInput/index.vue` | 输入组件 |
| `src/services/api/comments.ts` | 评论 API |
| `src/services/api/imComments.ts` | IM 评论 API |
