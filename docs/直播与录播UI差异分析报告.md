# 直播与录播 UI 差异分析报告

> 分析时间：2026-04-03
> 分析范围：`JTLive`（直播）vs `S/Demo`（录播）
> 本次结论基于 2026-04-03 当前代码状态重新梳理，已覆盖最近一轮直播 UI 收口改动。

---

## 一、结论摘要

当前直播与录播的 UI 差异，已经不再是“入口样式完全不同、弹窗视觉完全断层”的状态。

直播侧最近一轮已经完成以下收口：

- 主舞台入口统一为一套 `feature-entry` 视觉语言
- 商品弹窗列表卡片已向录播商品列表视觉靠拢
- 优惠券列表卡片已向录播可领取券列表靠拢
- 红包/积分奖励内容结构已向录播奖励展示靠拢
- 答题弹窗的进度区、题卡区、底部提交区已明显向录播收敛

当前真正还需要继续推进的，不是“重做整套弹窗皮肤”，而是以下几类剩余问题：

- 商品购买链路没有统一
- 入口承载方式没有统一
- 直播缺少独立积分入口、订单入口
- 优惠券/红包的营销弹出感和录播仍有差异

另外，`答题奖励弹窗` 不应再被定义为“与录播不一致的问题”，它本质上是直播新增的奖励回显能力。

---

## 二、当前现状梳理

### 2.1 入口区

#### 直播（JTLive）

- 当前入口已不是旧文档里的 `cart-btn / entry-pill / btn-icon-wrapper` 组合。
- 现状是统一的 `feature-entry` 体系。
- 商品、答题、更多、奖励、优惠券、红包都已统一成同一套入口语言。
- 入口仍集中挂在直播主舞台底部右侧区域。

关键文件：

- `src/subPackages/JTLive/components/room/LiveRoomContent/index.vue`
- `src/subPackages/JTLive/components/store/RecommendGoodsCard/index.vue`

#### 录播（S/Demo）

- 仍然是“主内容区内联入口 + fixed 浮动入口”混合模式。
- 商品、答题、更多在内容区内联。
- 优惠券、红包、积分、订单等入口存在 fixed 浮层表达。

关键文件：

- `src/subPackages/S/Demo/views/StreamRoomStyleView/index.vue`
- `src/subPackages/S/Demo/components/CouponBtn/index.vue`
- `src/subPackages/S/Demo/components/CountDownHbBtn/index.vue`

#### 当前判断

- 入口视觉差异：已明显缩小。
- 入口承载方式差异：仍然存在，而且是当前最真实的结构差异之一。

### 2.2 商品系统

#### 直播（JTLive）

- 商品弹窗已经具备录播商品列表页的卡片感、统计概览、价格区和操作区。
- 当前仍是“单弹窗商品列表”模式。
- 点击商品后仍以跳商品详情页、打开购物车等直播现有逻辑为主。

关键文件：

- `src/subPackages/JTLive/components/store/StorePopup/index.vue`

#### 录播（S/Demo）

- 商品弹窗内部是完整的多页流转。
- 已内聚商品列表、商品详情、确认订单、地址列表、编辑地址。
- 头部还包含“我的订单”入口。

关键文件：

- `src/subPackages/S/Demo/views/StreamRoomStyleView/components/StorePopup/index.vue`

#### 当前判断

- 商品列表内容层视觉已经可以认为“基本收口”。
- 真正未统一的是购买链路，不是列表卡片本身。

### 2.3 答题系统

#### 直播（JTLive）

- 已有进度卡、题卡、选项态、底部提交通栏。
- 整体结构已经明显向录播答题内容靠拢。
- 承载方式仍然是直播自己的独立 `van-popup`。

关键文件：

- `src/subPackages/JTLive/components/answer/QuestionsPopup/index.vue`

#### 录播（S/Demo）

- 答题能力主要由 `CourseQuestionsWrapper` 承载。
- `QuestionsPopup` 更偏壳层组件，底部按钮通过 slot 注入。

关键文件：

- `src/subPackages/S/Demo/views/StreamRoomStyleView/components/QuestionsPopup/index.vue`
- `src/subPackages/S/Demo/components/CourseQuestionsWrapper/index.vue`

#### 当前判断

- 答题 UI 已基本收口。
- 剩余差异主要是组件承载方式和结构分层，不是明显的视觉断层。

### 2.4 答题奖励

#### 直播（JTLive）

