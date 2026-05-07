# JTLive 直播分包

> 最后更新: 2026-05-05
>
> 说明:
> 1. 本文基于 `src/subPackages/JTLive` 当前仓库代码做静态梳理。
> 2. 2026-04-06 已清理未使用文件（9个文件，约650行代码）。
> 3. 2026-05-05 完成文档与代码全量对齐更新。

## 1. 当前主链路

```text
分享/短链入口
  -> pages/check/index.vue
  -> hooks/useJTLiveLogin.ts
  -> pages/index/index.vue
  -> pages/index/hooks/useLiveRoomPage.ts
  -> useLiveInit + useLiveBootstrap
  -> usePlayerControl + LiveRoomContent（BasePlayer / Mp4PlaybackPlayer）
  -> useIMConnect + legacy/useIMComment + src/utils/im-session-registry.ts
  -> useLiveRoomFeatures
  -> LiveRoomContent + 各业务弹层
```

主职责分层如下：

- `pages/check` 负责 state/scene 登录中转，不承担直播间展示。
- `pages/index/hooks` 负责页面生命周期、初始化编排、UI 状态和业务功能装配。
- `modules/player` 负责播放器状态、上下文和控制器。
- `modules/im` 负责 IM 接入、消息归一化、评论存储和 legacy 兼容。
- `components` 负责页面展示与弹层。
- `core` 提供事件总线、定时器、服务定位器、清理器等基础设施。

## 2. 文档索引

| 文档 | 作用 |
| --- | --- |
| [docs/01-architecture.md](./docs/01-architecture.md) | JTLive 分层架构、目录边界与设计原则 |
| [docs/02-initialization.md](./docs/02-initialization.md) | 页面初始化、清理与状态流转说明 |
| [docs/03-modules.md](./docs/03-modules.md) | player / im / room / core 模块说明 |
| [docs/04-components.md](./docs/04-components.md) | 页面组件和弹层组件说明 |
| [docs/05-migration-from-S.md](./docs/05-migration-from-S.md) | 从 `S` 分包迁移的文件与边界说明 |
| [docs/06-room-ui-alignment.md](./docs/06-room-ui-alignment.md) | 直播间 UI 对齐与状态弹层整理说明 |
| [docs/07-stream-room-style-comparison.md](./docs/07-stream-room-style-comparison.md) | 直播间样式差异与房间风格对照 |
| [docs/08-time-governance-and-timer-optimization.md](./docs/08-time-governance-and-timer-optimization.md) | JTLive 时间治理分层、优先级与定时器优化任务拆分 |
| [docs/09-component-index.md](./docs/09-component-index.md) | 全量组件索引 |
| [docs/10-api-reference.md](./docs/10-api-reference.md) | API 接口参考手册 |
| [docs/11-hooks-reference.md](./docs/11-hooks-reference.md) | Hooks 参考手册 |
| [docs/12-watch-session-and-reward-countdown-analysis.md](./docs/12-watch-session-and-reward-countdown-analysis.md) | 观看计时与红包/积分倒计时统一管理分析 |
| [docs/13-watch-session-minimal-refactor-plan.md](./docs/13-watch-session-minimal-refactor-plan.md) | 观看计时最小改造方案 |
| [../../../docs/exam-live-analysis/JTLive-录播跨分包IM会话治理跟踪.md](../../../docs/exam-live-analysis/JTLive-%E5%BD%95%E6%92%AD%E8%B7%A8%E5%88%86%E5%8C%85IM%E4%BC%9A%E8%AF%9D%E6%B2%BB%E7%90%86%E8%B7%9F%E8%B8%AA.md) | 直播/录播跨分包 IM 唯一会话、销毁与恢复专项治理记录 |

## 2.1 近期专项治理（2026-04-05）

- 跨分包 IM 不再默认允许“直播页暂离后继续持有连接”。`JTLive` 与录播 `S/Demo` 通过 `src/utils/im-session-registry.ts` 共享唯一会话门闩，同一时刻只允许一个分包持有 IM。
- `useIMConnect.ts` 里的 `init / disconnect / reconnect / restore` 已统一串到同一条异步队列，`disconnect -> reconnect` 改成严格串行，避免旧连接未释放就启动新连接。
- 页面语义被拆开：
  - `onHide / onShow` 只处理观看进度暂停/恢复，以及“直播 IM 被其它分包抢占后”的补连。
  - `cleanup / onUnload` 才代表真正离房，负责退出 IM、回收播放器、上报离房。
