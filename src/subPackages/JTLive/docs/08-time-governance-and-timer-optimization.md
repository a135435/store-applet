# JTLive 时间治理与定时器优化

> 最后更新: 2026-04-05

## 背景与目标

当前 `JTLive` 的时间相关逻辑已经自然分成 3 类：

1. 观看时长驱动
2. 绝对时间驱动
3. UI 层短生命周期倒计时 / 延时

本次整理的目标不是做一次“大一统定时器重构”，而是在保持现有业务语义稳定的前提下，先梳理时间治理主线，再补充当前已经确认的高优性能问题。

如果只看时间治理专项，本轮收益最高的问题是：

- 绝对时间口径不一致
- 页面内零散 timer 缺少统一注册和回收

如果看 `JTLive` 综合性能收益，优先级还需要额外纳入：

- 观看进度链路的高频同步存储 I/O
- IM 去重集合无上限增长
- 商品 / 营销能力初始化过早与重复拉数

结论先行：

- `watchedSeconds` 应继续作为观看型业务唯一时间源。
- 绝对时间应统一走校时后的时间。
- UI 小倒计时应统一注册、统一回收，但不应扩散成全局响应式 `now`。

## 当前时间逻辑分层

### 1. 观看时长驱动

观看型业务当前已经有单一源头：

- `pages/index/hooks/useLiveWatchProgress.ts`
  - `watchedSeconds`：观看总秒数
  - `isMediaCompleted`：完播态
  - 1 秒计时链路：`setInterval` 驱动 `sessionWatchedSeconds`、`pendingReportSeconds`、`watchedSeconds`

直接消费方如下：

| 业务 | 文件 | 当前用法 |
| --- | --- | --- |
| 红包 | `pages/index/hooks/useLiveRedPacket.ts` | 直接消费 `watchedSeconds` 计算观看门槛 |
| 完播奖励 | `pages/index/hooks/useCompletionReward.ts` | 直接消费 `watchedSeconds / isMediaCompleted` |
| 签到 | `pages/index/hooks/useLiveCheckIn.ts` | 直接消费 `watchedSeconds` 计算可签到区间 |
| 答题 | `pages/index/hooks/useLiveAnswer.ts` | 直接消费 `watchedSeconds / isMediaCompleted` 计算触发阈值与剩余时间 |

这一层的现状判断：

- 结构合理，已经形成单一观看时间源。
- 当前主要性能风险不在“timer 数量过多”，而在“不要把这条单链路拆碎后让各业务自己再跑倒计时”。
- 因此，红包、签到、完播奖励、答题都应继续只消费 `watchedSeconds / isMediaCompleted`，不应各自维护独立计时器。

### 2. 绝对时间驱动

校时能力已经存在：

- `hooks/useLocalTimeCalibration.ts`
  - `calcDiff(serverTimestamp)`
  - `getDateAfterCalibration()`
  - `getDateAfterCalibrationFormat()`
- 初始化写入偏差：
  - `pages/index/hooks/useLiveBootstrap.ts`

已经接入校时后的链路：

| 场景 | 文件 | 当前状态 |
| --- | --- | --- |
| 观看进度累计 | `pages/index/hooks/useLiveWatchProgress.ts` | 已使用 `getDateAfterCalibration()` 计算 tick 差值 |
| 观看进度上报时间窗 | `pages/index/hooks/useLiveWatchProgress.ts` | 已使用 `getDateAfterCalibrationFormat()` |
| 课程自然结束判断 | `pages/index/hooks/useLiveWatchProgress.ts` | 已使用校时后的当前时间比较 `playEndTime` |
| 链接有效期判断 / 初始化态判断 | `pages/index/hooks/useLiveBootstrap.ts` | 已使用校时后的当前时间 |

剩余缺口与已落地修正：

| 场景 | 文件 | 问题 |
| --- | --- | --- |
| 福袋倒计时 | `pages/index/hooks/useLiveWelfare.ts` | 倒计时剩余秒数直接使用 `Date.now()` 计算，未走校时后的时间源 |
| 课程结束检测 | `pages/index/hooks/useLiveInit.ts` | 已改为基于校时后的课程结束时间做一次性 `setTimeout` 调度，并在页面隐藏 / 销毁时统一取消 |

