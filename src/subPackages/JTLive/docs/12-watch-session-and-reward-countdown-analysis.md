# JTLive 观看计时与红包/积分倒计时统一管理分析

> 创建时间：2026-04-26  
> 最后更新：2026-04-26  
> 维护者：JTLive Team

## 1. 背景

本次分析目标：

1. 梳理 `JTLive` 分包内“观看倒计时”“红包倒计时”“积分/完播奖励倒计时”的现状。
2. 梳理“暂停 / 恢复 / 判断是否能恢复”的真实调用链。
3. 找出当前已经统一的部分、仍然分散的部分，以及后续适合收敛的入口。

分析范围：

- `src/subPackages/JTLive/pages/index/hooks`
- `src/subPackages/JTLive/modules/watch`
- `src/subPackages/JTLive/hooks/useRegisteredCountdown.ts`

本文件只做分析，不包含业务代码改动。

---

## 2. 结论摘要

当前实现已经具备以下特征：

1. **观看计时已经是唯一真实时间源**
   - 核心源头是 `useLiveWatchSession.ts`
   - 对外暴露 `watchedSeconds`、`isMediaCompleted`、`isTracking`

2. **红包倒计时、完播积分倒计时已经不再各自维护独立观看时钟**
   - `useLiveRedPacket.ts` 消费 `watchedSeconds + isTracking`
   - `useCompletionReward.ts` 消费 `watchedSeconds/isMediaCompleted + isTracking`

3. **恢复判定已经部分统一到页面层**
   - `useLiveRoomPage.ts` 通过 `getPlaybackDecision()` / `isStableNormalPlayback()` 形成更高层的“是否可恢复播放”判断
   - 再经 `getWatchExternalResumeCheckResult` 注入 `useLiveWatchSession -> PlayerWatchGate`

4. **暂停与恢复入口仍然分散**
   - 观看计时：`pauseForPageHide` / `pauseForPlaybackInterruption` / `resumeForPageShow` / `onPlayerRetrySuccess`
   - 奖励倒计时：`pauseCountdown` / `activateRedPacketFlow(true)` / `refreshCompletionCountdown()`
   - 页面层虽然已经有 `pausePageActivities`、`pausePlaybackRelatedActivities`、`resumePageActivities`、`resumePlaybackRelatedActivities`，但尚未收敛为单一领域入口

一句话总结：

> **时间源已统一，恢复判断已半统一，暂停/恢复入口尚未统一。**

---

## 3. 现有职责分层

## 3.1 观看计时主链路

核心文件：

- `pages/index/hooks/useLiveWatchSession.ts`
- `modules/watch/WatchLifecycleOrchestrator.ts`
- `modules/watch/PlayerWatchGate.ts`
- `modules/watch/WatchSessionEngine.ts`

职责：

- 维护 `watchedSeconds`
- 维护 `isTracking`
- 维护 `isMediaCompleted`
- 页面 hide/show 暂停与恢复
- 播放器异常、重试成功、课程结束后的状态迁移
- 恢复门禁判断

这是当前所有“观看型业务”的**唯一事实时间源**。

---

## 3.2 红包倒计时链路

核心文件：

- `pages/index/hooks/useLiveRedPacket.ts`

职责：

- 加载红包/积分奖励数据
- 计算当前奖励项
- 维护 `redPacketRemainingSeconds`
- 到点后自动触发发奖逻辑
- 监听 `isTracking`，在非 TRACKING 状态暂停倒计时

注意：

- 它不是独立时间源
- 它依赖 `watchedSeconds`
- 它只是在 UI 层维护一个局部倒计时显示

---

## 3.3 完播积分倒计时链路

核心文件：

- `pages/index/hooks/useCompletionReward.ts`

职责：

- 计算完播阈值 `completionThreshold`
- 维护 `completionCountdownSeconds`
- 完播后加载奖励数据
- 监听 `isTracking`，在非 TRACKING 状态暂停倒计时

注意：

- 它与红包倒计时类似，也不是独立业务时间源
- 它消费的是观看时间和完播状态

---

## 3.4 积分提示弹窗链路

核心文件：

- `pages/index/hooks/useLivePointsNotice.ts`

职责：

- 处理积分到账提示队列
- 通过 `useRegisteredCountdown().setRegisteredTimeout()` 实现延迟弹出

注意：

- 这是 **UI 延迟弹层**
- 不是“观看型业务倒计时”
- 不建议和红包/完播奖励倒计时混为一个抽象层

---

## 4. 当前已经统一的部分

## 4.1 观看型业务统一消费 `watchedSeconds`

这部分方向正确，且符合 DRY：

- 红包链路不再自建观看秒数
- 完播奖励链路不再自建观看秒数
- 业务触发以 `watchedSeconds / isMediaCompleted / isTracking` 为核心输入

这意味着：

> 观看计时已经是主控，奖励类倒计时只是派生视图。

