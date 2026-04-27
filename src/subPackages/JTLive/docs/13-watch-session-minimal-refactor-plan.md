# JTLive 观看计时与奖励倒计时最小改造方案

> 创建时间：2026-04-26  
> 最后更新：2026-04-26  
> 维护者：JTLive Team

## 1. 目标

在**不重写 watch session 状态机**、**不改业务口径**、**不引入新时间源**的前提下，做一轮最小改造：

1. 统一页面层“暂停 / 恢复播放相关业务活动”的入口。
2. 统一奖励类模块对外的暂停 / 恢复接口语义。
3. 保持 `watchedSeconds` 仍然是唯一真实时间源。

本方案强调：

- **KISS**：只收口入口，不做大重构。
- **YAGNI**：不提前抽象成复杂通用框架。
- **DRY**：减少页面层对红包 / 完播奖励差异实现的感知。

---

## 2. 改造边界

## 2.1 本次要改

- `pages/index/hooks/useLiveRoomPage.ts`
- `pages/index/hooks/useLiveRoomFeatures.ts`
- `pages/index/hooks/useLiveRedPacket.ts`
- `pages/index/hooks/useCompletionReward.ts`

## 2.2 本次不改

- `modules/watch/WatchSessionEngine.ts`
- `modules/watch/WatchLifecycleOrchestrator.ts`
- `modules/watch/PlayerWatchGate.ts`
- `pages/index/hooks/useLiveWatchSession.ts`
- `pages/index/hooks/useLivePointsNotice.ts`

原因：

- watch session 主链路已经基本稳定
- 本轮问题主要在页面编排层与奖励模块接口层
- `useLivePointsNotice` 属于 UI 延迟弹层，不属于观看型倒计时主链路

---

## 3. 改造原则

## 3.1 统一入口，不统一语义

需要统一的是：

- 页面层入口
- features 层入口

不需要强行统一的是：

- `page-hide` 语义
- `playback-interruption` 语义

也就是说：

> 外部入口统一，内部仍保留不同场景的处理分支。

## 3.2 watch session 继续做唯一事实时间源

禁止引入：

- 红包独立观看时钟
- 完播奖励独立观看时钟
- 页面层额外的“第二套 tracking 状态”

## 3.3 先收口接口，再考虑抽公共实现

本轮不优先抽公共 hook。

优先顺序：

1. 先让调用者看起来一致
2. 再看内部是否值得抽公共逻辑

---

## 4. 目标结构

## 4.1 页面层统一为一个“播放相关业务活动编排入口”

建议在 `useLiveRoomPage.ts` 内形成两个唯一入口：

### 暂停入口

- `pausePlaybackBusinessActivities(scene)`

职责：

1. 暂停 watch session
2. 暂停奖励倒计时
3. 记录中断原因
4. 清理延迟恢复任务

内部按 scene 分流：

- `page-hide`
- `audio-interruption`
- `network-down`
- `player-error`
- `playback-interruption`

### 恢复入口

- `resumePlaybackBusinessActivities(scene, options?)`

职责：

1. 先判断是否允许恢复
2. 恢复 watch session
3. 恢复奖励倒计时活动
4. 清理恢复态标记

内部按 scene 分流：

- `page-show`
- `audio-end`
- `network-up`
- `retry-success`
- `health-recovered`

---

## 4.2 features 层统一暴露奖励活动接口

建议在 `useLiveRoomFeatures.ts` 暴露统一动作：

- `pauseRewardActivities()`
- `resumeRewardActivities(reason)`

替代当前偏实现细节命名：

- `pauseAllCountdowns()`
- `restoreAllActivities()`

原因：

- 现在的名字强调“倒计时”
- 但红包恢复实际不仅是倒计时恢复，还包含 `activateRedPacketFlow(true)`、重新激活奖励链路

更准确的领域语义应该是：

> 奖励活动暂停 / 奖励活动恢复

