# JTLive 直播间功能分段任务跟踪

> **创建日期**: 2026-04-02
> **适用模块**: `src/subPackages/JTLive`
> **参考文档**:
> - `docs/录播观看功能/01-概览文档.md`
> - `docs/exam-live-analysis/01-architecture.md`
> **参考实现**:
> - `src/subPackages/S/Demo/views/StreamRoomStyleView/index.vue`
> - `src/hooks/S/useExamDeatil.ts`
> - `src/subPackages/S/Demo/components/CourseCommentWrapper/`
> - `src/subPackages/S/Demo/views/StreamRoomStyleView/components/StorePopup/`

---

## 1. 文档目标

本文档不再重复解释直播/录播业务背景，而是用于把 JTLive 直播间剩余能力拆成可连续推进的实施阶段，并明确：

- 当前已完成到什么程度
- 每个阶段的目标边界是什么
- 每个阶段应该改哪些文件
- 每个阶段依赖哪些接口与配置
- 每个阶段的完成验收口径是什么

后续实现必须遵循两个约束：

1. `src/subPackages/JTLive/pages/index/index.vue` 继续保持页面壳，不回填复杂业务逻辑。
2. UI 行为优先下沉到 `hooks / components / modules`，避免单页堆逻辑。

---

## 2. 当前基线

### 2.1 已完成

- `src/subPackages/JTLive/pages/index/index.vue`
  - 已收敛为页面壳，只负责挂载 `LiveRoomContent` 与提供页面级 context。
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPage.ts`
  - 已收敛为页面总装配入口，只负责拼装初始化、页面会话、页面展示态与房间特性装配。
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomUI.ts`
  - 已承接播放器展示态、评论输入态、状态文案等页面 UI 逻辑。
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPageSession.ts`
  - 已承接页面参数解析、重试、分享和卸载清理触发。
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomFeatures.ts`
  - 已统一承接商品、领券、红包、积分提示、答题、完播奖励等房间附属能力装配。
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext.ts`
  - 已提供直播页页面级 context，供播放器、评论区和弹层组件直接消费。
- `src/subPackages/JTLive/components/room/LiveRoomContent/index.vue`
  - 已按 `StreamRoomStyleView` 完成直播间基础风格复刻，并收敛为布局容器，不再承担大批业务 props 中转。
- 配置驱动 UI 已接通：
  - `enableComment`
  - 禁言 / 发言权限
  - `frontSupportShareTop`
  - `displayCourseDetail`

### 2.2 当前未完成

以下能力现在仍然还有残留待补项，尚未形成完整闭环：

- 评论增强能力（评论管理入口权限待补）
- 商品购买链路（当前购买动作仍为 toast 占位）

### 2.3 当前实现原则

- 页面私有组件允许直接消费页面级 context，不再为了兼容旧上下文保留中转桥。
- 先补“可见入口 + 状态驱动 + 空态/禁用态”，再接业务弹窗和接口。
- 优先复用现有 S 端数据口径，避免 JTLive 自造字段。

---

## 3. 功能总表

| 功能域 | 当前状态 | 优先级 | 主要依赖 | 实现入口 |
|--------|----------|--------|----------|----------|
| 评论 | 已完成基础版 | P0 | IM、禁言、评论配置 | 右下输入栏、左侧评论区 |
| 简介 | 已完成基础版 | P0 | `shareName`、`shareDesc` | 更多面板 |
| 分享 | 已完成基础版 | P0 | 分享路径、分享标题、分享图 | 更多面板 |
| 商品 | 已完成基础版 | P1 | 商品配置、商品列表、购买链路 | 右侧购物车 |
| 答题 | 已完成基础版 | P1 | 答题列表、答题状态、答题弹窗 | 右侧答题按钮 |
| 完播奖励 | 已完成基础版 | P1 | 完播状态、奖励数据 | 右侧奖励入口 |
| 优惠券 | 已完成基础版 | P2 | 优惠券活动数据 | 右侧优惠券入口 |
| 红包 | 已完成基础版 | P2 | 红包倒计时、红包状态 | 活动按钮区 / 浮层 |
| 积分 | 已完成基础版 | P2 | 积分通知、积分接口 | 轻量积分提示 |

---

## 4. 分段实施计划

## 阶段 0: 基线收口与骨架稳定

### 目标

把“直播间风格视图”稳定为可承载后续业务的统一外壳，避免后续每接一个功能就再改页面结构。

### 当前状态

- [x] 页面壳已收敛
- [x] 配置驱动 UI 已接通评论 / 更多面板显隐
- [x] 直播间成功态布局已参考 `StreamRoomStyleView`
- [x] 页面装配已拆分为 `useLiveRoomPageSession / useLiveRoomUI / useLiveRoomFeatures`
- [x] 页面、播放器、评论区与弹层组件已统一切到页面级 context 读取

### 本阶段后续补充项

- [ ] 整理 `LiveRoomContent` 中占位入口事件，统一收敛为 action 分发函数
- [ ] 为“更多面板 / 商品 / 答题 / 营销入口”建立统一的展示状态容器
- [ ] 抽离直播间 action 定义，避免组件内散落硬编码文案

### 目标文件

- `src/subPackages/JTLive/components/room/LiveRoomContent/index.vue`
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPage.ts`
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPageSession.ts`
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomUI.ts`
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomFeatures.ts`
- 建议新增：
  - `src/subPackages/JTLive/components/room/LiveRoomContent/types.ts`
  - `src/subPackages/JTLive/components/room/LiveRoomContent/hooks/useRoomActions.ts`

### 验收标准

- 页面壳不新增业务判断
- 所有入口点击都统一从 hook 或 action 层分发
- 组件 props 只承载展示态和事件，不直接承载复杂业务实体

---

## 阶段 1: 评论 + 简介 + 分享

### 目标

先打通低耦合但用户感知明显的三项能力：

- 评论
- 简介
- 分享

这样可以在不依赖商城和营销系统的前提下，先把直播间的基础互动闭环补齐。

### 1.1 评论

#### 当前状态

- 评论列表组件已挂载
- 评论发送链路已有基础能力
- 已支持：
  - 登录判断
  - 禁言判断
  - 发言权限判断
  - 评论开关判断

#### 待办

- [x] 核对 `CommentList` 已消费 IM store 中的评论池
- [x] 评论区补“暂无评论”状态
- [x] 发送按钮接入评论最大字数校验
- [x] 评论发送频率提示文案沿用当前发送链路与 toast 口径
- [ ] 管理动作先补 UI 能力边界：
  - 删除评论入口
  - 禁言入口
  - 踢出入口
- [ ] 若暂不实现管理动作，至少建立事件出口和权限隐藏逻辑

#### 涉及文件

- `src/subPackages/JTLive/components/comment/CommentList/index.vue`
- `src/subPackages/JTLive/modules/im/legacy/useIMComment.ts`
- `src/subPackages/JTLive/modules/im/hooks/useComment.ts`
- `src/subPackages/JTLive/modules/im/stores/comment.ts`
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPage.ts`