---

## 4.2 恢复能否执行的判断，已经向页面层统一

关键链路：

1. `useLiveRoomPage.ts`
   - `getPlaybackDecision(...)`
   - `isStableNormalPlayback(...)`

2. `useLiveInit.ts`
   - 将 `getWatchExternalResumeCheckResult` 注入 `useLiveWatchSession`

3. `useLiveWatchSession.ts`
   - 透传给 `PlayerWatchGate`

4. `PlayerWatchGate.checkCanResume()`
   - 优先消费页面层注入的统一结果
   - 否则退回本地播放器状态判断

这说明：

> watch session 的恢复门禁，已经不是完全分散的本地判断，而是在逐步与页面层“稳定正常播放”口径对齐。

---

## 5. 当前未统一的核心问题

## 5.1 暂停入口分散

### 观看计时暂停

当前至少存在两类入口：

1. **页面生命周期暂停**
   - `pauseForPageHide()`
   - 内部走 `orchestrator.onHide()`

2. **播放中断暂停**
   - `pauseForPlaybackInterruption()`
   - 内部走 `orchestrator.onPlayerPause()`

这两者语义不同：

- `pageHide` 需要处理 generation / status unconfirm
- `playbackInterruption` 只是暂停计时，不一定要提升为完整 hide 语义

因此：

> 它们适合统一入口，不适合粗暴合并为同一个内部实现。

### 奖励倒计时暂停

又是另一条入口：

- `useLiveRedPacket.pauseCountdown()`
- `useCompletionReward.pauseCountdown()`
- `useLiveRoomFeatures.pauseAllCountdowns()`

### 页面层总暂停

页面层目前有两条总暂停链：

1. `pausePageActivities(source)`
   - `features.pauseAllCountdowns()`
   - `pauseForPageHide()`

2. `pausePlaybackRelatedActivities(reason)`
   - `pauseWatchSessionForPlaybackInterruption()`
   - `features.pauseAllCountdowns()`

问题不在于有没有统一，而在于：

> **页面层已有“总入口雏形”，但 watch session 和 reward countdown 仍然以不同接口被拼接。**

---

## 5.2 恢复入口分散

### 观看计时恢复

当前存在两类入口：

1. `resumeForPageShow(prefetchedStatus?)`
   - 页面恢复
   - 走三阶段门禁

2. `onPlayerRetrySuccess()`
   - 重试或播放恢复
   - 轻量恢复

### 奖励倒计时恢复

当前由 `useLiveRoomFeatures.restoreAllActivities()` 编排：

- 红包：`activateRedPacketFlow(true)`
- 完播积分：`refreshCompletionCountdown()`

而页面层真正调用的是：

- `resumePageActivities(reason)`
- `resumePlaybackRelatedActivities(reason, ...)`

问题本质：

> 恢复在页面层已经具备统一编排能力，但领域对象对外接口仍不一致。

---

## 5.3 红包倒计时与完播积分倒计时存在重复实现

重复点主要集中在：

1. 非 TRACKING 时暂停局部倒计时
2. TRACKING 恢复后重建倒计时目标
3. 使用 `useRegisteredCountdown`
4. 保留暂停时剩余秒数，避免 UI 闪烁

具体表现：

- `useLiveRedPacket.ts`
  - `pauseCountdown()`
  - `startRedPacketCountdown()`
  - `watch(isTracking, ...)`

- `useCompletionReward.ts`
  - `pauseCountdown()`
  - `refreshCompletionCountdown()`
  - `resumeRemainingSeconds`
  - `watch(isTracking, ...)`

这部分存在明显的 DRY 收敛空间。

---

## 6. “是否能恢复”目前真实归属

## 6.1 观看计时的恢复判断

最终判断链：

1. `useLiveRoomPage.ts`
   - 统一判断当前是否属于“稳定正常播放”

2. `PlayerWatchGate.checkCanResume()`
   - 优先接受页面层外部判断
   - 失败时阻止 watch session 恢复

3. `WatchLifecycleOrchestrator.onShow()` / `onPlayerRetrySuccess()`
   - 满足条件后才转回 `TRACKING`

4. `WatchSessionEngine.canResume()`
   - 只校验引擎内部基本状态：
     - 当前必须是 `PAUSED`
     - 未 finalReport
     - generation 有效

职责划分是合理的：

- **页面层**：负责“现在是不是正常播放”
- **Gate**：负责播放门禁
- **Engine**：负责状态机本地可恢复性

---

## 6.2 奖励倒计时的恢复判断

红包和完播奖励目前没有单独的 `canResume()` 领域接口。

它们的恢复事实上依赖：

1. `isTracking`
2. 页面层是否执行 `restoreAllActivities()`
3. 当前业务数据是否仍满足启用条件

即：

> 奖励倒计时的“可恢复性”是隐式依赖 watch session 的，并未抽成独立显式接口。

