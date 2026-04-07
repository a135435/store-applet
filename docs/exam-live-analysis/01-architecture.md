# 01 - Exam 模块架构分析

> **目标**: 理解 Exam 直播模块的整体架构设计

---

## 一、模块依赖关系图

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           Exam/index.vue (主入口)                        │
└─────────────────────────────────────────────────────────────────────────┘
                                      │
          ┌───────────────────────────┼───────────────────────────┐
          │                           │                           │
          ▼                           ▼                           ▼
┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
│  Hooks 层       │       │  Views 层       │       │  Components 层   │
├─────────────────┤       ├─────────────────┤       ├─────────────────┤
│ useExamDetail   │       │ CourseStream    │       │ JMedia          │
│ useAnswerStatus │       │ StreamRoomStyle │       │ JPopupNotice    │
│ useActivityProg │       │ CourseExamStyle │       │ JLoadingWrapper │
│ useCheckIn      │       │                 │       │ JPointsNotice   │
│ useLuckBag      │       └─────────────────┘       └─────────────────┘
│ useComment      │                 │
└─────────────────┘                 │
          │                         │
          │           ┌─────────────┴─────────────┐
          │           │                           │
          ▼           ▼                           ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         API Services 层                                  │
├─────────────────────────────────────────────────────────────────────────┤
│  stream.ts    │  comments.ts  │  activityProgram.ts  │  imComments.ts   │
└─────────────────────────────────────────────────────────────────────────┘
                                      │
          ┌───────────────────────────┼───────────────────────────┐
          │                           │                           │
          ▼                           ▼                           ▼
┌─────────────────┐       ┌─────────────────┐       ┌─────────────────┐
│  腾讯 IM SDK    │       │  火山引擎播放器  │       │  火山 RTC SDK   │
│  (tim-js-sdk)   │       │  (veplayer)     │       │  (@volcengine)  │
└─────────────────┘       └─────────────────┘       └─────────────────┘
```

---

## 二、数据流向图

### 2.1 课程详情数据流

```
┌─────────────┐     getLiveDetail      ┌─────────────┐
│   Server    │ ────────────────────▶  │ useExamDetail│
└─────────────┘                        └─────────────┘
       │                                      │
       │                                      ▼
       │              ┌───────────────────────────────────────┐
       │              │          courseDetailReactive          │
       │              ├───────────────────────────────────────┤
       │              │  - courseId          课程ID            │
       │              │  - courseTplId       模板ID            │
       │              │  - mediaSrc         媒体源地址         │
       │              │  - playType         播放类型           │
       │              │  - status           课程状态           │
       │              │  - questionList     答题列表           │
       │              │  - ...                                │
       │              └───────────────────────────────────────┘
       │                                      │
       │              ┌───────────────────────┴───────────────────────┐
       │              │                                               │
       │              ▼                                               ▼
       │       ┌─────────────┐                               ┌─────────────┐
       │       │   JMedia    │                               │ 答题组件     │
       │       │  (播放器)    │                               │             │
       │       └─────────────┘                               └─────────────┘
       │
       │              ┌───────────────────────────────────────┐
       │              │         examRoomConfigReactive         │
       │              ├───────────────────────────────────────┤
       │              │  - roomStyle         直播间风格        │
       │              │  - roleType         用户角色          │
       │              │  - enableComment    是否开启评论       │
       │              │  - autoPlay         自动播放          │
       │              │  - displayProgress  显示进度条        │
       │              │  - ...                                │
       │              └───────────────────────────────────────┘
       │
       ▼
```

### 2.2 播放状态数据流

```
┌─────────────────┐                    ┌─────────────────┐
│  火山播放器实例   │                    │    useMedia     │
│  vePlayerInstance│◀──────────────────▶│    (Hook)       │
└─────────────────┘                    └─────────────────┘
         │                                      │
         │ 事件监听                              │ 状态管理
         │                                      ▼
         │                        ┌───────────────────────────┐
         │                        │    playStatusReactive     │
         │                        ├───────────────────────────┤
         │                        │  - status: play/pause/stop│
         │                        │  - nowTime: 当前时间       │
         │                        │  - totalTime: 总时长       │
         │                        │  - isFullScreen           │
         │                        │  - speed: 播放速度        │
         │                        └───────────────────────────┘
         │                                      │
         │                                      │ emit
         │                                      ▼
         │                        ┌───────────────────────────┐
         │                        │   Exam/index.vue          │
         │                        │   handlePlayStatusChange  │
         │                        └───────────────────────────┘
         │                                      │
         └──────────────────────────────────────┤
                                                │
                    ┌───────────────────────────┼───────────────────────────┐
                    │                           │                           │
                    ▼                           ▼                           ▼
           ┌─────────────┐             ┌─────────────┐             ┌─────────────┐
           │  答题触发    │             │  进度上报    │             │  签到触发    │
           │ useAnswer   │             │ postVideo   │             │ useCheckIn  │
           └─────────────┘             └─────────────┘             └─────────────┘