- 存在独立答题奖励弹窗。
- 支持红包、积分、连续答题积分、用户信息卡片、到账提示等回显。

关键文件：

- `src/subPackages/JTLive/components/reward/AnswerRewardPopup/index.vue`

#### 录播（S/Demo）

- 没有独立的答题奖励弹窗。
- 奖励结果主要仍依附在答题流程本身。

#### 当前判断

- 这不是一个需要“消除差异”的问题。
- 应标记为直播新增能力。

### 2.5 优惠券系统

#### 直播（JTLive）

- 优惠券列表卡片已向录播列表样式靠拢。
- 仍然放在直播统一的底部 `van-popup` 体系中。

关键文件：

- `src/subPackages/JTLive/components/marketing/CouponPopup/index.vue`

#### 录播（S/Demo）

- 有 fixed 优惠券入口。
- 同时存在更强的营销弹层表达，包括主题背景、独立视觉氛围。

关键文件：

- `src/subPackages/S/Demo/components/CouponBtn/index.vue`

#### 当前判断

- 内容卡片层已可复用或低成本复制适配。
- 剩余差异主要在入口承载方式和营销氛围。

### 2.6 红包 / 积分奖励系统

#### 直播（JTLive）

- 红包弹窗内容结构已经向录播奖励回显靠拢。
- 已支持红包、积分、连续完播积分等组合展示。
- 仍然使用直播统一的 `van-popup + grabber + 顶部关闭文案` 体系。

关键文件：

- `src/subPackages/JTLive/components/marketing/RedPacketPopup/index.vue`
- `src/subPackages/JTLive/pages/index/hooks/useLiveRedPacket.ts`

#### 录播（S/Demo）

- 存在红包、积分、订单等 fixed 入口。
- 奖励展示更偏 `overlay + 背景图 + 底部关闭按钮/图标` 的营销弹层风格。

关键文件：

- `src/subPackages/S/Demo/components/CountDownHbBtn/index.vue`

#### 当前判断

- 奖励内容层已经接近。
- 剩余差异主要在承载容器、入口体系和营销表现。

---

## 三、已收口项

以下内容不建议再按“严重 UI 差异”处理：

| 模块 | 当前状态 | 说明 |
| --- | --- | --- |
| 入口视觉语言 | 已收口 | 直播已统一为 `feature-entry`，不再是旧文档中的旧入口结构 |
| 商品列表视觉 | 已收口 | 直播商品弹窗的列表卡片、价格区、操作区已接近录播 |
| 优惠券列表内容 | 已收口 | 券面卡片和领取态已基本可参考录播样式 |
| 红包奖励内容 | 已收口 | 奖励组合展示能力和录播已经接近 |
| 答题弹窗视觉 | 已基本收口 | 剩余差异主要是壳层承载方式 |
| 答题奖励回显 | 不作为差异问题 | 属于直播新增能力，不应反向削弱 |

---

## 四、剩余问题清单

### P1：商品购买链路未统一

现状：

- 直播商品弹窗仍是商品列表壳。
- 录播商品弹窗内部已覆盖商品详情、确认订单、地址管理、订单入口。

影响：

- 直播和录播在“从入口进入后能完成什么”这一层仍不是同一套体验。
- 这是目前最核心的真实差异。

建议：

- 后续统一应优先考虑“弹窗内购买链路”是否需要下沉到直播分包。
- 如果复用录播分包内容，按当前项目约束应复制到 `JTLive` 分包，不直接跨分包引用。

### P1：入口承载方式未统一

现状：

- 直播所有业务入口基本都挂在底部右侧区域。
- 录播仍保留 fixed 浮动入口体系，尤其是优惠券、红包、积分、订单。

影响：

- 两端虽然图标样式已接近，但用户感知的入口分布规则仍不一致。

建议：

- 先统一策略，再统一样式。
- 二选一即可：
  1. 录播向直播收敛，减少 fixed 浮层。
  2. 直播补回部分 fixed 营销入口。

### P2：直播缺少独立积分入口

现状：

- 当前直播积分主要在奖励弹窗内展示。
- 录播存在独立积分入口表达。

影响：

- 积分权益的可见性低于录播。

建议：

- 若后续要统一入口矩阵，积分入口应纳入直播入口层统一设计。

### P2：直播缺少订单入口

现状：

- 录播有明确订单入口。
- 直播当前没有对应入口。

影响：

- 商品链路闭环表达不完整。

建议：