---

## 4.3 红包与完播奖励模块对外暴露一致协议

建议在两个模块内部都对外提供：

- `pauseActivity()`
- `resumeActivity(reason?)`
- `resetActivity()`（可选）

其中：

### `useLiveRedPacket.ts`

- `pauseActivity()`
  - 等价于当前 `pauseCountdown()`
- `resumeActivity(reason?)`
  - 内部统一转到 `activateRedPacketFlow(...)`
- `resetActivity()`
  - 如已有 reset 逻辑则直接复用

### `useCompletionReward.ts`

- `pauseActivity()`
  - 等价于当前 `pauseCountdown()`
- `resumeActivity(reason?)`
  - 内部统一转到 `refreshCompletionCountdown()`

注意：

- 这里统一的是**对外接口名**
- 不是要求二者内部实现完全一致

---

## 5. 具体改造步骤

## 第一步：只改命名与编排收口

目标：

- 不改业务逻辑，只让入口语义统一

建议动作：

1. `useLiveRoomFeatures.ts`
   - 新增或替换：
     - `pauseRewardActivities()`
     - `resumeRewardActivities(reason)`

2. `useLiveRedPacket.ts`
   - 暴露：
     - `pauseActivity()`
     - `resumeActivity(reason?)`

3. `useCompletionReward.ts`
   - 暴露：
     - `pauseActivity()`
     - `resumeActivity(reason?)`

4. `useLiveRoomPage.ts`
   - 将：
     - `features.pauseAllCountdowns()`
     - `features.restoreAllActivities(...)`
   - 收敛为：
     - `features.pauseRewardActivities()`
     - `features.resumeRewardActivities(...)`

收益：

- 风险最低
- 改动最小
- 页面层可读性提升最大

---

## 第二步：页面层暂停入口收敛

目标：

- 减少 `pausePageActivities` 与 `pausePlaybackRelatedActivities` 的重复动作

建议做法：

保留现有两个函数，但共同下沉调用同一个底层方法：

- `pausePlaybackBusinessActivities(scene)`

示意：

- `pausePageActivities(source)`  
  -> 负责中断源管理  
  -> 最终调 `pausePlaybackBusinessActivities('page-hide')`

- `pausePlaybackRelatedActivities(reason)`  
  -> 负责播放异常判断  
  -> 最终调 `pausePlaybackBusinessActivities('playback-interruption')`

这样做的好处：

- 不会破坏现有调用方
- 可以先把重复动作收口

---

## 第三步：页面层恢复入口收敛

目标：

- 把 watch session 恢复 + 奖励活动恢复的拼接过程收口

建议做法：

新增底层统一恢复编排：

- `resumePlaybackBusinessActivities(reason, options?)`

内部流程固定为：

1. 判断是否稳定正常播放
2. 恢复 watch session
3. 恢复 reward activities
4. 清理恢复标记

然后让：

- `resumePageActivities(reason)`
- `resumePlaybackRelatedActivities(reason, ...)`

都通过它走。

---

## 6. 建议的方法命名

## 页面层

建议新增：

- `pausePlaybackBusinessActivities(scene)`
- `resumePlaybackBusinessActivities(reason, options?)`

保留但逐步弱化：

- `pausePageActivities`
- `pausePlaybackRelatedActivities`
- `resumePageActivities`
- `resumePlaybackRelatedActivities`

## features 层

建议替换：

- `pauseAllCountdowns` -> `pauseRewardActivities`
- `restoreAllActivities` -> `resumeRewardActivities`

## 红包 / 完播奖励层

建议统一：

- `pauseActivity`
- `resumeActivity`

---

## 7. 恢复检查接口设计

## 7.1 现状

当前已经存在一个轻量恢复检查接口：

文件：

- `modules/watch/PlayerWatchGate.ts`

现状结构：

```ts
export interface ExternalResumeCheckResult {
  canResume: boolean
  reason?: string
}
```

