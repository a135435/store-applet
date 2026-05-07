# JTLive 组件说明

> 最后更新: 2026-05-05

## 1. 播放器组件

### 1.1 BasePlayer (`components/player/BasePlayer.vue`)

直播播放器组件，负责直播链路的跨端承载。

**特性：**
- 小程序直播 m3u8 走 `video` 承载
- 非 m3u8 的直播流仍可走 `live-player` / RTC 能力
- 统一直播链路错误处理逻辑
- 多端适配（小程序、H5、APP）

**职责边界：**
- 负责：直播链路、流媒体承载、直播恢复动作接入
- 不负责：mp4 回放主链路
- `mp4` 回放已拆分到 `Mp4PlaybackPlayer`

**Props：**

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| playerId | string | - | 播放器 ID |
| src | string | - | 播放地址 |
| playerType | PlayerType | LIVE_PLAYER | 播放器类型 |
| autoplay | boolean | false | 自动播放 |
| muted | boolean | false | 静音 |

**Events：**

| 事件 | 说明 |
|------|------|
| play | 播放开始 |
| pause | 暂停 |
| ended | 播放结束 |
| error | 播放错误 |
| timeupdate | 时间更新 |

### 1.2 Mp4PlaybackPlayer (`components/player/Mp4PlaybackPlayer.vue`)

mp4 回放播放器组件，负责小程序 `video + mp4` 的独立承载。

**特性：**
- 独立处理 `timeupdate + currentTime` 进度推进
- 独立处理 `progress / loadedmetadata / canplay / ended / error`
- 与直播 m3u8 链路分离，避免误复用直播状态判断
- 小程序端已独立实现；H5 / APP 当前仍复用 `BasePlayer`

**职责边界：**
- 负责：直播回放 / 点播型 mp4 播放
- 不负责：m3u8 直播流活跃性判断

### 1.3 PlayerErrorOverlay (`components/player/PlayerErrorOverlay.vue`)

播放器错误状态覆盖层，在播放器异常时展示全屏错误提示。

**特性：**
- 覆盖播放器区域，展示错误状态
- 提供重试操作入口
- 与播放器错误事件联动

### 1.4 AnnouncementWidget (`components/player/AnnouncementWidget/index.vue`)

直播间顶部公告/信息条组件，展示直播间公告内容。

### 1.5 createMiniProgramCustomContext (`components/player/utils/createMiniProgramCustomContext.ts`)

小程序原生播放器上下文桥接工具，封装小程序 `VideoContext` 的创建与跨端桥接逻辑。

## 2. 评论组件

### 2.1 CommentList (`components/comment/CommentList/index.vue`)

评论流展示组件，使用 z-paging 实现聊天记录模式。

**特性：**
- 聊天记录模式（最新消息在底部）
- 自动滚动到底部
- 新消息提示
- 昵称脱敏
- 支持图片消息

**版本历史：**
- v3.4.0：移除 use-virtual-list，重构为聊天记录模式
- v5.0.7：通过 ID 比较识别新消息，恢复动态间隔调整

## 3. 直播间组件

### 3.1 LiveRoomContent (`components/room/LiveRoomContent/index.vue`)

直播间主内容容器，组合播放器、评论区、弹窗等。

**职责：**
- 播放器区域布局
- 评论列表展示
- 评论输入区
- 状态视图展示

### 3.2 DescPopup (`components/room/DescPopup/index.vue`)

直播间描述弹窗。

## 4. 营销组件

### 4.1 CouponPopup (`components/marketing/CouponPopup/index.vue`)

优惠券弹窗，展示可领取的优惠券列表。

### 4.2 RedPacketPopup (`components/marketing/RedPacketPopup/index.vue`)

红包弹窗，展示红包领取状态。

### 4.3 PointsNotice (`components/marketing/PointsNotice/index.vue`)

积分提示组件，展示积分到账提示。

## 5. 奖励组件

### 5.1 AnswerRewardPopup (`components/reward/AnswerRewardPopup/index.vue`)

答题奖励弹窗，展示答题获得的奖励。

> 注：完播奖励弹窗(CompletionRewardPopup)功能已合并到 `RedPacketPopup` 组件。

## 6. 答题组件

### 6.1 QuestionsPopup (`components/answer/QuestionsPopup/index.vue`)

答题弹窗，展示题目和选项。

## 7. 商品组件

### 7.1 StorePopup (`components/store/StorePopup/index.vue`)

商品弹窗，展示直播间商品列表。

### 7.2 buttonGroup (`components/store/StorePopup/pages/EditAddress/components/buttonGroup.vue`)

地址编辑页按钮组子组件，承载编辑地址表单底部的操作按钮。

### 7.3 Card (`components/store/StorePopup/pages/GoodsList/components/Card.vue`)

商品列表卡片子组件，展示单个商品的缩略信息。

---

## 组件通信

组件间通过页面级 Context 进行通信：

```typescript
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'

// 提供上下文（在页面层）
provideLiveRoomPageContext(page)

// 使用上下文（在子组件中）
const { liveCourseDetailReactive, playerBridge } = useLiveRoomPageContext()
```

## 组件使用示例

### BasePlayer

```vue
<template>
  <BasePlayer
    :player-id="playerId"
    :src="playbackUrl"
    :player-type="playerType"
    :autoplay="true"
    @play="handlePlay"
    @pause="handlePause"
    @error="handleError"
  />
</template>
```

### CommentList

```vue
<template>
  <CommentList ref="commentListRef" />
</template>

<script setup>
import { ref } from 'vue'
import CommentList from '@/subPackages/JTLive/components/comment/CommentList/index.vue'

const commentListRef = ref(null)

// 滚动到底部
commentListRef.value?.scrollToBottom()
</script>
```