这一层的现状判断：

- 校时基础设施已经齐备，问题不在“缺能力”，而在“业务接入不一致”。
- 这类问题会直接影响用户看到的剩余时间、结束态切换时机和边界秒级体验。
- 因此，绝对时间治理应优先做“统一口径”，而不是先做抽象美化。

### 3. UI 层短生命周期倒计时 / 延时

当前散落的短生命周期 timer 主要包括：

| 场景 | 文件 | 当前实现 |
| --- | --- | --- |
| 抽奖倒计时 / 结果兜底 | `pages/index/hooks/useLiveLottery.ts` | `setInterval` + `setTimeout` |
| 优惠券发放弹窗关闭 | `pages/index/hooks/useLiveCoupon.ts` | `setInterval` |
| 积分提示延迟弹出 | `pages/index/hooks/useLivePointsNotice.ts` | `setTimeout` |
| 签到弹窗 60 秒关闭 | `components/checkin/CourseCheckInPopup/index.vue` | `setInterval` |
| 评论发送冷却 | `components/comment/CourseCommentInput/index.vue` | `setInterval` |

基础设施现状：

- 全局注册表已存在：`core/utils/timers/registry.ts`
- `TimerManager` 已存在：`modules/room/timer.ts`
- 服务定位器已注册 `TimerManager`：`core/service-locator/services.ts`

这一层的现状判断：

- 问题不是“没有 timer 基础设施”，而是“业务主链路还没有真正收口到统一注册表”。
- 这些 timer 生命周期都很短，不适合为了统一而改造成一个全局响应式 `now`。
- 更合适的方向是抽一个轻量的 `useRegisteredCountdown`，内部统一注册和销毁，外部保留当前业务使用方式。

## 现状评估

### 已经合理的部分

- 观看型业务已经以 `watchedSeconds` 为单一时间源，方向正确。
- 校时能力已经沉淀到独立 Hook，具备复用基础。
- 定时器注册表和 `TimerManager` 已存在，说明基础设施并不缺。

### 当前主要问题

- 同一直播间内同时存在“校时后的当前时间”和“裸 `Date.now()`”两套绝对时间口径。
- 课程结束检测已完成一次性调度改造，剩余绝对时间口径问题主要集中在福利倒计时。
- UI timer 分散在多个 hook / 组件里，回收策略依赖各自实现，统一性不足。

### 并行性能问题

这些问题不改变前面的时间分层结论，但已经足够进入 `JTLive` 综合性能优先级：

| 优先级 | 问题 | 位置 | 现状判断 | 建议方向 |
| --- | --- | --- | --- | --- |
| 高 | 观看进度高频同步存储 I/O | `pages/index/hooks/useLiveWatchProgress.ts`、`src/utils/cache/storage.ts` | `syncProgressCache()` 在初始化、每秒 tick、pause、ended、回放 `timeupdate` 中被反复调用；底层 `set(objectKey)` 还会重复 `get()`，导致同步读、解密、JSON 解析、同步写回持续发生 | 改成“内存累积 + 节流落盘”，仅在 `pause / hide / unload / ended / 每 10-15 秒` 批量写一次 |
| 高 | IM 去重集合无上限增长 | `pages/index/hooks/useIMConnect.ts` | `processedMessageIds` 是整场会话级 `Set`，只在 `resetCommentSession()` 时清空；而评论 UI 实际只保留最近 120 条 | 改成 LRU 或环形窗口，保留最近 `2k-5k` 条消息 ID 即可 |
| 中高 | 商品 / 营销能力初始化过早，且商品链路有重复拉数 | `pages/index/hooks/useLiveRoomFeatures.ts`、`pages/index/hooks/useLiveStore.ts`、`pages/index/hooks/useLiveRedPacket.ts`、`pages/index/hooks/useLiveWelfare.ts`、`components/store/StorePopup/**` | 页面初始化阶段即装配多套能力；`useLiveStore` 会立即拉商品列表和推荐商品，商城弹窗打开后 `GoodsList` 页又走另一套 `queryGoodslist` | 非首屏强依赖能力改懒初始化，统一商品数据源，减少重复请求瀑布 |
| 中 | 隐藏弹层常驻挂载，评论列表仍有整表重建开销 | `components/room/LiveRoomContent/index.vue`、`components/comment/CommentList/index.vue`、`modules/im/stores/comment.ts` | 多个弹层组件常驻挂载；评论 Store 已做批量刷新，但列表层仍会 `filter / slice / copy / diff` 整表处理 | 弹层改按需挂载，评论列表改增量派发或减少整表复制 |