#### 验收

- 评论关闭时评论区和输入栏均不展示
- 禁言、未登录、无权限三类状态占位文案准确
- 发送成功后列表能感知新增消息
- 发送频控和失败提示有统一 toast 文案

### 1.2 简介

#### 目标

把更多面板里的“简介”从占位入口改为真实弹窗，内容口径对齐 `shareName + shareDesc`。

#### 待办

- [x] 新建简介弹窗组件
- [x] 支持标题来自 `shareName`
- [x] 支持内容来自 `shareDesc`
- [x] 支持富文本或纯文本降级显示
- [x] 处理空简介兜底

#### 涉及文件

- `src/subPackages/JTLive/components/room/LiveRoomContent/index.vue`
- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPage.ts`
- 建议新增：
  - `src/subPackages/JTLive/components/room/DescPopup/index.vue`

#### 验收

- `displayCourseDetail = 0` 时完全无入口
- `displayCourseDetail = 1` 时可打开弹窗
- 弹窗标题与 `shareName` 一致
- 空内容时不报错，有明确空态

### 1.3 分享

#### 目标

把更多面板里的“分享”从 toast 占位改为真实分享触发路径。

#### 待办

- [x] 统一分享数据来源：
  - 标题
  - 路径
  - 封面图
- [x] 明确小程序场景下分享触发方式：
  - 页面右上角原生分享
  - 组件内 `open-type="share"` 入口
- [ ] 需要时复用现有 `ShareTipsModal` 或新增 JTLive 版引导
- [x] 把 `frontSupportShareTop` 与组件内分享入口保持一致

#### 涉及文件

- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPage.ts`
- `src/subPackages/JTLive/components/room/LiveRoomContent/index.vue`
- 可参考：
  - `src/hooks/useShare.ts`
  - `src/components/ShareTipsModal/index.vue`