- legacy IM SDK 现在会保存并复用 SDK 监听函数引用，避免 `off(() => {})` 这种无效解绑导致重复监听。

## 3. 目录与文件职责

### 3.1 页面与页面级 Hooks

| 文件 | 作用 |
| --- | --- |
| `pages/check/index.vue` | 直播入口中转页，处理 `state/scene`、登录补偿和最终跳转 |
| `pages/index/index.vue` | 直播主页面壳层，挂载 Skyline 配置并注入页面上下文 |
| `pages/index/hooks/useCompletionReward.ts` | 完播奖励入口、奖励拉取和奖励弹层状态管理 |
| `pages/index/hooks/useIMConnect.ts` | 页面侧 IM 连接桥接层，负责唯一会话抢占、严格串行的连接/断开/重连、消息归一化和评论发送 |
| `pages/index/hooks/useLiveAnswer.ts` | 答题入口、答题校验、答题奖励结果与自动弹出逻辑 |
| `pages/index/hooks/useLiveBootstrap.ts` | 初始化前置数据装配，负责系统变量、state 解析、直播详情和状态归一化 |
| `pages/index/hooks/useLiveCheckIn.ts` | 课程签到时机判断、签到弹窗展示与签到结果状态 |
| `pages/index/hooks/useLiveCoupon.ts` | 优惠券列表、发券弹层和领券动作管理 |
| `pages/index/hooks/useLiveInit.ts` | 页面初始化总控，串联权限、详情、播放器、IM、进出房和清理流程，并区分“暂离恢复”与“真正离房” |
| `pages/index/hooks/useLivePointsNotice.ts` | 积分提示弹层和积分提醒展示时机控制 |
| `pages/index/hooks/useLiveRedPacket.ts` | 红包入口、红包弹层、倒计时与奖励联动管理 |
| `pages/index/hooks/useLiveRoomFeatures.ts` | 商品、红包、优惠券、签到、答题、完播奖励等业务能力总装配层 |
| `pages/index/hooks/useLiveRoomPage.ts` | 页面组合 Hook，统一拼装初始化、会话、UI 与业务特性输出 |
| `pages/index/hooks/useLiveRoomPageContext.ts` | 页面上下文的 provide / inject 封装 |
| `pages/index/hooks/useLiveRoomPageSession.ts` | 页面参数解析、初始化触发、`onHide/onShow` 页面会话回调、卸载清理和分享参数组装 |
| `pages/index/hooks/useLiveRoomUI.ts` | 页面显示态、评论输入态和播放器事件到 UI 的映射 |
| `pages/index/hooks/useLiveStore.ts` | 商品入口、推荐商品卡、小黄车推送和商品详情弹层联动 |
| `pages/index/hooks/useLiveWatchSession.ts` | 观看计时唯一真实时间源，维护 watchedSeconds / isTracking / isMediaCompleted |
| `pages/index/hooks/usePlayerControl.ts` | 页面层播放器轻桥接，负责把页面初始化状态写入 Player Store |
| `pages/index/hooks/useLiveSystemMessage.ts` | 系统消息处理 |
| `pages/index/hooks/useLiveActivityRedPacket.ts` | 活动红包处理（区别于普通红包） |
| `pages/index/hooks/useLiveWelfare.ts` | 福袋弹层和福袋倒计时管理 |
| `pages/index/hooks/useRewardData.ts` | 奖励数据管理 |
| `pages/index/hooks/useRewardTracks.ts` | 奖励轨道追踪管理 |

### 3.2 跨页 Hooks / Services / Utils / Types