```

### 2.3 IM 消息数据流

```
┌─────────────────┐     genUserSign      ┌─────────────────┐
│   腾讯 IM 服务   │ ──────────────────▶  │  IMLiveInstance │
└─────────────────┘                      │    (单例)        │
         ▲                               └─────────────────┘
         │                                        │
         │ 消息推送                                │ 事件分发
         │                                        ▼
         │                         ┌───────────────────────────┐
         │                         │    eventsPoolListRef      │
         │                         │    (中央事件池)            │
         │                         └───────────────────────────┘
         │                                        │
         │              ┌─────────────────────────┼─────────────────────────┐
         │              │                         │                         │
         │              ▼                         ▼                         ▼
         │      ┌─────────────┐          ┌─────────────┐          ┌─────────────┐
         │      │  评论组件    │          │  福袋组件    │          │  抽奖组件    │
         │      │ useComment  │          │ useLuckBag  │          │useLottery   │
         │      └─────────────┘          └─────────────┘          └─────────────┘
         │
         └─────────────────────────────────────────────────────────────────────
```

---

## 三、组件层次结构

### 3.1 主入口组件树

```
Exam/index.vue
├── JPopupNotice / JPopupNoticeNew      # 通知弹窗
├── JPopupMobile                         # 手机号弹窗
├── JPopupQRCode                         # 二维码弹窗
├── JLoadingWrapper                      # 加载包裹器
├── JPointsNoticeV2                      # 积分通知
├── WXPayMCHConfirm                      # 支付确认
│
├── ViewComputed (动态视图)
│   │
│   ├── CourseExamStyleView              # 课程考试样式
│   │   └── JCoursePanel
│   │       └── JMedia                   # 媒体播放器
│   │
│   └── StreamRoomStyleView              # 直播间样式 (完整功能)
│       ├── JMedia                       # 媒体播放器
│       ├── VirtualNumber                # 虚拟人数
│       ├── Watermark                    # 水印
│       │
│       ├── CourseCommentWrapper         # 评论组件
│       │   ├── CommentList              # 评论列表
│       │   └── CommentItem              # 评论项
│       │
│       ├── CourseCommentInput           # 评论输入
│       │
│       ├── CartBtn                      # 购物车按钮
│       ├── CartShowcase                 # 购物车展示
│       │
│       ├── QuestionsPopup               # 答题弹窗
│       │
│       ├── LotteryBtn                   # 抽奖按钮
│       ├── LotteryWheelPopup            # 抽奖转盘
│       ├── JLotteryResult               # 抽奖结果
│       ├── JLotteryAcceptPrize          # 领奖弹窗
│       │
│       ├── LuckBagBtn                   # 福袋按钮
│       ├── LuckBagPopup                 # 福袋弹窗
│       ├── LuckBagAwardTip              # 福袋提示
│       │
│       ├── StorePopup                   # 商城弹窗
│       │   ├── GoodsList                # 商品列表
│       │   ├── GoodsDetail              # 商品详情
│       │   ├── ConfirmOrder             # 确认订单
│       │   ├── AddressList              # 地址列表
│       │   └── EditAddress              # 编辑地址
│       │
│       ├── DescPopup                    # 描述弹窗
│       ├── MoreBtnPopup                 # 更多按钮
│       └── ShareRankingPopup            # 分享排名
│
├── CourseCheckInWrapper                 # 签到组件
├── CoursePopUp                          # 场控弹窗
├── JAnswerPointAndHbPopup               # 答题奖励弹窗
├── ActivitityOperationWrapper           # 活动按钮包裹器
├── NewMemberHBBtn                       # 新会员红包
├── CountDownHbBtn                       # 倒计时红包
├── RequestStreamBtn                     # 请求直播
└── EnterBseInfoBtn                      # 输入基本信息
```

### 3.2 商城模块组件树

```
StorePopup/
├── index.vue                    # 主容器 (页面路由管理)
│
├── Pages/
│   ├── GoodsList/               # 商品列表页
│   │   ├── index.vue
│   │   └── components/
│   │       ├── GoodsCard        # 商品卡片
│   │       ├── CategoryTab      # 分类标签
│   │       └── SearchBar        # 搜索栏
│   │
│   ├── GoodsDetail/             # 商品详情页
│   │   ├── index.vue
│   │   └── components/
│   │       ├── Swiper           # 轮播图
│   │       ├── SpecsSelect      # 规格选择
│   │       └── GoodsInfo        # 商品信息
│   │
│   ├── ConfirmOrder/            # 确认订单页
│   │   ├── index.vue
│   │   └── components/
│   │       ├── OrderItem        # 订单项
│   │       ├── AddressCard      # 地址卡片
│   │       └── CouponSelect     # 优惠券选择
│   │
│   ├── AddressList/             # 地址列表页
│   │   └── index.vue
│   │
│   └── EditAddress/             # 编辑地址页
│       └── index.vue
│
└── components/
    ├── GoodsSkuModal            # SKU 选择弹窗
    ├── GoodsShelveModal         # 商品上架弹窗
    ├── GoodsUpModal             # 商品上架弹窗
    ├── IntegralModal            # 积分商品弹窗
    ├── BannerContainer          # 横幅容器
    ├── MaskBanner               # 遮罩横幅
    └── TagBtn                   # 标签按钮
