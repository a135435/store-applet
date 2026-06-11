# JTLive 观看埋点重试流程说明

> 创建时间：2026-06-10
> 适用范围：`src/subPackages/JTLive/modules/watch`、`src/subPackages/JTLive/pages/index/hooks`

## 概述

这套重试不是“只在离开直播间才补报”，而是由两层机制组成：

1. 页面层的主动补捞：在关键恢复/初始化节点主动调用一次 `drainDueTasks()`
2. `WatchReporter` 的独立 retry worker：负责把已经进入队列的失败任务持续重试

离开直播间只是最后一次兜底，不是唯一重试点。

## 核心对象

### `WatchReporter`

负责观看埋点的实际上传、失败入队、队列补捞和独立重试 worker。

关键职责：

- `reportInit()`：初始播放上报
- `reportInterval()`：区间上报
- `forceReportProgress()`：退出兜底/奖励前补报
- `finalReport()`：最终收口
- `drainDueTasks()`：捞取已到期的失败任务并重试

### `WatchReportQueue`

负责持久化失败任务和重试节奏控制。

关键特征：

- 本地持久化到 `uni` storage
- 失败后进入 `retrying`
- `nextRetryAt` 控制下次可重试时间
- 指数退避重试
- 最大重试次数限制
- 任务年龄限制

### 页面层 Hook

`useLiveWatchSession` 只负责在合适时机主动触发一次补捞，不承载持续重试逻辑。

## 现状流程

### 1. 正常上报

当观看过程中触发这些上报时：

- `reportInit()`
- `reportInterval()`
- `forceReportProgress()`

如果请求成功，任务会被完成并从队列移除。

如果请求失败，任务会保留在本地队列，等待后续重试。

### 2. 失败入队

失败任务会进入 `WatchReportQueue`，并记录：

- `retryCount`
- `nextRetryAt`
- `lastError`
- `status = retrying`

退避策略当前是指数退避，起始约 2 秒，之后逐步延长，上限约 32 秒。

超过最大重试次数或任务过期后，会从队列中丢弃。

### 3. 独立 retry worker

`WatchReporter.setupIntervalConfig()` 会启动 retry worker。

worker 的行为是：

- 定时检查队列中是否有到期任务
- 调用 `drainDueTasks()`
- 成功后移除任务
- 失败后再次进入退避

这意味着，**正常观看中的失败任务会持续重试**，不是等到离开页面才处理。

### 4. 页面层主动补捞

`useLiveWatchSession` 目前会在这些入口主动调用一次补捞：

- `setup`
- `page-show`
- `retry-success`
- `before-init`
- `before-force-flush`

这些调用不是“额外重试策略”，只是为了让已到期的任务尽快被 worker 之前的空窗补上。

## 离开直播间时的处理

`cleanup()` 的职责不是启动重试，而是做收口：

- 尽量补最后一段有效观看
- 执行最终上报
- 停止 retry worker
- 保留本地队列，等待下次会话继续补

所以，离开直播间只是最后兜底，不是唯一入口。

## 对 10 / 20 / 30 分钟场景的解释

### 10 分钟错误隐藏

如果 10 分钟前某次上报失败，这条任务已经进了队列。

之后只要任务到达 `nextRetryAt`，worker 就会继续尝试，不需要等到离开直播间。

### 20 分钟再次错误

如果这段时间网络或者服务端仍然失败，任务会继续按退避策略重试，直到达到最大重试次数或任务过期。

### 30 分钟离开直播间

离开时 `cleanup()` 会再做一次兜底 flush/finalReport，并停掉 worker。

但如果队列里还有未完成任务，它们不会被直接清掉，下一次进入页面后还会继续补捞。

## 现状结论

当前实现的结论是：

- 不是只在离开直播间才重试
- 正常观看中也会重试
- 页面恢复和播放器恢复会触发主动补捞
- 离开直播间只是最终兜底

## 监控日志

观看上报相关监控统一走两类事件：

- `jtlive_watch_report`：记录 init / interval / flush 的业务上报结果
- `jtlive_watch_report_queue`：记录队列入队、锁定、重试调度、丢弃、恢复、补捞失败

失败原因通过 `failureCategory` 聚合，当前已覆盖：

- `network_unavailable`：网络不可用，任务留在队列，等待 worker 后续重试
- `server_failed`：接口请求失败或服务端返回异常，进入退避重试
- `params_invalid`：上报参数校验失败，不发起无效请求
- `queue_overflow`：队列容量超限或重试次数耗尽后丢弃
- `queue_expired`：任务超过最大存活时间后丢弃
- `queue_corrupt`：本地队列读取异常，已备份并重置
- `current_user_mismatch`：本地任务所属用户和当前登录用户不一致，跳过本次补捞
- `no_report_segments`：达到上报间隔但没有可上报的真实连续观看片段
- `upload_lock`：任务仍处于未过期上传锁内，避免重复上传

关键日志字段：

- `stage`：失败发生阶段，例如 `validation`、`upload`、`queue`
- `retryCount` / `nextRetryAt`：退避重试状态
- `taskSource`：任务来源，例如 `init`、`interval`、`flush`
- `currentUserId` / `taskUserId`：用于定位用户切换导致的队列隔离问题

## 现有风险点

### 1. 缺少专门测试

建议补最小测试集，至少覆盖：

- 失败后任务会进入队列
- worker 会在到期后重试
- `reset()` 只停 worker，不清队列
- `cleanup()` 不破坏待重试任务

## 相关代码位置

- [WatchReporter.ts](../modules/watch/WatchReporter.ts)
- [WatchReportQueue.ts](../modules/watch/WatchReportQueue.ts)
- [WatchLifecycleOrchestrator.ts](../modules/watch/WatchLifecycleOrchestrator.ts)
- [useLiveWatchSession.ts](../pages/index/hooks/useLiveWatchSession.ts)