| 文件 | 作用 |
| --- | --- |
| `hooks/config.ts` | 评论模块等基础配置读取入口 |
| `hooks/useJTLiveLogin.ts` | JTLive 登录流程封装，负责 sg 登录与登录后跳转衔接 |
| `hooks/useLocalTimeCalibration.ts` | 本地时间与服务端时间差校准 |
| `hooks/usePermission.ts` | 登录态、互动权限、发言权限和禁言能力判断 |
| `hooks/useRegisteredCountdown.ts` | 注册式倒计时 Hook，使用全局定时器注册表，统一 UI 短生命周期 timer |
| `hooks/useVirtualNumber.ts` | 虚拟人数 Hook，根据配置在范围内随机波动展示在线人数 |
| `services/api/comments.ts` | 旧评论轮询与发送接口封装，当前更偏历史遗留 |
| `services/api/im.ts` | IM 相关接口，包含历史评论、发言签名、禁言名单等 |
| `services/api/live.ts` | 直播间进出房、签到、在线人数与轻量直播接口封装 |
| `services/api/product.ts` | 直播商品、地址、订单、购物车和商城相关接口封装 |
| `src/utils/im-session-registry.ts` | 直播/录播跨分包共享的 IM 唯一会话注册表，负责串行交接 owner 与释放旧会话 |
| `types/course.ts` | 课程状态、房间样式、课程实体字段定义 |
| `types/index.ts` | JTLive 公共类型 barrel 导出 |
| `types/marketing.ts` | 红包、积分、优惠券等营销能力类型定义 |
| `types/reward.ts` | 答题奖励与完播奖励数据结构定义 |
| `types/role.ts` | 角色枚举与角色权限相关类型 |
| `types/room.ts` | 房间配置、系统变量、详情模型与问题模型定义 |
| `utils/answerReturnAssert.ts` | 答题接口返回结果断言与分支判断工具 |
| `utils/commonUtils.ts` | JTLive 历史通用工具集合，覆盖随机、格式化、OAuth 域名等 |
| `utils/dateUtils.ts` | 时间区间、倒计时、评论时间展示等时间工具 |
| `utils/question.ts` | 题目列表归一化与触发时机计算 |
| `utils/state.ts` | 入口 `state` 类型识别，如短链态、Web 课程态 |
| `utils/urlUtils.ts` | JTLive URL 拼装与解析工具 |
| `utils/cache/config.ts` | JTLive 本地缓存 key 配置 |
| `utils/cache/storage.ts` | JTLive 本地缓存读写封装 |

### 3.3 Core 基础设施

| 文件 | 作用 |
| --- | --- |
| `core/adapters/index.ts` | 适配器模块 barrel 导出 |
| `core/adapters/platform-adapter.ts` | 平台差异适配器基类 |
| `core/adapters/types.ts` | 平台适配器约束和校验规则定义 |
| `core/cleanup/index.ts` | 资源清理模块 barrel 导出 |
| `core/cleanup/manager.ts` | 统一资源清理注册与执行器 |
| `core/cleanup/types.ts` | 清理任务与清理上下文类型定义 |
| `core/constants/player.ts` | 播放器常量与播放器枚举 |
| `core/event/bus.ts` | 基于 mitt 的全局事件总线封装 |
| `core/event/index.ts` | 事件模块 barrel 导出 |
| `core/event/types.ts` | IM、商品、房间、错误等事件枚举与事件数据类型 |
| `core/queue/ControlMessageQueue.ts` | 控制消息队列，负责控制消息缓冲和顺序处理 |
| `core/queue/index.ts` | 队列模块 barrel 导出 |
| `core/service-locator/index.ts` | 服务定位器模块 barrel 导出 |
| `core/service-locator/locator.ts` | 服务注册、获取与销毁的核心容器 |
| `core/service-locator/services.ts` | 核心单例服务初始化与便捷获取函数 |
| `core/types/player.ts` | 播放器核心错误与上下文类型 |
| `core/utils/env.ts` | 运行环境识别工具 |
| `core/utils/error.ts` | 错误包装与上下文错误工具 |
| `core/utils/index.ts` | `core/utils` barrel 导出 |
| `core/utils/timers/index.ts` | 定时器工具 barrel 导出 |
| `core/utils/timers/registry.ts` | 全局定时器注册表，统一定时器命名空间管理 |

### 3.4 Modules 业务能力层

