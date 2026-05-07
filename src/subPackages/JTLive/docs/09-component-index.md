# JTLive 组件索引

> 创建时间：2026-04-06
> 最后更新：2026-05-05
> 维护者：JTLive Team

## 📋 概述

本文档提供 JTLive 分包所有组件的完整索引，包括组件路径、功能描述、Props 和 Events 说明。

---

## 🎯 组件分类

### 1. 核心组件（Core Components）

#### 1.1 播放器组件
- **BasePlayer** - 直播播放器组件
  - 路径：`components/player/BasePlayer.vue`
  - 功能：直播播放器组件，承接直播链路；小程序直播 m3u8 走 `video` 承载
  - Props：playerId, src, playerType, autoplay, muted, controls
  - Events：play, pause, waiting, ended, timeupdate, error, statechange

- **Mp4PlaybackPlayer** - mp4 回放播放器组件
  - 路径：`components/player/Mp4PlaybackPlayer.vue`
  - 功能：承接小程序 `video + mp4` 回放链路，独立处理进度与恢复
  - Props：playerId, src, autoplay, muted, controls, initialTime
  - Events：play, pause, waiting, ended, timeupdate, progress, loadedmetadata, canplay, error

- **PlayerErrorOverlay** - 播放器错误覆盖层
  - 路径：`components/player/PlayerErrorOverlay.vue`
  - 功能：播放器异常时展示错误状态覆盖层，提供重试入口

- **AnnouncementWidget** - 直播间公告/顶部信息条
  - 路径：`components/player/AnnouncementWidget/index.vue`
  - 功能：直播间顶部公告信息展示组件

- **createMiniProgramCustomContext** - 小程序原生播放器上下文桥接
  - 路径：`components/player/utils/createMiniProgramCustomContext.ts`
  - 功能：封装小程序原生播放器上下文的创建与桥接逻辑

#### 1.2 评论组件
- **CommentList** - 评论列表组件
  - 路径：`components/comment/CommentList/index.vue`
  - 功能：显示直播间的评论列表，支持多种消息类型
  - 特性：分页加载、虚拟列表、消息去重、昵称脱敏、XSS 过滤

- **CourseCommentInput** - 评论输入框组件
  - 路径：`components/comment/CourseCommentInput/index.vue`
  - 功能：提供评论输入和发送功能
  - Props：disabled, maxLength, disabledPlaceholder, sendInterval, sending
  - Events：sendCourseComment, previewStatus

---

### 2. 房间组件（Room Components）

#### 2.1 主内容区
- **LiveRoomContent** - 直播间主内容区组件
  - 路径：`components/room/LiveRoomContent/index.vue`
  - 功能：整合播放器、评论、商品入口、交互弹窗
  - 特性：响应式布局、模块化设计、事件驱动

#### 2.2 弹窗组件
- **DescPopup** - 直播间介绍弹窗
  - 路径：`components/room/DescPopup/index.vue`
  - 功能：显示直播间的详细介绍内容
  - Props：show, title, content

- **MorePopup** - 更多功能弹窗
  - 路径：`components/room/MorePopup/index.vue`
  - 功能：提供分享、介绍等功能入口
  - Props：show, showShare, showDesc, descLabel
  - Events：select

- **RoomStatusPopup** - 状态弹窗
  - 路径：`components/room/RoomStatusPopup/index.vue`
  - 功能：显示直播间各种状态（加载中、错误、已结束等）

---

### 3. 问答组件（Answer Components）

- **AnswerPopupNotice** - 答题弹窗通知
  - 路径：`components/answer/AnswerPopupNotice/index.vue`

- **AnswerResultNotice** - 答题结果通知
  - 路径：`components/answer/AnswerResultNotice/index.vue`

- **CourseQuestionsWrapper** - 课程问答包装器
  - 路径：`components/answer/CourseQuestionsWrapper/index.vue`

- **QuestionsPopup** - 问答弹窗
  - 路径：`components/answer/QuestionsPopup/index.vue`

---

### 4. 营销组件（Marketing Components）

- **CouponPopup** - 优惠券弹窗
  - 路径：`components/marketing/CouponPopup/index.vue`

- **LotteryPopup** - 抽奖弹窗
  - 路径：`components/marketing/LotteryPopup/index.vue`

- **PointsNotice** - 积分通知
  - 路径：`components/marketing/PointsNotice/index.vue`

- **RedPacketPopup** - 红包弹窗
  - 路径：`components/marketing/RedPacketPopup/index.vue`

- **WelfarePopup** - 福利弹窗
  - 路径：`components/marketing/WelfarePopup/index.vue`

---

### 5. 商店组件（Store Components）

#### 5.1 主弹窗
- **StorePopup** - 商店主弹窗
  - 路径：`components/store/StorePopup/index.vue`
  - 功能：商品列表、商品详情、SKU 选择、下单流程

#### 5.2 商品展示
- **GoodsPushPopup** - 商品推送弹窗
  - 路径：`components/store/GoodsPushPopup/index.vue`

- **RecommendGoodsCard** - 推荐商品卡片
  - 路径：`components/store/RecommendGoodsCard/index.vue`

#### 5.3 SKU 相关
- **GoodsSkuModal** - 商品 SKU 选择模态框
  - 路径：`components/store/StorePopup/components/GoodsSkuModal/index.vue`
  - Hooks：useCart（购物车逻辑）