## 保持不变的原则

- 保持 `watchedSeconds` 是观看型业务唯一时间源。
- 保持红包继续消费 `watchedSeconds`，不要单独再起倒计时。
- 保持完播奖励、签到、答题继续只消费 `watchedSeconds / isMediaCompleted`。
- 保持 UI 倒计时按场景局部触发，不引入全局响应式 `now` 广播。
- 保持本轮优化聚焦“校时一致 + 统一回收”，不做一次性大重构。

## 不建议的优化

- 不建议把红包、签到、完播奖励改成各自独立倒计时。
- 不建议为了“统一”把所有页面小倒计时都绑定到一个全局响应式 `now`。
- 不建议现在就强推 `TimerManager` 接管所有定时器并同步改造全部业务。
- 不建议把时间治理、缓存治理、IM 治理、页面生命周期治理混成一轮大改。

## 时间治理专项优先级

### P0：先解决绝对时间口径一致

#### 任务 1：课程结束从轮询改为一次性调度

- 当前状态：已完成第一轮落地（2026-04-05）

- 目标文件：`pages/index/hooks/useLiveInit.ts`
- 目标：
  - 用校时后的当前时间计算离 `playEndTime` 的剩余时长
  - 用一次 `setTimeout` 调度课程结束
  - 页面隐藏 / 销毁时能正确取消
- 预期收益：
  - 去掉每秒轮询带来的稳定无效 tick
  - 课程结束态切换口径与校时体系保持一致
- 验收点：
  - 未结束课程进入页面后只注册一次结束调度
  - 到达结束时间后能正确切换“直播已结束”
  - 页面离开、重新进入、直播信息刷新时不会残留旧 timer

#### 任务 2：福袋倒计时统一改用校时后的时间源

- 目标文件：`pages/index/hooks/useLiveWelfare.ts`
- 目标：
  - 剩余秒数计算改为基于 `getDateAfterCalibration()`
  - 与福袋开奖目标时间使用同一口径
- 预期收益：
  - 避免设备本地时间快慢导致倒计时误差
  - 降低福袋倒计时和服务端实际开奖时间不一致的问题
- 验收点：
  - 手动修改设备时间时，倒计时不应明显漂移
  - 福袋剩余秒数归零时机与服务端目标时间一致

### P1：统一 UI 短生命周期 timer 的注册和回收

#### 任务 3：抽象 `useRegisteredCountdown`

- 目标范围：
  - `pages/index/hooks/useLiveLottery.ts`
  - `pages/index/hooks/useLiveWelfare.ts`
  - `pages/index/hooks/useLiveCoupon.ts`
  - `components/checkin/CourseCheckInPopup/index.vue`
  - `components/comment/CourseCommentInput/index.vue`
- 目标：
  - 抽出统一的倒计时 / 延时注册封装
  - 接入 `core/utils/timers/registry.ts`
  - 默认按 `ROOM` 或 `UI` namespace 注册
- 预期收益：
  - 减少重复的 `setInterval / clearInterval / setTimeout / clearTimeout` 模板代码
  - 统一回收口径，降低页面切换或弹层关闭后的遗留 timer 风险
- 验收点：
  - 以上场景的 timer 均能在关闭弹层、页面离开、组件卸载时被统一清理
  - 不引入全局 `now` 响应式广播
  - 业务侧调用方式保持简单，不要求改写成复杂状态机

### P2：最后再决定是否提升到房间级 timer 主链路