#### 验收

- `frontSupportShareTop = 0` 时不展示分享入口
- `frontSupportShareTop = 1` 时入口可见且可触发分享引导
- 页面 `onShareAppMessage` 与组件入口文案一致

---

## 阶段 2: 商品体系

### 目标

对齐 `StreamRoomStyleView` 中商品入口、商品弹窗、购物车展示的基础能力，但本阶段先不追求完整商城闭环，优先完成：

- 商品入口展示
- 商品列表 / 弹窗
- 选品状态同步

### 当前状态

- [x] 已从直播详情补齐商品相关配置字段
  - `productSwitch`
  - `productPosition`
  - `productShowTime`
- [x] 已建立商品入口显隐与左右位置控制
- [x] 已新增商品弹窗容器
- [x] 已补商品接口与 DTO
- [x] 已补商品列表最小闭环
  - 加载态
  - 空态
  - 失败态
  - 商品点击事件出口
- [ ] 购买、地址、SKU 选择仍拆到后续阶段

### 复用参考

- `src/subPackages/S/Demo/views/StreamRoomStyleView/components/StorePopup/`
- `src/services/api/S/product.ts`
- `src/hooks/S/useExamDeatil.ts`

### 建议新增

- `src/subPackages/JTLive/components/store/StorePopup/index.vue`
- `src/subPackages/JTLive/pages/index/hooks/useLiveStore.ts`
- `src/subPackages/JTLive/services/api/product.ts`
- `src/subPackages/JTLive/types/product.ts`

### 验收

- 商品关闭时右侧购物车不展示
- 商品开启时可打开商品面板
- 商品面板有加载、空态、失败态
- 页面结构不因商品逻辑变复杂

### 本阶段已完成基础版

- `useLiveBootstrap` 已补商品配置字段解析
- `useLiveStore` 已承接商品入口、弹窗状态和列表请求
- `LiveRoomContent` 已接入购物车入口与商品弹窗
- `StorePopup` 已具备接近参考实现的基础商品列表 UI
- 商品购买链路仍保持入口占位，避免在本阶段引入商城复杂度

---

## 阶段 3: 答题 + 完播奖励

### 目标

把学习行为主链路补上，包括：

- 答题入口
- 答题弹窗
- 答题状态
- 完播奖励触发

这是直播间区别于普通视频页的关键业务能力，复杂度高于评论和简介，因此独立成段。

### 3.1 答题

#### 当前状态

- [x] 直播详情中已补齐题目和答题配置字段
- [x] 已建立答题状态 hook
- [x] 已接入可答题判断：
  - 课程状态
  - 用户权限
  - 是否已达到观看门槛
  - 答题次数 / 轮次
- [x] 已实现答题入口徽标与状态提示
- [x] 已实现答题弹窗与提交流程
- [x] 已补答题成功后的积分 / 红包统一反馈

#### 参考

- `src/subPackages/S/Demo/hooks/useAnswerStatus.ts`
- `src/hooks/S/useExamDeatil.ts`

### 3.2 完播奖励

#### 当前状态

- [x] 已明确完播判定规则，并与 `useLiveWatchProgress` 打通
- [x] 已在完播后拉取奖励信息
- [x] 奖励入口已改为真实状态：
  - 未完成
  - 可查看奖励
  - 已奖励
- [x] 已实现完播奖励弹窗 / 提示反馈
- [x] 已补商城积分开关控制，避免在未开启积分场景下展示入口

#### 涉及文件

- `src/subPackages/JTLive/pages/index/hooks/useLiveWatchProgress.ts`
- 建议新增：
  - `src/subPackages/JTLive/pages/index/hooks/useLiveAnswer.ts`
  - `src/subPackages/JTLive/pages/index/hooks/useCompletionReward.ts`
  - `src/subPackages/JTLive/components/answer/QuestionsPopup/index.vue`
  - `src/subPackages/JTLive/components/reward/CompletionRewardPopup/index.vue`

### 验收

- 不可答题状态有明确文案或禁用态
- 可答题时按钮状态正确
- 完播奖励入口不再是静态按钮
- 奖励领取状态可回显

