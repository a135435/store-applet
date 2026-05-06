# JTLive 与录播直播模式对比文档

> 最后更新: 2026-04-05

## 对比范围

本次对齐基线不是 `JCoursePanel`，而是录播直播模式页面：

- `src/subPackages/S/Demo/views/StreamRoomStyleView/index.vue`
- `src/subPackages/S/Demo/views/StreamRoomStyleView/style/index.less`

JTLive 对照文件：

- `src/subPackages/JTLive/components/room/LiveRoomContent/index.vue`

补充说明：

- 录播直播模式里的 `ComplainBtn` 不在 `StreamRoomStyleView/index.vue` 内部，而是挂在 `src/subPackages/S/Demo/index.vue`。
- 因此，`反馈按钮` 属于“直播间外围入口对齐”，不属于 `StreamRoomStyleView` 页面主体骨架本身。

## 总体结论

`JTLive` 当前已经对齐了录播直播模式的几个核心方向：播放器全屏承载、底部评论区、底部输入区、右侧功能入口、更多/简介/答题弹层拆分。

其中，答题模块最近一轮已经进一步对齐到 `S/Demo` 的触发语义：

- 进入页面时，不再因为“当前已满足可答条件”而自动弹出答题弹窗。
- 仅在播放结束时自动打开一次答题弹窗。
- 手动点击右侧答题入口仍然保留。

但两边还没有完全同构，当前差异主要集中在三类：

1. `JTLive` 额外承担了初始化 loading、异常态、权限态的统一弹窗编排。
2. `JTLive` 右侧功能区已经从录播的“36px 中性圆按钮”演进成“分组式功能 dock + 渐变气泡按钮”。
3. `JTLive` 的红包、积分、完播奖励虽然视觉已向录播靠拢，但底层链路仍是 JTLive 自有实现，不是直接复用录播组件。

## 结构对比

| 维度 | 录播直播模式 | JTLive 当前实现 | 结论 |
| --- | --- | --- | --- |
| 根容器 | `course-wrapper stream`，播放器直接挂在页面根层 | `course-wrapper stream`，播放器额外包在 `room-stage__player` 绝对定位层 | 结构接近，JTLive 多了一层舞台封装 |
| 底部内容层 | `content-wrapper` 绝对定位，底部 `22px`，高度 `40%` | `content-wrapper` 绝对定位，底部 `22px`，高度 `40%` | 这一层已基本对齐 |
| 评论区 | 上半区左侧 `CourseCommentWrapper`，宽度 `calc(100% - 88px)` | `CommentList` 放在 `comment-area`，宽度同样预留右侧操作区 | 版式接近，组件实现不同 |
| 输入区 | 底部单行输入 + 右侧功能入口混排 | 底部输入区与右侧功能区拆成 `footer-wrapper + action-dock` | JTLive 更模块化，但视觉组织和录播不完全一致 |
| 功能入口 | `Answer + Cart` 一组，`More + CountDownHbBtn + CouponBtn` 一组 | `商品/答题` 一行，`更多/红包/完播奖励/优惠券` 一行 | 功能布局仍有重排 |
| 更多能力 | `MorePopup` 二次分发到 `DescPopup` / share | JTLive 自己的 `more-sheet` + `DescPopup` | 交互意图一致，弹层实现不同 |
| 营销弹层 | 红包、积分、完播奖励大量依赖 `CountDownHbBtn` | 红包、积分、完播奖励拆到独立 popup | JTLive 业务拆分更细，但离录播统一奖励模型更远 |
| 状态页 | `StreamRoomStyleView` 本身不承担统一异常态层 | `LiveRoomContent` 内置 loading placeholder + 状态弹窗 | 这是最明显的结构差异之一 |

## 样式对比

### 1. 页面主舞台

录播直播模式在 `style/index.less` 中的关键样式：

- `.content-wrapper`：绝对定位、`bottom: 12px`，直播模式页内又在模板上覆写为 `bottom: 22px`
- `.btn-icon-wrapper`：`36px * 36px`，`rgba(102,102,102,0.3)`，圆形中性背景
- `.btn-wrapper`：底部按钮容器，白底、带安全区 padding

JTLive 对应样式：

- `.content-wrapper`：绝对定位、`bottom: 22px`、`height: 40%`
- `.footer-wrapper`：底部输入承载层
- `.action-dock` / `.action-row`：右侧功能分组
- `.feature-entry__bubble`：`72rpx * 72rpx`，按功能类别使用不同渐变背景

结论：

- `content-wrapper` 这一层已经对齐到录播直播模式。
- 真正未对齐的是按钮视觉语言。录播是统一的灰色圆按钮，JTLive 当前是按业务类型区分的彩色按钮。

### 2. 评论区与输入区

录播直播模式：

- 评论区在上层容器内部直接和右侧功能入口并排。
- 输入区放在底部，按钮区跟输入框属于同一视觉分组。

JTLive：

- 评论区放在 `content-main`。
- 输入区和功能入口被拆成 `footer-wrapper` 与 `action-dock` 两层。
- 当输入框进入非预览态时，JTLive 会隐藏右侧功能组。

结论：