| 文件 | 作用 |
| --- | --- |
| `modules/room/timer.ts` | 房间定时器管理器，给签到、红包、倒计时等场景复用 |
| `modules/player/usePlayer.ts` | 播放器总入口 Hook，负责初始化、切源、重试、降级与销毁 |
| `modules/player/store.ts` | 播放器 Pinia Store，保存播放状态、地址、错误和类型 |
| `modules/player/types.ts` | 播放器状态、模式、返回值与上下文类型定义 |
| `modules/player/services/network-monitor.ts` | 播放器网络状态监听与自动恢复逻辑 |
| `modules/player/services/player-context-manager.ts` | 播放器上下文创建、重建和类型切换管理 |
| `modules/player/services/player-controller.ts` | 统一播放器控制器，对外提供 play / pause / seek 等动作 |
| `modules/player/services/quality-manager.ts` | 播放清晰度切换与切源过程编排 |
| `modules/player/services/retry-handler.ts` | 播放失败重试与降级决策 |
| `modules/player/services/source-selector.ts` | 根据 URL / 协议判断播放器类型和播放模式 |
| `modules/im/constants/comment.ts` | 评论与控制消息类型常量、消息分类工具 |
| `modules/im/core/message-dispatcher.ts` | IM 消息分发器，负责标准化消息和路由控制消息 |
| `modules/im/core/service.ts` | 评论服务层，负责评论发送与本地评论管理 |
| `modules/im/hooks/useComment.ts` | 评论模块对 UI 暴露的组合式接口 |
| `modules/im/legacy/useIMComment.ts` | 旧版直播 IM 实例封装，负责登录、入群、历史消息和发言 |
| `modules/im/legacy/useIMSDK.ts` | 旧版 TIM SDK 初始化与基础能力封装，包含 SDK 监听绑定引用保存与正确解绑 |
| `modules/im/legacy/useMessage.ts` | 旧版消息处理与房间控制消息解析 |
| `modules/im/parsers/index.ts` | TIM 原始消息解析器 |
| `modules/im/stores/comment.ts` | 评论 Store，负责评论缓冲、限流、去重和欢迎语处理 |
| `modules/im/types/config.ts` | IM 配置类型定义 |
| `modules/im/types/index.ts` | IM 类型 barrel 导出 |
| `modules/im/types/message.ts` | IM 消息模型与消息事件枚举 |
| `modules/im/types/sdk.ts` | SDK 适配层类型定义 |
| `modules/im/types/tim.ts` | TIM SDK 原始类型兼容定义 |

### 3.5 Components 展示与弹层层