这没有错，但会导致页面编排层必须了解各奖励模块的恢复细节。

---

## 7. 关键使用点清单

## 7.1 watch session 使用点

定义与暴露：

- `pages/index/hooks/useLiveWatchSession.ts`
- `pages/index/hooks/useLiveInit.ts`

页面层主要调用点：

- `pages/index/hooks/useLiveRoomPage.ts`
  - `pausePageActivities(...)`
  - `resumePageActivities(...)`
  - `pausePlaybackRelatedActivities(...)`
  - `resumePlaybackRelatedActivities(...)`
  - `prepareRetryForWatchSession()`
  - `handlePlayerErrorForWatchSession(...)`

---

## 7.2 红包 / 完播奖励倒计时使用点

组合层：

- `pages/index/hooks/useLiveRoomFeatures.ts`
  - 创建 `useLiveRedPacket(...)`
  - 创建 `useCompletionReward(...)`
  - `pauseAllCountdowns()`
  - `restoreAllActivities(...)`

页面层：

- `pages/index/hooks/useLiveRoomPage.ts`
  - 多处调用 `features.pauseAllCountdowns()`
  - 恢复时调用 `features.restoreAllActivities(...)`

---

## 7.3 积分提示使用点

- `pages/index/hooks/useLivePointsNotice.ts`
- `pages/index/hooks/useIMConnect.ts`
  - 通过 `InteractionEvents.POINTS_CHANGE` 触发
- `pages/index/hooks/useLiveRoomFeatures.ts`
  - 负责组合与互斥展示

---

## 8. 推荐的收敛方向

## 8.1 第一层：页面层统一“播放相关业务活动”入口

推荐收敛位置：

- `pages/index/hooks/useLiveRoomPage.ts`

原因：

- 这里已经掌握播放器状态
- 已掌握 healthMonitor 状态
- 已掌握 page hide/show、network、audio、player-error 等中断源
- 已能同时调度 watch session 与 features

建议目标：

1. 统一暂停入口
2. 统一恢复入口
3. 统一“是否允许恢复”入口

注意：

- 统一的是**入口**
- 不是把 `page-hide` 和 `playback-interruption` 粗暴合成同一内部语义

---

## 8.2 第二层：features 层统一奖励倒计时接口

推荐收敛位置：

- `pages/index/hooks/useLiveRoomFeatures.ts`

建议让奖励类模块对外暴露一致接口语义，例如：

- `pause()`
- `resume(reason)`
- `reset()`

当前最接近这层职责的就是：

- `pauseAllCountdowns()`
- `restoreAllActivities()`

但内部仍需要知道：

- 红包恢复要调 `activateRedPacketFlow(true)`
- 完播奖励恢复要调 `refreshCompletionCountdown()`

后续可以考虑把这种差异收敛在各自 hook 内部，对外只暴露统一领域动作。

---

## 8.3 不建议合并的内容

### 不建议把 `useLivePointsNotice` 合并进“奖励倒计时统一抽象”

原因：

- 它本质是 UI 延迟弹层
- 不是观看时长驱动业务倒计时
- 与红包/完播奖励的生命周期不同

### 不建议把 `pauseForPageHide` 与 `pauseForPlaybackInterruption` 直接做成一个内部实现

原因：

- 一个偏页面生命周期语义
- 一个偏播放链路语义
- 状态机副作用不同

可统一入口，不宜统一内部细节。

---

## 9. 建议的改造顺序

如果后续要改，建议按以下顺序推进：

### 第一步：先只收敛页面层入口

目标：

- 让 `useLiveRoomPage.ts` 成为唯一“暂停/恢复业务活动”的编排层

收益：

- 不动底层实现
- 风险最低
- 可先消除页面层多入口分叉

### 第二步：再收敛奖励模块接口

目标：

- 红包、完播奖励对外暴露一致的暂停/恢复协议

收益：

- 降低 `useLiveRoomFeatures.ts` 对具体实现细节的感知
- 提升可维护性

### 第三步：最后再考虑抽公共倒计时恢复控制器

目标：

- 提炼红包/完播奖励重复的暂停恢复模式

注意：

- 这一层不是当前最高优先级
- 需要在入口统一后再做，避免过早抽象

---

## 10. 最终结论

当前 `JTLive` 直播分包在这块的架构状态可以定义为：

### 已完成

- `watchedSeconds` 已经是观看型业务唯一时间源
- 红包/完播奖励已建立在同一时间源之上
- watch session 的恢复门禁已开始与页面层播放稳定性判断同源

### 未完成

- 页面层暂停入口仍分为 page-hide / playback-interruption 两条链
- 奖励倒计时的暂停/恢复接口仍各自实现
- 奖励倒计时“是否可恢复”没有统一显式接口

### 推荐方向

> 先统一页面层入口，再统一奖励模块接口；  
> 保持观看计时作为唯一真实时钟源，不再引入新的独立业务计时源。