- 信息层级和录播相似，但 JTLive 的交互状态更复杂。
- 如果后续要“看起来更像录播直播模式”，优先级最高的是把 `footer-wrapper` 和 `action-dock` 的视觉关系拉回到录播的单层混排风格。

### 3. 右侧功能入口

录播直播模式页面主体里的入口顺序：

1. `答题`
2. `购物车`
3. `更多`
4. `完播奖励/红包/积分`
5. `优惠券`

JTLive 当前入口顺序：

1. `商品`
2. `答题`
3. `更多`
4. `红包/积分`
5. `完播奖励`
6. `优惠券`

补充说明：

- `更多` 面板内已承载 `分享 / 简介 / 积分 / 订单`。

差异点：

- JTLive 把 `商品` 入口上提成独立行，并支持推荐商品卡跟随。
- JTLive 单独抽出 `完播奖励`，而录播直播模式更多是通过 `CountDownHbBtn` 聚合红包、积分、完播奖励。
- JTLive 的 `更多` 入口承载“分享 / 简介 / 积分 / 订单”面板，不再直接复用录播的 `MorePopup`。

## 业务能力对比

### 1. 答题

相同点：

- 两边都是独立弹层，不是 tabs 内嵌。
- 两边入口都在直播模式底部右侧功能区。
- 两边都保留手动点击入口打开答题弹窗。
- 两边当前都采用“播放结束时自动弹出答题弹窗，进入页面不主动弹”的触发策略。

不同点：

- 录播直播模式直接复用 `StreamRoomStyleView/components/QuestionsPopup`。
- JTLive 通过 `JTLive/components/answer/QuestionsPopup` 承接直播页上下文。
- JTLive 的底部提交区和提示文案已经内聚在答题弹窗组件内部；录播仍然是 `QuestionsPopup + slot footer` 组合。
- JTLive 仍然保留独立的答题结果弹层与答题奖励弹层，这部分不是 `S/Demo` 的同构实现。

结论：

- 答题触发时机已经完成一轮对齐，当前剩余差异主要是弹窗壳层组织方式和答题结果回显链路，不属于当前最主要差异项。

实现落点：

- `src/subPackages/S/Demo/views/StreamRoomStyleView/index.vue`：录播直播模式基线，在播放停止事件里触发答题弹窗。
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomFeatures.ts`：JTLive 取消“进入页面按可答状态自动弹题”，改为统一暴露 `handleAnswerPlaybackEnded()`，仅在播放结束时尝试打开答题弹窗。
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPage.ts`：JTLive 在 `handleEnded()` 以及播放器 `statechange code === 2004` 两条结束链路上转调 `handleAnswerPlaybackEnded()`，避免不同播放器事件源下行为不一致。

### 2. 红包、积分、完播奖励

录播直播模式：

- `CountDownHbBtn` 统一承接红包、积分、连续完播奖励、倒计时展示和领取弹层。
- 奖励入口位置、样式、文案和弹层高度由同一条业务链控制。

JTLive：

- 红包：`RedPacketPopup`
- 积分：`PointsNotice`
- 完播奖励：`RedPacketPopup`（已合并原 CompletionRewardPopup 功能）

结论：

- 视觉上已经开始靠近录播。
- 但机制上仍不是录播的“统一奖励入口”，而是多个分离业务入口。
- 这也是为什么 JTLive 现在看起来更像“多个独立功能叠加”，而不是录播直播模式的“单一奖励体系”。

### 3. 反馈按钮

录播直播模式主体页面：

- `StreamRoomStyleView/index.vue` 本身不挂 `ComplainBtn`。

录播直播总页面：

- `S/Demo/index.vue` 统一挂载 `ComplainBtn`。

JTLive：

- `FeedbackButton` 直接挂在 `LiveRoomContent` 内。

结论：

- 如果只对齐 `StreamRoomStyleView/index.vue`，反馈按钮不是页面主体必须对齐项。
- 如果对齐整个录播直播房间体验，反馈按钮仍然需要保留，但应按外围浮层入口来理解，而不是主内容骨架的一部分。

## 当前最值得继续对齐的点

如果目标是“让 JTLive 更像录播直播模式”，优先建议按下面顺序处理：

1. 先把右侧功能按钮的视觉语言对齐到录播的 `36px` 中性圆按钮体系。
2. 再把 `footer-wrapper + action-dock` 的双层结构，压回到更接近录播的单层底部混排结构。
3. 最后再决定是否把 `红包/积分/完播奖励` 收敛成一个更接近 `CountDownHbBtn` 的统一入口模型。

## 不建议直接复用的部分

- 不建议把 `StreamRoomStyleView/index.vue` 整页直接搬进 JTLive。
- 不建议直接复用录播的 `CountDownHbBtn` 作为 JTLive 奖励核心组件。
- 不建议直接把 `ComplainBtn` 内部依赖照搬到 JTLive。

原因很简单：

- JTLive 已经有自己的页面上下文和直播状态编排。
- 录播直播模式很多实现默认依赖 `S/Demo` 的缓存、倒计时链路和课程数据结构。
- 直接复用会增加耦合，后续维护成本更高。