| 文件 | 作用 |
| --- | --- |
| `components/answer/QuestionsPopup/index.vue` | 答题弹窗 |
| `components/checkin/CourseCheckInPopup/index.vue` | 课程签到弹窗 |
| `components/comment/CommentList/index.vue` | 评论列表展示 |
| `components/feedback/FeedbackButton/index.vue` | 页面反馈入口按钮 |
| `components/feedback/FeedbackButton/hooks/useFeedback.ts` | 反馈按钮跳转和参数封装 |
| `components/management/ManagementInformation/index.vue` | 直播间主体信息 / 管理信息展示弹层 |
| `components/management/ManagementInformation/hooks/useManagementInfo.ts` | 管理信息数据组装 |
| `components/marketing/CouponPopup/index.vue` | 优惠券弹层 |
| `components/marketing/PointsNotice/index.vue` | 积分提示弹层 |
| `components/marketing/RedPacketPopup/index.vue` | 红包弹层 |
| `components/player/BasePlayer.vue` | 直播播放器组件；小程序直播 m3u8 走 `video` 承载，H5 / App 继续承接直播链路 |
| `components/player/Mp4PlaybackPlayer.vue` | mp4 回放播放器组件；小程序端独立承接直播回放 / 点播进度事件与恢复逻辑 |
| `components/popup/JPopupNotice/index.vue` | 旧版业务状态弹层 |
| `components/popup/JPopupNotice/type.ts` | 旧版业务状态弹层类型 |
| `components/popup/JPopupNoticeNew/index.vue` | 新版业务状态弹层 |
| `components/reward/AnswerRewardPopup/index.vue` | 答题奖励弹层 |
| `components/room/DescPopup/index.vue` | 课程介绍弹层 |
| `components/room/LiveRoomContent/index.vue` | 直播主舞台内容组件，承载播放器、评论区、功能入口和业务弹层 |
| `components/store/GoodsPushPopup/index.vue` | 商品上架 / 下架推送浮层 |
| `components/store/RecommendGoodsCard/index.vue` | 推荐商品悬浮卡片 |
| `components/store/StorePopup/index.vue` | 直播商城总弹层容器 |
| `components/store/StorePopup/types.ts` | 商城弹层内部页面与业务类型定义 |
| `components/store/StorePopup/hooks/useSkuBuy.ts` | SKU 购买、加入购物车与下单前置逻辑 |
| `components/store/StorePopup/components/ExpressTipModal.vue` | 运费说明弹层 |
| `components/store/StorePopup/components/GoodsShelveModal/index.vue` | 商品下架说明弹层 |
| `components/store/StorePopup/components/GoodsSkuModal/index.vue` | 商品 SKU 选择弹层 |
| `components/store/StorePopup/components/GoodsSkuModal/hooks/index.ts` | SKU hooks barrel 导出 |
| `components/store/StorePopup/components/GoodsSkuModal/hooks/useCart.ts` | SKU 购物车与数量逻辑 |
| `components/store/StorePopup/components/GoodsUpModal/index.vue` | 商品上架提示弹层 |
| `components/store/StorePopup/components/GoodsVideo.vue` | 商品视频播放器 |
| `components/store/StorePopup/components/IntegralContent.vue` | 积分展示内容块 |
| `components/store/StorePopup/components/IntegralModal/index.vue` | 积分说明弹层 |
| `components/store/StorePopup/components/IntegralModal/hooks/index.ts` | 积分弹层 hooks barrel 导出 |
| `components/store/StorePopup/components/IntegralModal/hooks/useIntegral.ts` | 积分展示与积分文案逻辑 |
| `components/store/StorePopup/components/MedicinalExplian.vue` | 药品说明内容组件 |
| `components/store/StorePopup/components/NumberBox.vue` | 数量加减组件 |
| `components/store/StorePopup/components/PriceContent.vue` | 商品价格展示块 |
| `components/store/StorePopup/components/TagBtn/index.vue` | 标签按钮组件 |
| `components/store/StorePopup/pages/AddressList/index.vue` | 地址列表页 |
| `components/store/StorePopup/pages/AddressList/type.ts` | 地址列表相关类型 |
| `components/store/StorePopup/pages/ConfirmOrder/index.vue` | 确认订单页 |
| `components/store/StorePopup/pages/ConfirmOrder/type.ts` | 确认订单页类型 |
| `components/store/StorePopup/pages/ConfirmOrder/css/confirmOrder.scss` | 确认订单页样式 |
| `components/store/StorePopup/pages/EditAddress/index.vue` | 编辑地址页 |
| `components/store/StorePopup/pages/EditAddress/components/buttonGroup.vue` | 地址编辑页按钮组 |
| `components/store/StorePopup/pages/EditAddress/hooks/classPY.ts` | 地址编辑页拼音 / 检索辅助工具 |
| `components/store/StorePopup/pages/EditAddress/hooks/useEditAddress.ts` | 地址编辑页表单逻辑 |
| `components/store/StorePopup/pages/GoodsDetail/index.vue` | 商品详情页 |
| `components/store/StorePopup/pages/GoodsDetail/hooks/index.ts` | 商品详情 hooks barrel 导出 |
| `components/store/StorePopup/pages/GoodsDetail/hooks/useCureInfo.ts` | 商品详情中的功效 / 适应症信息整理 |
| `components/store/StorePopup/pages/GoodsDetail/hooks/useGoodsInfo.ts` | 商品详情数据装配 |
| `components/store/StorePopup/pages/GoodsDetail/hooks/usePreview.ts` | 商品图 / 视频预览逻辑 |
| `components/store/StorePopup/pages/GoodsList/index.vue` | 商品列表页 |
| `components/store/StorePopup/pages/GoodsList/components/Card.vue` | 商品列表卡片组件 |
| `components/store/StorePopup/pages/GoodsList/hooks/index.ts` | 商品列表 hooks barrel 导出 |
| `components/store/StorePopup/pages/GoodsList/hooks/useCateData.ts` | 商品分类数据逻辑 |
| `components/store/StorePopup/pages/GoodsList/hooks/useGoodsData.ts` | 商品列表数据逻辑 |

### 3.6 文档 / 静态资源 / 入口说明

| 文件 | 作用 |
| --- | --- |
| `README.md` | JTLive 总览、文件职责与无使用项记录 |
| `docs/01-architecture.md` | 架构分层与目录边界说明 |
| `docs/02-initialization.md` | 初始化与清理流程说明 |
| `docs/03-modules.md` | 模块职责说明 |
| `docs/04-components.md` | 组件职责说明 |
| `docs/05-migration-from-S.md` | 从 `S` 分包迁移记录 |
| `docs/06-room-ui-alignment.md` | 直播间 UI 调整说明 |
| `docs/07-stream-room-style-comparison.md` | 直播间样式差异与房间风格对照 |
| `docs/08-time-governance-and-timer-optimization.md` | 时间治理分层、定时器优化优先级与任务拆分 |
| `assets/image/stream/desc.png` | 直播间“课程介绍”入口图标 |
| `assets/image/stream/luckBagbtnIcon.png` | 直播奖励入口图标 |
| `static/lite-chat.js` | 腾讯 LiteChat 静态产物 / vendor 脚本 |