页面层当前会在 `useLiveRoomPage.ts` 中基于：

- `getPlaybackDecision(...)`
- `isStableNormalPlayback(...)`

计算出一个 `{ canResume, reason }`，再注入：

- `useLiveInit.ts`
- `useLiveWatchSession.ts`
- `PlayerWatchGate.checkCanResume()`

这说明当前已经有“恢复检查同源化”的基础，但问题也很明显：

1. 只有 `canResume`，表达能力过弱
2. `reason` 只是字符串，不适合做稳定分支判断
3. 无法表达“本次恢复发生在什么场景”
4. 不方便后续把奖励活动恢复也纳入统一协议

---

## 7.2 本轮推荐接口：最小增强版

本轮建议只做最小增强，不做过度抽象。

建议新增类型：

```ts
export type ResumeCheckScene =
  | 'page-show'
  | 'retry-success'
  | 'health-recovered'
  | 'network-up'
  | 'audio-end'
  | 'playback-stable'
```

```ts
export type ResumeCheckCode =
  | 'ok'
  | 'player-not-playing'
  | 'player-retrying'
  | 'player-error'
  | 'playback-not-stable'
  | 'course-ended'
  | 'engine-not-resumable'
  | 'generation-mismatch'
  | 'unknown'
```

```ts
export interface ResumeCheckResult {
  /** 是否允许恢复 */
  canResume: boolean

  /** 稳定原因码，供分支判断使用 */
  code: ResumeCheckCode

  /** 场景 */
  scene: ResumeCheckScene

  /** 日志/调试原因 */
  reason?: string
}
```

对应检查器签名建议为：

```ts
export interface PlaybackResumeChecker {
  check: (scene: ResumeCheckScene) => ResumeCheckResult
}
```

这套设计比现状只多了两个核心维度：

1. `scene`
2. `code`

但已经足够支撑页面层统一恢复入口。

---

## 7.3 为什么推荐最小增强版

### 1. 保持兼容现有 watch session 恢复链路

当前链路本质仍然是：

- 页面层判断“是否稳定正常播放”
- watch session 消费这个判断结果

这个模式不需要推翻，只需要把返回值从：

```ts
{ canResume, reason }
```

增强为：

```ts
{ canResume, code, scene, reason }
```

### 2. 减少字符串判断

后续页面层、watch gate、恢复编排层如果需要差异处理，不应依赖：

- `reason.includes(...)`

而应该依赖：

- `code === 'player-error'`
- `code === 'playback-not-stable'`

### 3. 为奖励活动恢复统一留出口

即使本轮不把红包/完播奖励接入恢复检查协议，后续也能复用这套结构。

---

## 7.4 如果后续要扩展到奖励活动，可升级为完整版

如果后续不仅要给 watch session 用，还要给“奖励活动恢复”统一判定，建议升级出 `target` 概念：

```ts
export type ResumeTarget =
  | 'watch-session'
  | 'reward-activities'
  | 'all'
```

```ts
export interface ResumeCheckContext {
  scene: ResumeCheckScene
  target: ResumeTarget
  windowMs?: number
}
```

```ts
export interface ResumeCheckResult {
  canResume: boolean
  code: ResumeCheckCode | 'reward-disabled'
  scene: ResumeCheckScene
  target: ResumeTarget
  reason?: string
  detail?: {
    playState?: string
    healthState?: string
    isTracking?: boolean
    isConfirmed?: boolean
    isActive?: boolean
    timeSinceLastActivity?: number
  }
}
```

但这属于下一阶段能力，不建议本轮直接上。

本轮仍建议维持：

- `scene`
- `code`
- `reason`
- `canResume`

这四个核心字段即可。

---

## 7.5 本轮建议修改点

如果按最小增强版落地，建议改动如下：

### 类型层

建议新增公共类型文件，例如：

- `pages/index/hooks/types/playback-resume.ts`