- 如果商品链路要继续对齐，订单入口需要一起补齐。

### P2：优惠券 / 红包营销弹层氛围仍未统一

现状：

- 直播更偏统一业务弹窗体系。
- 录播更偏主题背景图、强营销感浮层。

影响：

- 内容信息已接近，但视觉情绪和促销感仍不一致。

建议：

- 如果目标是“UI 统一”，这一项应该在商品链路之后处理。
- 如果目标是“低成本统一”，可以保留直播统一弹窗体系，仅继续对齐内容区和按钮视觉。

### P3：答题弹窗承载方式不同

现状：

- 直播是完整独立弹窗实现。
- 录播是 `QuestionsPopup + CourseQuestionsWrapper + slot footer` 组合。

影响：

- 主要影响代码组织，不是强用户感知问题。

建议：

- 不建议为这项单独做重构。
- 后续只在题卡内容和底部操作区继续收敛即可。

---

## 五、弹窗复用判断

按当前项目约束，“复用”需要分两类看：

- 如果内容来自录播分包：复制到直播分包使用，不直接跨分包引用。
- 如果内容本身是全局公共层：可以直接共用。

结合当前代码状态，结论如下：

| 模块 | 是否适合复用录播内容 | 当前判断 |
| --- | --- | --- |
| 商品弹窗内容 | 部分适合 | 商品列表卡片、头部信息、价格区可借鉴；完整购买多页链路不能直接平移，需要直播侧补状态和路由流转 |
| 优惠券弹窗内容 | 适合 | 列表卡片内容层可以直接复制思路，小调整即可适配直播统一弹窗壳 |
| 答题弹窗内容 | 适合 | 题卡内容区、进度区、底部结构可复用思路；壳层仍需保持直播自己的弹窗承载 |
| 红包 / 积分弹窗内容 | 适合 | 奖励组合展示逻辑和内容排布可复用；入口与容器仍需按直播方式适配 |
| 答题奖励弹窗 | 不适合直接对齐录播 | 录播没有同等组件，直播应保留自己的奖励回显能力 |

结论：

- 商品、优惠券、答题、红包、积分等“内容层”大多都可以复用录播设计，或者做小幅调整后复制到直播分包。
- 真正不能直接照搬的是“入口承载方式”和“商品多页交易链路”。

---

## 六、建议优先级

建议按以下顺序推进：

1. 先统一商品链路能力边界
2. 再统一入口承载策略
3. 然后补齐积分入口、订单入口
4. 最后再处理优惠券 / 红包营销氛围的视觉强化

不建议继续投入较多成本的项：

- 单独为了“答题弹窗壳层结构”做重构
- 为了追平录播而削弱直播已有的答题奖励能力

---

## 七、实施拆分建议

### 7.1 推荐统一策略

推荐继续以直播当前架构为主，统一思路如下：

1. 保留直播现有 `feature-entry + 统一 van-popup` 的主框架
2. 优先复制录播“内容层”和“交易链路层”到直播分包
3. 不建议把直播重新拆回录播当前那套 fixed 浮层混合入口形态

推荐原因：

- 直播当前入口视觉已经完成一轮收口，再改回录播旧入口分布，收益不高
- 直播已有统一页面上下文，继续沿用改造成本更低
- 录播里真正值得迁移的是商品链路、券列表内容、奖励内容，不是 fixed 布局本身

### 7.2 分阶段任务清单

#### 第一阶段：商品链路统一

目标：

- 把当前“商品列表弹窗”升级为“商品购买链路弹窗”

建议任务：

1. 在直播分包补一套商品弹窗内部页状态机
2. 复制录播商品链路页面到直播分包
3. 先对齐商品详情、确认订单、地址列表、编辑地址
4. 同步补齐订单入口
5. 保留当前“跳商品详情页 / 打开购物车”逻辑作为过渡兜底

建议参考来源：

- `src/subPackages/S/Demo/views/StreamRoomStyleView/components/StorePopup/index.vue`
- `src/subPackages/S/Demo/views/StreamRoomStyleView/components/StorePopup/Pages/*`

建议落点：

- `src/subPackages/JTLive/components/store/StorePopup/index.vue`
- `src/subPackages/JTLive/components/store/StorePopup/pages/*`
- `src/subPackages/JTLive/components/store/StorePopup/types.ts`

#### 第二阶段：入口矩阵统一

目标：

- 补齐直播缺失入口，并统一入口出现规则

建议任务：