### 本阶段已完成基础版

- `useLiveBootstrap` 已补齐题目、答题状态与商城积分开关字段解析
- `useLiveAnswer` 已承接答题入口状态、观看门槛、次数判断与提交流程
- `QuestionsPopup` 已落地基础答题弹窗 UI 与选项状态同步
- `useCompletionReward` 已承接完播状态、奖励拉取、弹窗展示与入口显隐
- `CompletionRewardPopup` 已具备完播奖励结果回显能力

---

## 阶段 4: 优惠券 + 红包 + 积分

### 目标

把营销激励能力集中一段实现，避免早期把业务拆得过碎。

### 4.1 优惠券

- [x] 明确直播间优惠券入口配置字段
- [x] 新建优惠券弹窗
- [x] 拉取优惠券列表
- [x] 领取成功回写入口状态

### 4.2 红包

- [x] 明确红包当前可先基于 `hbCountdown` 独立闭环，不依赖“活动节目”推送机制
- [x] 建立红包按钮 / 倒计时 / 自动弹出规则
- [x] 红包领取结果提示

### 4.3 积分

- [x] 明确积分是否由答题 / 完播 / 红包等行为触发
- [x] 统一积分通知组件
- [x] 与答题奖励、完播奖励做反馈整合，避免重复弹窗

### 参考

- `docs/录播观看功能/06-营销激励系统.md`
- `src/subPackages/S/Demo/hooks/useActivityProgram.ts`
- `src/subPackages/S/Demo/hooks/useLuckBag.ts`
- `src/subPackages/S/components/JPointsNotice/` 或同类积分通知组件

### 建议新增

- `src/subPackages/JTLive/pages/index/hooks/useLiveMarketing.ts`
- `src/subPackages/JTLive/components/marketing/CouponPopup/index.vue`
- `src/subPackages/JTLive/components/marketing/RedPacketPopup/index.vue`
- `src/subPackages/JTLive/components/marketing/PointsNotice/index.vue`

### 验收

- 营销入口只在有配置时显示
- 领取结果有可回显状态
- 多种奖励提示不互相打架

---

## 阶段 5: 联调、稳定性与权限校验

### 目标

在功能入口都已接上之后，再集中处理跨模块联调问题，避免每阶段都在做重复的“稳定性返工”。

### 待办

- [ ] 统一整理直播详情返回字段的 JTLive 类型定义
- [ ] 核对所有开关字段默认值
- [ ] 统一弹窗层级与互斥关系
- [ ] 校验不同角色：
  - 会员
  - 经销商
  - 管理员 / 助教
  - 主播
- [ ] 校验不同课程状态：
  - 未开始
  - 正常
  - 已结束
  - 无权限
  - 链接过期
  - 被踢出
- [ ] 校验 IM / 播放器 / 商品 / 营销在 `cleanup` 期间是否完整回收

### 验收

- 页面重试、切页、返回、重新进入不出现脏状态
- 所有浮层都能被正确关闭
- 不因某个业务模块失败导致整个直播页不可用

---

## 5. 推荐实现顺序

建议严格按下面顺序推进，而不是并行散改：

1. 阶段 1：评论 + 简介 + 分享
2. 阶段 2：商品体系
3. 阶段 3：答题 + 完播奖励
4. 阶段 4：优惠券 + 红包 + 积分
5. 阶段 5：联调与稳定性收口

原因：

- 评论 / 简介 / 分享最依赖现有基础设施，能最快形成真实交互。
- 商品、答题、营销属于独立子系统，越早并行实现，越容易把页面层重新写乱。
- 完播奖励、积分、红包本质都依赖更前面的“观看进度 / 活动状态 / 奖励反馈”能力，不适合最先做。

---

## 6. 当前任务拆分建议

如果按一个迭代一个主题推进，建议按下面的任务包拆：

### 任务包 A: 评论闭环

- [x] 评论列表状态补齐
- [x] 评论发送字数/频控补齐
- [ ] 评论管理入口权限补齐

### 任务包 B: 更多面板真实化

- [x] 简介弹窗
- [x] 分享触发 / 基础引导
- [ ] 更多面板状态统一

### 任务包 C: 商品弹窗

- [x] 商品配置字段补齐
- [x] 商品面板容器
- [x] 商品列表最小闭环