#### 5.4 积分相关
- **IntegralModal** - 积分模态框
  - 路径：`components/store/StorePopup/components/IntegralModal/index.vue`
  - Hooks：useIntegral（积分逻辑）

#### 5.5 辅助组件
- **ExpressTipModal** - 快递提示模态框
  - 路径：`components/store/StorePopup/components/ExpressTipModal.vue`

- **GoodsVideo** - 商品视频
  - 路径：`components/store/StorePopup/components/GoodsVideo.vue`

- **MedicinalExplian** - 药品说明
  - 路径：`components/store/StorePopup/components/MedicinalExplian.vue`

- **NumberBox** - 数字输入框
  - 路径：`components/store/StorePopup/components/NumberBox.vue`

- **PriceContent** - 价格内容
  - 路径：`components/store/StorePopup/components/PriceContent.vue`

- **TagBtn** - 标签按钮
  - 路径：`components/store/StorePopup/components/TagBtn/index.vue`

#### 5.6 页面组件
- **AddressList** - 地址列表
  - 路径：`components/store/StorePopup/pages/AddressList/index.vue`

- **ConfirmOrder** - 确认订单
  - 路径：`components/store/StorePopup/pages/ConfirmOrder/index.vue`

- **EditAddress** - 编辑地址
  - 路径：`components/store/StorePopup/pages/EditAddress/index.vue`
  - Hooks：useEditAddress, classPY（地区分类）
  - 子组件：
    - **buttonGroup** - 地址编辑页按钮组
      - 路径：`components/store/StorePopup/pages/EditAddress/components/buttonGroup.vue`

- **GoodsDetail** - 商品详情
  - 路径：`components/store/StorePopup/pages/GoodsDetail/index.vue`
  - Hooks：useGoodsInfo, useCureInfo, usePreview

- **GoodsList** - 商品列表
  - 路径：`components/store/StorePopup/pages/GoodsList/index.vue`
  - Hooks：useGoodsData, useCateData
  - 子组件：
    - **Card** - 商品列表卡片
      - 路径：`components/store/StorePopup/pages/GoodsList/components/Card.vue`

---

### 6. 弹窗组件（Popup Components）

- **JPopupNotice** - 弹窗通知（旧版）
  - 路径：`components/popup/JPopupNotice/index.vue`
  - Types：JPopupNoticeTypeEnum

- **JPopupNoticeNew** - 弹窗通知（新版）
  - 路径：`components/popup/JPopupNoticeNew/index.vue`
  - Types：JPopupNoticeNewTypeEnum

---

### 7. 奖励组件（Reward Components）

- **AnswerRewardPopup** - 答题奖励弹窗
  - 路径：`components/reward/AnswerRewardPopup/index.vue`
  - 注：完播奖励弹窗功能已合并到 `components/marketing/RedPacketPopup`

---

### 8. 其他组件

- **CourseCheckInPopup** - 课程签到弹窗
  - 路径：`components/checkin/CourseCheckInPopup/index.vue`

- **FeedbackButton** - 反馈按钮
  - 路径：`components/feedback/FeedbackButton/index.vue`
  - Hooks：useFeedback

- **ManagementInformation** - 管理信息
  - 路径：`components/management/ManagementInformation/index.vue`
  - Hooks：useManagementInfo

---

## 📊 组件统计

| 类别 | 组件数量 | 文件数 |
|------|---------|--------|
| 核心组件（播放器） | 5 | 6 |
| 核心组件（评论） | 2 | 2 |
| 房间组件 | 4 | 4 |
| 问答组件 | 4 | 5 |
| 营销组件 | 5 | 5 |
| 商店组件 | 18 | 31 |
| 弹窗组件 | 2 | 4 |
| 奖励组件 | 1 | 1 |
| 其他组件 | 3 | 4 |
| **总计** | **44** | **62** |

---

## 🔗 相关文档

- [01-architecture.md](./01-architecture.md) - 架构总览
- [02-initialization.md](./02-initialization.md) - 初始化流程
- [03-modules.md](./03-modules.md) - 模块说明
- [04-components.md](./04-components.md) - 组件设计
- [05-migration-from-S.md](./05-migration-from-S.md) - S 业务迁移指南
- [06-room-ui-alignment.md](./06-room-ui-alignment.md) - 房间 UI 对齐
- [07-stream-room-style-comparison.md](./07-stream-room-style-comparison.md) - 样式对比
- [08-time-governance-and-timer-optimization.md](./08-time-governance-and-timer-optimization.md) - 时间治理

---

## 📝 维护说明

### 更新组件索引

当添加新组件时，请更新本文档：

1. 在对应的分类下添加组件说明
2. 包含以下信息：
   - 组件名称
   - 文件路径
   - 功能描述
   - Props（如有）
   - Events（如有）
   - Hooks（如有）

### 命名规范

- **组件文件**：PascalCase（如 `CommentList.vue`）
- **目录名**：PascalCase（如 `components/comment/CommentList/`）
- **Hooks 文件**：camelCase（如 `useComment.ts`）

---

**文档维护**：本文档由 AI 自动生成（2026-04-06），请根据项目变化及时更新。最近更新：2026-05-05（补充 PlayerErrorOverlay/AnnouncementWidget/createMiniProgramCustomContext/buttonGroup/Card，移除已清理的 GoodsShelveModal/GoodsUpModal/IntegralContent）。