```

---

## 四、状态管理架构

### 4.1 状态分层

```
┌─────────────────────────────────────────────────────────────┐
│                    全局状态 (Pinia Store)                    │
├─────────────────────────────────────────────────────────────┤
│  useUserStore     │  useSystemStore  │  useScrmStore        │
│  - userInfo       │  - imgPrefix     │  - context          │
│  - token          │  - storeUrl      │  - env              │
│  - routeConfig    │  - cacheOrder    │                     │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    模块级状态 (Hooks)                        │
├─────────────────────────────────────────────────────────────┤
│  useExamDetail              │  examRoomConfigReactive       │
│  - courseDetailReactive     │  - roomStyle                  │
│                             │  - roleType                   │
├─────────────────────────────┼───────────────────────────────┤
│  useAnswerStatus            │  examAnswerStatusReactive     │
│  - isMediaEnd               │  - isCanAnswer                │
│  - isAlreadyAnswer          │  - answerMaxCount             │
├─────────────────────────────┼───────────────────────────────┤
│  useComment                 │  commentsPoolReactive         │
│  - eventsPoolListRef        │  - commentList                │
│                             │  - onlineCount                │
├─────────────────────────────┼───────────────────────────────┤
│  useActivityProgram         │  activityProgramListRef       │
│  - activityProgramStatus    │  - programList                │
├─────────────────────────────┼───────────────────────────────┤
│  useLuckBag                 │  luckyBagReactive             │
│  - showLuckBagPopup         │  - luckyBagType               │
│  - showLuckBagBtn           │  - luckyBagOptType            │
├─────────────────────────────┼───────────────────────────────┤
│  useStreamIntervalData      │  steamIntervalDataReative     │
│  - timeChunks               │  - currentChunk               │
│  - courseIntervalSec        │  - playedTime                 │
└─────────────────────────────────────────────────────────────┘
```

### 4.2 状态共享模式

Exam 模块采用 **模块级响应式状态** 实现跨组件共享：

```typescript
// useExamDetail.ts - 模块顶层定义
const courseDetailReactive = reactive<CourseDetail>({
  courseId: '',
  courseTplId: '',
  mediaSrc: '',
  // ...
})