### 任务包 D: 答题与奖励

- [x] 答题状态 hook
- [x] 答题弹窗
- [x] 完播奖励回写

### 任务包 E: 营销能力

- [x] 优惠券
- [x] 红包
- [x] 积分提示

---

## 7. 跟踪状态表

| 编号 | 任务包 | 状态 | 优先级 | 说明 |
|------|--------|------|--------|------|
| A | 评论闭环 | 已完成基础版 | P0 | 已补空态与字数限制，管理动作待补 |
| B | 更多面板真实化 | 已完成基础版 | P0 | 简介弹窗与分享触发已落地，引导可再增强 |
| C | 商品弹窗 | 已完成基础版 | P1 | 已具备入口、弹窗和列表闭环，购买流程待后续 |
| D | 答题与奖励 | 已完成基础版 | P1 | 已补答题、答题奖励反馈与完播奖励闭环 |
| E | 营销能力 | 已完成基础版 | P2 | 已补优惠券、红包与统一积分提示闭环 |
| F | 联调收口 | 待开始 | P2 | 最后统一做稳定性治理 |

---

## 8. 变更记录

### 2026-04-02 (下午 - 类型审查)

- [x] 完成已实现功能深度审查（初始化、权限、播放、IM、评论）
- [x] 完成类型定义重复检查，发现 11 个问题
- [x] 创建《类型定义重复检查与重构计划》文档
- [x] 创建《修复检查清单》文档
- [ ] **待执行**: P0 类型冲突修复（3 项严重冲突）
  - LiveStatus 枚举值冲突（数值型 vs 字符串型）
  - ViewingMode 枚举值冲突（'normal'/'dark' vs '1'/'3'）
  - PlayMode 类型值不同（缺少 'flv'/'hls'/'webrtc'）
- [ ] **待执行**: P1 重复定义清理（4 项）
- [ ] **待执行**: P2 轻微重复清理（4 项）

### 2026-04-02 (上午 - 功能审查)

- [x] 建立 JTLive 直播间功能分段任务跟踪文档
- [x] 明确评论、商品、简介、分享、答题、完播奖励、优惠券、红包、积分的阶段边界
- [x] 明确推荐推进顺序与目标文件
- [x] 第一阶段基础版已落地：评论空态与字数限制、简介弹窗、组件内分享入口
- [x] 第二阶段基础版已落地：商品配置字段、购物车入口、商品弹窗、列表加载/空态/失败态
- [x] 第三阶段基础版已落地：答题状态判断、答题弹窗与提交、完播奖励状态与弹窗回显
- [x] 补充答题成功后的奖励统一反馈：积分/连续答题奖励通过弹窗回显
- [x] 补充优惠券基础闭环：入口显隐、列表弹窗、领取成功回写
- [x] 补充红包基础闭环：倒计时入口、自动弹出、红包结果弹窗与完播奖励联动

### 2026-04-03 (上午 - 积分提示收口)

- [x] 新增 JTLive 轻量积分提示组件，按“首次观看 -> 今日完播 -> 连续完播”顺序回显
- [x] 完播奖励改为手动查看入口，自动反馈改由积分提示承接
- [x] 红包结果弹窗去除积分重复展示，避免与统一积分提示重叠
- [x] 页面与内容层补齐积分提示与红包/答题/完播弹层互斥控制，更多面板/简介弹窗会在业务弹层出现时自动收起

### 2026-04-03 (下午 - 结构收口)

- [x] 删除旧 `modules/room` 上下文与房间信息实现，仅保留仍被 `service-locator` 复用的 `timer.ts`
- [x] 旧 IM SDK 封装从 `hooks/` 迁入 `modules/im/legacy/`，页面 IM 桥接层改走模块内 legacy 实现
- [x] IM 事件类型从 `hooks/types` 下沉到 `modules/im/types/sdk.ts`

## 9. 相关文档索引

| 文档名称 | 说明 |
|---------|------|
| [类型定义重复检查与重构计划](./JTLive-类型定义重复检查与重构计划.md) | 类型问题详细分析和修复方案 |
| [修复检查清单](./JTLive-修复检查清单.md) | 快速修复检查清单 |
| [架构分析](./01-architecture.md) | 模块架构设计 |
| [初始化流程](./init-01-flow.md) | 初始化流程文档