1. 在直播入口层补齐积分入口
2. 在直播入口层补齐订单入口
3. 统一商品、答题、更多、奖励、优惠券、红包、积分、订单的显隐规则
4. 决定是否保留录播 fixed 营销入口，仅保留一种入口分布策略

建议优先实现：

- 主入口仍放在 `LiveRoomContent`
- fixed 营销入口作为次优先方案，除非产品明确要求同步录播浮层布局

#### 第三阶段：营销弹层氛围统一

目标：

- 在不破坏直播统一弹窗体系的前提下，进一步向录播营销感靠拢

建议任务：

1. 优惠券弹窗增加更强的主题头图或主视觉区
2. 红包 / 积分奖励弹窗进一步靠拢录播背景图表达
3. 统一关闭动作、按钮文案、奖励说明区层次
4. 只调整壳层和视觉，不重做已稳定的奖励内容逻辑

#### 第四阶段：非优先项维持现状

以下内容建议暂不作为专项改造：

- 为答题弹窗壳层结构单独重构
- 让直播去掉答题奖励弹窗以追平录播
- 为了统一而打散直播当前的页面上下文能力

### 7.3 分包复制边界

本项目下，“复用”统一按以下规则执行：

| 来源位置 | 处理方式 | 说明 |
| --- | --- | --- |
| `src/subPackages/S/...` | 复制到 `src/subPackages/JTLive/...` | 录播分包内容不能直接跨分包引用 |
| 全局公共资源 | 可直接共用 | 例如已被多模块共用的公共组件、静态资源、工具函数 |
| 录播专属 hooks / types / 组件壳层 | 优先复制后适配 | 尤其是依赖录播上下文的逻辑，不建议直播直接耦合 |

推荐复制的内容：

- 商品链路页：`StorePopup/Pages/*`
- 商品链路类型和页状态管理
- 答题内容区结构：`CourseQuestionsWrapper` 的题卡组织方式
- 优惠券列表卡片和状态文案逻辑
- 红包 / 积分组合奖励内容排布

不建议直接照搬的内容：

- 录播 fixed 入口布局
- 依赖录播页面状态的 hooks 装配方式
- 录播没有对应能力的模块，例如直播独立答题奖励弹窗

### 7.4 可直接开工的任务包

如果按当前优先级马上开始开发，建议拆成以下任务包：

#### 任务包 A：直播商品弹窗升级

- 目标：补齐商品详情、确认订单、地址管理、订单入口
- 风险：中
- 收益：最高

#### 任务包 B：直播入口矩阵补齐

- 目标：补积分入口、订单入口，统一入口显隐
- 风险：低
- 收益：高

#### 任务包 C：优惠券 / 红包营销视觉增强

- 目标：继续向录播营销表现靠拢
- 风险：低
- 收益：中

#### 任务包 D：答题内容层微调

- 目标：仅补细节，不重构壳层
- 风险：低
- 收益：中低

---

## 八、相关文件索引

### 直播（JTLive）

- `src/subPackages/JTLive/components/room/LiveRoomContent/index.vue`
- `src/subPackages/JTLive/components/store/RecommendGoodsCard/index.vue`
- `src/subPackages/JTLive/components/store/StorePopup/index.vue`
- `src/subPackages/JTLive/components/marketing/CouponPopup/index.vue`
- `src/subPackages/JTLive/components/marketing/RedPacketPopup/index.vue`
- `src/subPackages/JTLive/components/answer/QuestionsPopup/index.vue`
- `src/subPackages/JTLive/components/reward/AnswerRewardPopup/index.vue`
- `src/subPackages/JTLive/pages/index/hooks/useLiveRedPacket.ts`

### 录播（S/Demo）

- `src/subPackages/S/Demo/views/StreamRoomStyleView/index.vue`
- `src/subPackages/S/Demo/views/StreamRoomStyleView/components/StorePopup/index.vue`
- `src/subPackages/S/Demo/views/StreamRoomStyleView/components/QuestionsPopup/index.vue`
- `src/subPackages/S/Demo/components/CouponBtn/index.vue`
- `src/subPackages/S/Demo/components/CountDownHbBtn/index.vue`
- `src/subPackages/S/Demo/components/CourseQuestionsWrapper/index.vue`

---

**文档版本**：v2.0
**最后更新**：2026-04-03
**维护说明**：本版本用于反映直播 UI 第一轮收口后的真实剩余差异，不再保留已过时的旧结构描述。