// 导出函数，不同组件调用获取同一状态实例
export function useExamDetail() {
  return {
    courseDetailReactive,
    getExamDetail,
    // ...
  }
}
```

**优点**:
- 无需额外状态管理库
- 组件间自动同步
- 代码简洁

**小程序注意事项**:
- uni-app 支持 Vue 3 reactive
- 建议结合 Pinia 使用，便于 devtools 调试

---

## 五、核心枚举定义

### 5.1 课程状态枚举

```typescript
// src/views/Exam/type.ts
export const enum CourseStatusEnum {
  idle = -1,           // 初始化状态
  success = 0,         // 状态正常
  block = 1,           // 拉黑
  noAuth = 2,          // 无权限
  expriration = 3,     // 视频过期
  linkFail = 4,        // 链接失效
  notFound = 5,        // 未找到相关课程
  notMember = 6,       // 非会员不能答题
  courseNotStreaming = 7,  // 课程未开始
  groupMgrDeleted = 8,     // 群管解除注册
  kickoff = 9,         // 踢出房间
  notAvaiable = 10,    // 不在可见范围之内
  closeRegister = 15,  // 会员注册通道已关闭
  notConfirm = 11,
  FEExpriration = 1001, // 代码判断是否过期
  FECountDown = 18      // 课程还没开始
}
```

### 5.2 直播间风格枚举

```typescript
export const enum RoomStyleEnum {
  NotReady = -1,  // 未就绪
  course = 1,     // 课程样式 (简洁)
  stream = 2      // 直播样式 (完整功能)
}
```

### 5.3 用户角色枚举

```typescript
export const enum RoleTypeEnum {
  Member = 1,   // 普通成员
  Dealer = 2,   // 经销商
  Admin = 3     // 管理员
}
```

### 5.4 播放类型枚举

```typescript
export const enum CoursePlayType {
  Record = 1,   // 录播
  Live = 2,     // 直播
  LivePlayback = 3  // 直播回放
}
```

---

## 六、小程序架构建议

### 6.1 推荐目录结构

```
miniprogram-live/
├── pages/
│   └── live/
│       ├── index.vue              # 直播间入口
│       └── components/
│           ├── LivePlayer         # 直播播放器
│           ├── CommentPanel       # 评论面板
│           ├── InteractionBar     # 互动栏
│           ├── LotteryWheel       # 抽奖转盘
│           ├── LuckBag            # 福袋
│           └── StorePanel         # 商城面板
│
├── components/                    # 全局组件
│   ├── MediaCore/                # 媒体核心
│   └── PopupBase/                # 弹窗基类
│
├── composables/                   # 组合式函数 (对应 Hooks)
│   ├── useLiveDetail.ts
│   ├── useComment.ts
│   ├── useLottery.ts
│   ├── useLuckBag.ts
│   └── useStore.ts
│
├── services/                      # API 服务
│   ├── api/
│   │   ├── live.ts
│   │   ├── comment.ts
│   │   └── lottery.ts
│   └── im/
│       └── tim-instance.ts       # 腾讯 IM 实例
│
├── stores/                        # Pinia Store
│   ├── user.ts
│   ├── live.ts
│   └── interaction.ts
│
├── types/                         # 类型定义
│   ├── live.ts
│   ├── comment.ts
│   └── lottery.ts
│
└── utils/
    ├── time-calibration.ts       # 时间校准
    └── event-bus.ts              # 事件总线
```

### 6.2 状态管理方案

```typescript
// stores/live.ts
import { defineStore } from 'pinia'

export const useLiveStore = defineStore('live', {
  state: () => ({
    courseDetail: null,
    roomConfig: null,
    playStatus: {
      status: 'stop',
      nowTime: 0,
      totalTime: 0
    },
    interaction: {
      showLottery: false,
      showLuckBag: false,
      showStore: false
    }
  }),
  actions: {
    async fetchCourseDetail(courseId: string) {
      // ...
    }
  }
})
```

---

## 七、关键文件清单

| 文件路径 | 功能 | 优先级 |
|----------|------|--------|
| `src/views/Exam/index.vue` | 主入口 | 高 |
| `src/views/Exam/type.ts` | 类型定义 | 高 |
| `src/views/Exam/hooks/useExamDetail.ts` | 课程详情 | 高 |
| `src/components/JMedia/index.vue` | 媒体播放器 | 高 |
| `src/views/Exam/components/CourseCommentWrapper/` | 评论系统 | 高 |
| `src/views/Exam/views/StreamRoomStyleView/` | 直播间样式 | 高 |
| `src/views/Exam/hooks/useActivityProgram.ts` | 活动节目 | 中 |
| `src/views/Exam/hooks/useLuckBag.ts` | 福袋 | 中 |
| `src/views/Exam/hooks/useStreamIntervalData.ts` | 直播轮询 | 中 |
| `src/services/api/stream.ts` | 直播 API | 高 |
| `src/services/api/comments.ts` | 评论 API | 高 |
| `src/hooks/stream/streamClientInstance.ts` | RTC 连麦 | 低 |