#### 任务 4：评估 `TimerManager` 是否进入房间主链路

- 目标文件：
  - `modules/room/timer.ts`
  - `core/service-locator/services.ts`
  - `pages/index/hooks/*`
- 目标：
  - 评估房间级资源销毁时是否需要直接调度 `TimerManager.stopAll()`
  - 明确 `ROOM` namespace 与 `UI` namespace 的边界
- 预期收益：
  - 如果接入合理，可让房间销毁时具备更强的兜底清理能力
- 风险：
  - 过早推进容易把局部 UI timer 和页面级业务 timer 混在一起
  - 如果 namespace 边界没先设计清楚，容易误杀仍需存活的 timer
- 验收点：
  - 明确哪些 timer 属于房间生命周期，哪些仅属于局部 UI 生命周期
  - 只有在边界清晰后才进入主链路，不为了“统一而统一”

## 时间治理专项落地顺序

1. 先改 `useLiveInit`，把课程结束从轮询改为一次性调度。
2. 再改 `useLiveWelfare`，统一绝对时间来源。
3. 抽 `useRegisteredCountdown`，逐步接管抽奖、福袋、优惠券、签到弹窗、评论冷却。
4. 最后再评估是否让 `TimerManager` 真正进入房间主链路。

## 时间治理专项排期建议

| 优先级 | 任务 | 规模评估 | 依赖关系 |
| --- | --- | --- | --- |
| P0 | `useLiveInit` 课程结束一次性调度 | 小 | 无 |
| P0 | `useLiveWelfare` 改用校时后时间源 | 小 | 无 |
| P1 | `useRegisteredCountdown` 抽象与接入 | 中 | 建议在 P0 完成后推进 |
| P2 | `TimerManager` 主链路评估与接入 | 中 | 依赖 namespace 和生命周期边界先清晰 |

## 综合性能优先级

如果目标从“时间治理专项”切换成“`JTLive` 整体性能收益最大化”，建议按下面顺序推进：

1. 观看进度缓存改为低频异步 / 批量写入。
2. IM 去重集合改为有上限的窗口 / LRU。
3. 商品和营销能力改成按需初始化，并合并重复请求链路。
4. 再推进时间治理专项：课程结束一次性调度、福袋改走校时、UI timer 统一注册回收。
5. 最后处理隐藏弹层常驻挂载和评论列表整表重建问题。

## 综合任务拆分

> 当前执行状态（2026-04-05）
>
> - 任务 A：已完成第一轮落地，观看进度缓存已改为内存累积 + 低频批量写入。
> - 任务 B：已完成第一轮落地，IM 去重集合已改为有上限窗口。
> - 任务 C：已完成第二阶段，直播模式初始化已改为入口按需加载，商城商品页已优先复用房间侧 `goodsList`，旧接口仅保留兜底能力。
> - 任务 D：未开始。

### 任务 A：观看进度缓存改为低频异步 / 批量写入

- 优先级：高
- 目标文件：
  - `pages/index/hooks/useLiveWatchProgress.ts`
  - `src/utils/cache/storage.ts`
- 目标：
  - 去掉每秒 tick 和回放 `timeupdate` 的同步落盘
  - 仅在关键生命周期和节流窗口内写缓存
  - 避免 `objectKey` 写入场景下重复 `get / 解密 / JSON.parse / set`
- 验收点：
  - 播放过程中不再每秒同步写缓存
  - `pause / hide / unload / ended` 仍能正确保留进度
  - 回放拖动时不再伴随高频同步 I/O

### 任务 B：IM 去重集合改为有上限窗口

- 优先级：高
- 目标文件：
  - `pages/index/hooks/useIMConnect.ts`
- 目标：
  - 用 LRU / 环形窗口替代无上限 `Set`
  - 去重窗口大小与真实消息展示规模解耦但保持上限
- 验收点：
  - 长时直播下去重集合大小稳定在设定窗口内
  - 重复消息仍能被拦截
  - 不因窗口裁剪导致短时间重复消息重新进入评论区

### 任务 C：商品 / 营销能力懒初始化与统一商品数据源