## 4. 静态扫描无使用项

> 2026-04-06 已清理以下文件：
> - `components/popup/JPopupNoticeNew/type.ts`
> - `components/store/StorePopup/components/GoodsShelveModal/`
> - `components/store/StorePopup/components/GoodsUpModal/`
> - `components/store/StorePopup/components/IntegralContent.vue`
> - `core/index.ts`
> - `modules/im/core/connection-state-machine.ts`
> - `services/api/comments.ts`
> - `types/index.ts`
> - `utils/` 目录（urlUtils.ts、commonUtils.ts、dateUtils.ts、cache/）
> - `services/api/live.ts` 中未使用的函数（getLiveInfo、getStreamUrl、reportWatchTime、getOnlineCount、checkIn）

### 4.1 方法 / 导出级候选

| 位置 | 当前判断 |
| --- | --- |
| `pages/index/hooks/useLiveInit.ts -> startOnlineCountPolling` | 调用点已注释掉，当前未启用在线人数轮询 |
| `pages/index/hooks/useLiveInit.ts -> fetchOnlineCount` | 仅被 `startOnlineCountPolling` 调用，随着轮询停用而失活 |
| `pages/index/hooks/usePlayerControl.ts -> play` | Hook 对外返回但当前页面链路未解构使用 |
| `pages/index/hooks/usePlayerControl.ts -> pause` | Hook 对外返回但当前页面链路未解构使用 |
| `pages/index/hooks/usePlayerControl.ts -> stop` | Hook 对外返回但当前页面链路未解构使用 |
| `pages/index/hooks/usePlayerControl.ts -> handlePlay` | Hook 对外返回但当前页面链路未解构使用 |
| `pages/index/hooks/usePlayerControl.ts -> handlePause` | Hook 对外返回但当前页面链路未解构使用 |
| `pages/index/hooks/usePlayerControl.ts -> handleError` | Hook 对外返回但当前页面链路未解构使用 |
| `core/service-locator/services.ts -> getMessageDispatcher` | 导出存在，当前无运行时代码调用 |
| `core/service-locator/services.ts -> getTimerManager` | 导出存在，当前无运行时代码调用 |
| `core/utils/env.ts -> isAppEnv` | 仅 `isMiniProgramEnv` 在当前链路被使用，其余环境判断函数未使用 |
| `core/utils/env.ts -> isH5Env` | 同上 |
| `core/utils/env.ts -> isWechatMiniProgram` | 同上 |
| `core/utils/error.ts -> createContextualError` | 导出存在，当前无运行时代码调用 |
| `core/utils/error.ts -> isNetworkError` | 导出存在，当前无运行时代码调用 |
| `hooks/config.ts -> RoomInitStatus` | 枚举已定义，当前无引用 |
| `modules/im/constants/comment.ts -> isCommentMessage` | 导出存在，当前无运行时代码调用 |
| `modules/im/core/service.ts -> createCommentManager` | 工厂函数存在，当前无运行时代码调用 |
| `modules/im/parsers/index.ts -> parseIMMessage` | 新解析器导出存在，当前无运行时代码调用 |
| `modules/player/services/source-selector.ts -> getRecommendedPlayMode` | 导出存在，当前无运行时代码调用 |
| `modules/player/types.ts -> PlayerStreamFormat` | 枚举存在，当前无运行时代码调用 |
| `core/constants/player.ts -> ViewingMode` | 枚举存在，当前无运行时代码调用 |

### 4.2 处理建议

- `useLiveInit` 中在线人数轮询如果近期不恢复，建议下一步连同 `onlineCount` 展示链路一起裁剪。
- `usePlayerControl.ts` 里未使用的方法如果确认不再暴露，可以直接缩减返回面，避免接口持续膨胀。

## 5. 维护建议

- 页面入口逻辑只放在 `pages/check` 和 `pages/index/hooks`，不要把登录补偿、state 解析再散落到组件层。
- 直播详情归一化统一收敛在 `useLiveBootstrap.ts`，避免多个组件各自做状态映射。
- IM 控制消息统一在 `useIMConnect.ts` 和 `useLiveStore.ts` 收口，不要让商品、红包、优惠券组件直接解析原始 IM 载荷。
- 商城相关代码当前仍在持续演进，`components/store/StorePopup/**` 下已有较多未接线文件，新增能力前先确认是否复用现有弹层而不是继续平行增加一套。