或直接先放在：

- `modules/watch/PlayerWatchGate.ts`

建议定义：

- `ResumeCheckScene`
- `ResumeCheckCode`
- `ResumeCheckResult`

### 注入层

把当前：

```ts
getWatchExternalResumeCheckResult?: () => ExternalResumeCheckResult | null | undefined
```

调整为类似：

```ts
getWatchExternalResumeCheckResult?: (
  scene: ResumeCheckScene
) => ResumeCheckResult | null | undefined
```

### 页面层

在 `useLiveRoomPage.ts` 里统一提供恢复检查结果：

- 基于 `getPlaybackDecision(...)`
- 基于 `isStableNormalPlayback(...)`
- 统一构造 `ResumeCheckResult`

### watch session / gate 层

由：

- `PlayerWatchGate.checkCanResume()`

统一消费 `ResumeCheckResult`，而不是只消费布尔值。

---

## 7.6 本轮不建议做的事

1. 不要在本轮就引入过于复杂的多目标恢复框架
2. 不要把红包/完播奖励强行接入 watch session 的 gate 层
3. 不要为了统一接口而改动 Engine / Orchestrator 内部状态机语义

本轮目标始终是：

> 先把恢复检查结果结构化，再让页面层恢复编排更稳定。

---

## 8. 预期收益

## 7.1 可读性收益

页面层以后不再直接感知：

- 红包要 `activateRedPacketFlow(true)`
- 完播奖励要 `refreshCompletionCountdown()`

而是只需要知道：

- 暂停奖励活动
- 恢复奖励活动

## 7.2 维护性收益

后续如果再加：

- 新奖励倒计时
- 新观看型营销活动

只需要接入 features 层统一接口，不需要在页面层重复拼装。

## 7.3 风险可控

因为本轮不动：

- watch session 状态机
- Gate 恢复判断
- 播放稳定性判定主链路

所以行为风险相对可控。

---

## 9. 风险点

## 8.1 命名迁移风险

如果直接删除旧方法，可能牵连较多调用点。

建议：

- 先保留旧方法一层转发
- 等验证稳定后再清理旧命名

## 8.2 红包恢复不仅是倒计时恢复

`useLiveRedPacket` 的恢复实质上包含：

- 重新激活流
- 可能重新拉数据
- 重建当前倒计时

因此不能把它误抽象成简单的 `resumeTimer()`。

## 8.3 完播奖励与红包恢复策略不完全对称

两者都属于奖励活动，但恢复动作不同：

- 红包偏“重新激活奖励链路”
- 完播奖励偏“刷新局部倒计时状态”

所以本轮只统一接口名，不强求内部完全同构。

---

## 10. 本轮建议的最终落地范围

如果立刻实施，推荐只做下面这些：

### 必做

1. `useLiveRoomFeatures.ts`
   - 收口为 `pauseRewardActivities / resumeRewardActivities`

2. `useLiveRedPacket.ts`
   - 对外增加 `pauseActivity / resumeActivity`

3. `useCompletionReward.ts`
   - 对外增加 `pauseActivity / resumeActivity`

4. `useLiveRoomPage.ts`
   - 改为调用上面的统一接口

### 暂不做

1. 不抽公共 reward countdown controller
2. 不改 watch session 状态机
3. 不改 points notice
4. 不改 Gate / Engine / Orchestrator

---

## 11. 最终建议

这轮最小改造的核心不是“重写”，而是：

> **让页面层只面对统一领域动作，让奖励模块自己封装恢复细节。**

如果按这个方案推进，后续代码形态会更清晰：

- `useLiveWatchSession`：唯一观看时间源
- `useLiveRoomPage`：唯一页面级暂停/恢复编排层
- `useLiveRoomFeatures`：唯一奖励活动聚合层
- `useLiveRedPacket / useCompletionReward`：各自封装业务差异，实现统一接口