- 优先级：中高
- 目标文件：
  - `pages/index/hooks/useLiveRoomFeatures.ts`
  - `pages/index/hooks/useLiveStore.ts`
  - `pages/index/hooks/useLiveRedPacket.ts`
  - `pages/index/hooks/useLiveWelfare.ts`
  - `components/store/StorePopup/index.vue`
  - `components/store/StorePopup/pages/GoodsList/hooks/useGoodsData.ts`
- 目标：
  - 非首屏强依赖能力延后到用户真正打开入口时再初始化
  - 商城弹窗和房间侧商品能力共用一套商品数据源或同一刷新策略
- 验收点：
  - 首屏初始化请求数下降
  - 打开商城时不再重复拉同一份商品列表
  - 商品推荐、商品详情、上下架推送语义不回退

### 任务 D：隐藏弹层按需挂载，评论列表减少整表重建

- 优先级：中
- 目标文件：
  - `components/room/LiveRoomContent/index.vue`
  - `components/comment/CommentList/index.vue`
  - `modules/im/stores/comment.ts`
- 目标：
  - 非展示态弹层改按需挂载
  - 评论列表减少 `filter / slice / copy / diff` 整表处理
- 验收点：
  - 初始挂载组件数下降
  - 高频互动房间中评论区滚动和输入更稳定
  - 不破坏当前 120 条窗口和未读计数逻辑

## 双轨推进建议

- 如果当前排期目标是“修正时间口径和 timer 生命周期”，继续按时间治理专项优先级推进。
- 如果当前排期目标是“先拿最明显的性能收益”，应先做任务 A、任务 B、任务 C，再进入时间治理专项。
- 两条线不冲突，但不建议在同一轮里同时大改缓存、IM、商品和 timer 基础设施。

## 总结

当前 `JTLive` 的时间链路不需要推倒重来，核心判断是：

- 观看型业务模型已经对，不要拆。
- 绝对时间口径还不够统一，需要先收口到校时体系。
- UI 小 timer 可以做轻量抽象，但不应演变成全局时间广播。

但如果把视角放大到 `JTLive` 综合性能，当前收益更高的问题已经不是时间治理本身，而是：

- 观看进度链路的高频同步存储 I/O
- IM 去重集合无上限增长
- 商品 / 营销能力初始化过早与重复请求

因此，文档里的优先级需要分两套理解：

- 时间治理专项：按 `P0 -> P1 -> P2` 逐步治理。
- 综合性能治理：优先做缓存写入降频、IM 去重窗口化、商品链路懒初始化与去重。

## 最新执行状态

> 最后更新：2026-04-05
>
> - 综合任务 A：已完成，观看进度缓存已改为内存累积 + 低频批量写入。
> - 综合任务 B：已完成，IM 去重集合已改为有上限窗口。
> - 综合任务 C：已完成第二阶段，直播模式商品初始化已按需加载，商城商品页已优先复用房间侧 `goodsList`。
> - 综合任务 D：已完成第一轮，`LiveRoomContent` 已将部分隐藏弹层改为按需挂载，`CommentList` 已去掉常规路径下的 `slice` 和新增消息临时数组分配，但更深层的增量渲染仍未开始。
> - 时间治理任务 1：已完成，课程结束检测已改为基于校时的一次性调度。
> - 时间治理任务 2：已完成，福利倒计时已统一改为基于校时后的时间源计算。
> - 时间治理任务 3：已完成第一轮接入，新增 `useRegisteredCountdown`，并已接管抽奖、福利、优惠券、积分提示、签到弹窗、评论冷却的短生命周期 timer 注册与回收。
> - 时间治理任务 4：已完成低风险接入，`useLiveInit.cleanup()` 与初始化失败回滚流程已补充 `TimerManager.stopAll()`，`useLiveInit` 内部课程结束调度 / 在线人数轮询也已登记到 `ROOM` namespace。
> - 当前剩余时间治理主线任务：`TimerManager` 已进入房间离场兜底链路，但 `CleanupManager / Service Locator` 仍未进入运行主链路，后续只建议在需要统一资源编排时再推进。
