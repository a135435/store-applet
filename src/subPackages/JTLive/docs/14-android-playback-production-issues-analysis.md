# JTLive Android 直播转回放生产问题梳理

## 1. 背景

当前问题集中在 `src/subPackages/JTLive` 直播分包，范围主要覆盖：

- 真直播 `m3u8` 到直播回放 `mp4` 的切换链路
- 观看时长 / 锚点上报链路
- 红包 / 积分 / 完播奖励的双轨倒计时与弹窗链路
- 小程序 Android `<video>` 事件抖动下的恢复时序

现象上 iOS 相对稳定，Android 更容易复现，符合小程序 Android 侧 `ended / statechange / pause / progress / timeupdate` 补发、乱序、抖动更明显的特点。

需要特别澄清一条边界：

- 小程序当前主链路底层统一使用 `<video>`
- `m3u8` 真直播和 `mp4` 回放不是“两套底层播放器能力”
- 二者差异主要在“事件可信度、恢复证据、重试策略、健康检查方式”上

也就是说，问题不能简单理解成“Android 的 m3u8 播放器”和“Android 的 mp4 播放器”分别有问题，而应该理解成：

- 同一个小程序 `video` 容器承载了两类不同流格式
- 这两类流格式在 Android 真机上的事件行为差异很大
- 上层恢复与业务计时逻辑必须按流格式做差异化处理

本次梳理以代码事实为准，目标是输出：

- 问题归因
- 关键代码入口
- 修复优先级
- 最小改造建议

## 2. 关键代码入口

### 2.1 页面总编排

- `pages/index/hooks/useLiveRoomPage.ts`
  - 负责播放器事件消费、直播转回放、页面级暂停/恢复、错误恢复
  - `PLAYBACK_REFRESHED` 事件消费入口在 `5590` 行附近
  - `handleEnded()` 在 `4601` 行附近
  - `handleStateChange()` 在 `4640` 行附近
  - `handleTimeUpdate()` 在 `4679` 行附近

### 2.1.1 小程序播放器能力判定与策略分流

- `modules/player/utils/resolvePlayerType.ts`
  - 明确小程序直播与回放统一走 `video` 能力
  - 关键说明：
    - `m3u8` -> `video`
    - `mp4` -> `video`
    - 真直播 `playType=1` 非回放也仍是 `video`
  - 见文件头注释与 `resolvePlayerType()`

- `modules/player/strategies/createPlaybackStrategy.ts`
  - 决定“同样是 `video`，但按什么策略处理”
  - 三类核心策略：
    - `mp-live-m3u8`
    - `mp-live-replay-mp4`
    - `generic-video-playback`

- `modules/player/strategies/MpLiveM3u8PlaybackStrategy.ts`
  - 小程序真直播 `m3u8` 专用策略
  - 关键特征：
    - `usesTimeupdateAsPrimaryEvidence = false`
    - `preferReloadRetry = true`
    - `play` 是黄金恢复信号
    - `waiting` 是核心风险信号
    - 依赖 `sourceProbe + reload/play` 恢复

- `modules/player/strategies/MpLiveReplayMp4PlaybackStrategy.ts`
  - 小程序直播回放 `mp4` 专用策略
  - 关键特征：
    - `usesTimeupdateAsPrimaryEvidence = true`
    - `preferReloadRetry = false`
    - `timeupdate/currentTime` 是主恢复证据
    - `waiting` 进入 buffering 后等待连续进度恢复
    - 自动重试偏 `play/seek`，手动重试偏 `reload`

### 2.1.2 `m3u8` 实际检查机制：`sourceProbe`

这条需要单独说明，因为它直接影响对 `m3u8` 问题的判断。

- `modules/player/services/sourceProbe.ts`
  - 实现了实际的源可达性检测
  - 底层通过 `uni.request`
  - 默认以 `HEAD` 为主，也支持 `GET`
  - 返回的是“当前 URL 是否可访问”的结果，而不是“播放器是否已经恢复播放”

代码语义非常明确：

- 探测成功 `!=` 已恢复播放
- 探测失败可以作为“此刻不适合继续 `play/reload`”的前置信号

这意味着 `sourceProbe` 的职责只是：

- 判断 `m3u8` 源当前是否可达

而不是：

- 判断业务是否应该恢复计时
- 判断回放是否已经稳定
- 判断播放画面是否真的恢复

### 2.1.3 `sourceProbe` 在 `m3u8` 链路中的接入点

#### 页面层主动探测恢复编排

- `modules/player/services/M3u8ActiveProbeRecovery.ts`
  - 在“短观察窗 -> probe -> play -> 恢复确认超时升级”这条链路中调用 `probeSource`
  - `preflight()` 内部直接调用 `probeSource()`，见该文件 `122-160` 行附近

- `pages/index/hooks/useLiveRoomPage.ts`
  - 创建 `M3u8ActiveProbeRecovery`，见 `1188-1212` 行
  - `runActiveSourceProbe()` 调 `m3u8ActiveProbeRecovery.preflight()`，见 `1218-1219` 行

#### `m3u8` 策略层

- `modules/player/strategies/MpLiveM3u8PlaybackStrategy.ts`
  - `handleWaiting()` 中在 `play` 前先 `ctx.probeSource(ctx.src)`
  - `executeAutoRetry()` 中 reload 前也先 `ctx.probeSource(ctx.src)`

#### 恢复检查器 / 控制器

- `modules/player/checker/PlaybackResumeChecker.ts`
  - 恢复检查阶段支持执行 probe

- `modules/player/PlaybackController.ts`
  - 将 `probeSource({ url })` 注入 strategy context

#### HealthMonitor

- `modules/player/PlayerHealthMonitor.ts`
  - 通过 `probeSourceForRecovery` 回调在 m3u8 恢复观察期内做二次验证

结论上，`sourceProbe` 不是孤立工具，而是 `m3u8` 真直播恢复链路的统一前置能力。

### 2.1.4 `sourceProbe` 的职责边界

这一条必须单独强调，否则后续排查很容易走偏。

`sourceProbe` 的准确定位是：

- `m3u8` 直播恢复前的“可达性过滤器”

而不是：

- 播放恢复确认器
- 业务计时恢复确认器
- 回放稳定确认器

可以概括成一句话：

- `sourceProbe.ok === true` 只说明“这个 m3u8 URL 当前请求得通”
- 不说明“video 已经真正恢复播放”
- 更不说明“watch session / reward countdown 可以恢复”

这条边界在代码里也能看到：

- `sourceProbe.ts`
  - 返回的是 HTTP 可达性结果
- `M3u8ActiveProbeRecovery.preflight()`
  - 只把它当作前置判断
- `MpLiveM3u8PlaybackStrategy.handleWaiting()/executeAutoRetry()`
  - probe 成功后仍要继续 `play()/reload`
- `PlayerHealthMonitor`
  - probe 成功时，很多场景只是“忽略本轮恢复”或“先尝试 soft recover”

因此文档后续所有“恢复成功”相关表述，都不应直接把 probe 成功当成恢复成功。

### 2.2 观看时长与锚点

- `pages/index/hooks/useLiveWatchSession.ts`
  - 负责 watch session 总装配
  - `setup()` 恢复进度基线在 `603` 行附近
  - `flush()` 强制上报在 `754` 行附近
  - `cleanup()` 在 `777` 行附近

- `modules/watch/WatchLifecycleOrchestrator.ts`
  - 负责暂停/恢复/离房/finalReport 编排
  - `cleanup()` 在 `571` 行附近
  - `effectiveSeconds >= 2` 的 cleanup 守卫在 `585` 行

### 2.3 奖励倒计时与合并弹窗

- `pages/index/hooks/useRewardTracks.ts`
  - 统一管理红包 / 积分双轨倒计时、自动领取、合并弹窗、回放恢复
  - 完播锚点补偿 watcher 在 `643-661` 行
  - 状态型补偿 `tryTriggerCompletionAnchor()` 在 `752-771` 行
  - `PLAYBACK_REFRESHED` 恢复入口在 `803-850` 行
  - `resumeActivity()` 在 `914-960` 行

- `pages/index/hooks/useRewardData.ts`
  - 奖励数据规范化与基线保留
  - 强制刷新时保留 `watchSec/syncedWatchSeconds` 在 `306-347` 行

### 2.4 积分到账通知

- `pages/index/hooks/useLivePointsNotice.ts`
  - 独立消费 `POINTS_CHANGE`
  - 事件入口 `handlePointsChangeEvent()` 在 `314-369` 行
  - 主弹窗抑制 `markRewardAsPresented()` 在 `464-497` 行

- `pages/index/hooks/useLiveRoomFeatures.ts`
  - 特性装配层
  - `rewardTracks` 与 `livePointsNotice` 同时接入
  - `onCompletionRewardClaimed -> markRewardAsPresented()` 接线在 `121-197` 行附近

## 3. 总体判断

整体不是“大面积架构错误”，而是 Android 下几个边缘点叠加：

1. 同一个业务动作被多个事件源重复触发
2. 页面层、watch session、reward activities 的恢复门禁不完全一致
3. 奖励主弹窗和积分到账通知仍然是双通道并行
4. 一些补偿逻辑仍依赖“边沿触发”，在 Android 抖动下容易丢事件

同时必须把“流格式差异”单独拿出来看：

### 3.0 小程序统一用 `video`，但 `m3u8` 与 `mp4` 处理语义完全不同

这条是本轮文档最重要的修正。

#### `m3u8` 真直播策略

对应：

- `MpLiveM3u8PlaybackStrategy`
- `useLiveRoomPage.ts` 中所有 `mp-live-m3u8` 分支
- `PlayerHealthMonitor` 里的 m3u8 专项恢复逻辑

特征：

- `timeupdate / progress / loadedmetadata / canplay` 在真机上不可靠
- 不能把 `currentTime` 推进当成主证据
- `play` 是黄金恢复信号
- `waiting / pause / error / ended` 更重要
- 需要 `sourceProbe` 判断流是否仍可达
- 自动恢复偏向 `reload`

这里要特别避免误判：

- `sourceProbe` 成功，只能说明 `m3u8` 地址可访问
- 不能说明：
  - 直播真的恢复推流
  - 小程序 `video` 已经开始正常解码
  - 业务计时可以恢复

所以 `m3u8` 恢复链路应始终保持：

1. `sourceProbe` 只做前置过滤
2. `play` 仍然是恢复黄金信号
3. 业务恢复仍要经过页面层/会话层统一门禁

### 3.0.1 `sourceProbe` 成功但仍不能恢复业务计时的典型场景

这是 Android 真机排查里最容易误判的一类场景。

#### 场景 A：源可达，但播放器未真正恢复解码

表现：

- `sourceProbe` 返回成功
- `play()` 也可能成功调用
- 但没有稳定 `play` 信号，或后续很快 `waiting/pause`

结论：

- 只能说明网络上 URL 还活着
- 不能恢复 watch session
- 不能恢复奖励计时

#### 场景 B：源可达，但页面仍处于中断态

例如：

- 错误弹层未完全清理
- 页面处于 `PageHide / NetworkDown / AudioInterruption`
- 仍有活跃中断源

结论：

- probe 成功也只能说明“恢复候选条件更好”
- 不能绕过页面层统一恢复门禁

#### 场景 C：源可达，但当前还是直播语义，不是回放语义

例如：

- `m3u8` 仍然处于直播恢复中
- 还没真正切到 `mp4` 回放
- 此时如果误把 probe 成功当成“稳定恢复”，容易导致：
  - 奖励提前解锁
  - 锚点提前补偿
  - 未推流场景误上传

#### 场景 D：页面恢复时 probe 成功，但业务只应恢复播放器，不应立即恢复计时

`useLiveRoomPage.ts:2943-2992` 已经体现了这个问题：

- 页面恢复前先探测流源
- probe 成功后先尝试 `playerBridge.play()`
- 同步 HealthMonitor

但这一步仍然更偏向“播放器恢复尝试”，不是“业务计时立即恢复授权”。

所以后续的 watch / reward 恢复，仍必须经过：

- 会话确认
- 稳定播放判断
- 中断源清理

### 3.0.2 `sourceProbe` 在各层的角色分工

为了避免后续继续混淆，建议统一按下面理解：

#### 页面层 `useLiveRoomPage`

- 角色：恢复编排器
- `sourceProbe` 用途：在恢复前判断是否值得继续 `play/reload`

#### `M3u8ActiveProbeRecovery`

- 角色：主动探测恢复流程封装
- `sourceProbe` 用途：短观察窗后的前置探测

#### `MpLiveM3u8PlaybackStrategy`

- 角色：m3u8 直播策略执行器
- `sourceProbe` 用途：waiting / autoRetry 前置过滤

#### `PlaybackResumeChecker`

- 角色：统一恢复检查器
- `sourceProbe` 用途：同步判定失败后的异步补充验证

#### `PlayerHealthMonitor`

- 角色：播放健康状态机
- `sourceProbe` 用途：区分“真异常”和“假异常/瞬时卡顿”

统一原则应为：

- `sourceProbe` 负责“源此刻是否可达”
- `play/playableSignal/timeupdate/session-confirmed` 负责“播放器是否真的恢复”
- `resumePageActivities / resumePlaybackRelatedActivities / resumeRewardActivities` 负责“业务是否允许恢复”

#### `mp4` 直播回放策略

对应：

- `MpLiveReplayMp4PlaybackStrategy`
- `useLiveRoomPage.ts` 中所有 `mp-live-replay-mp4` 分支

特征：

- `timeupdate / currentTime` 是主恢复证据
- `progress` 可作为补充活动信号
- `waiting` 更像普通 buffering
- 自动恢复偏向 `play/seek`
- 手动恢复偏向 `reload`

#### 对本次问题的实际影响

所以这批问题不能混成一句“播放相关 Android 有问题”。

更准确的说法应该是：

- 直播结束前后的 `m3u8` 真直播链路，问题集中在事件抖动、结束信号重复、`sourceProbe` 只代表可达性而不代表可恢复播放、切回放幂等不足
- 切到 `mp4` 回放后，问题集中在 `timeupdate/currentTime` 迟到、恢复确认不一致、倒计时/锚点恢复时机不稳

对应到具体链路，最明显的三个结构性问题是：

### 3.1 直播转回放存在多入口抢占

`switchToLivePlayback()` 当前被两个事件源驱动：

- `handleEnded()`：`useLiveRoomPage.ts:4619`
- `handleStateChange(2004/2006)`：`useLiveRoomPage.ts:4645`

Android 下断流/结束时，`ended + 2004 + 2006` 可能连续到达，导致：

- 多次尝试切回放
- 重复重建播放器
- 重复刷新页面状态
- 重复触发 `PLAYBACK_REFRESHED`

现有 `strategySwitchDebounceUntil` 是“切换后防抖”，不是“切换前幂等”，只能缓解，不能根治。

### 3.2 回放恢复是分层半同步，且混合了 `m3u8 -> mp4` 两种策略语义

当前恢复分成三层：

- 页面播放层：`useLiveRoomPage.ts`
- watch session：`useLiveWatchSession.ts`
- 奖励活动层：`useRewardTracks.ts`

虽然 `onPlaybackRefreshed()` 已在 `useLiveRoomPage.ts:5590` 附近重置：

- `hasConfirmedPlaybackOnce`
- `initSessionArmed`
- `initSessionRunning`
- 恢复/重试状态

但奖励层仍走自己的恢复节奏：

- `PLAYBACK_REFRESHED` 后 1 秒先“解冻显示层”
- 4 秒后 fallback 做完整 `resumeActivity()`

见 `useRewardTracks.ts:803-850`。

这会出现典型的“半恢复态”：

- UI 不再冻结
- 但 `isTracking` 还没恢复
- 奖励倒计时显示停在旧值
- 完播补偿 watcher 未必重新命中

这里的本质问题是：

- 页面层已经从 `m3u8` 直播策略切到 `mp4` 回放策略
- 但业务层的恢复编排还残留了部分“直播恢复”语义
- 没完全切换到“以 `timeupdate/currentTime` 为主证据”的回放恢复模型
- 同时 `m3u8` 侧 `sourceProbe` 的成功语义也不能直接延续到 `mp4` 回放恢复上

### 3.3 奖励主弹窗与积分到账通知是双通道并行

当前同时存在：

- 主奖励弹窗链路：`useRewardTracks`
- 积分到账通知链路：`useLivePointsNotice`

虽然 `markRewardAsPresented()` 会把当前 rewardData 对应的 suppress key 写入集合，见 `useLivePointsNotice.ts:464-497`，但 `POINTS_CHANGE` 是独立异步事件：

- 入口：`useLivePointsNotice.ts:314-369`
- 只要 `ruleType / points / continuousDay / scopeKey` 没精确命中 suppress key，就会再次入队

因此会出现：

- 合并弹窗先弹
- 1 秒后积分通知再弹
- 会员等级红包和积分顺序错乱
- 红包与积分未正确合并

## 4. 新问题分析

### 4.1 重新刷新页面没有记录锚点数据

#### 现象

- 页面刷新后未形成预期锚点记录
- 后续还会连带影响“重新进入直播间从头计时”

#### 代码证据

- `useLiveWatchSession.flush()` 会调用 `reporter.forceReportProgress()`：`useLiveWatchSession.ts:754-760`
- `WatchLifecycleOrchestrator.cleanup()` 会在退出时尝试补最后一段进度：`WatchLifecycleOrchestrator.ts:571-597`
- 但 cleanup 存在守卫：
  - `effectiveSeconds >= 2` 才执行 `forceReportProgress`
  - 否则直接跳过，见 `585-588` 行

#### 根因判断

回放切换后到“新回放真正稳定确认”之间有一段窗口：

1. 页面层已切到回放
2. 但 `isTracking` 还未完全恢复
3. 这时如果用户刷新/离开
4. cleanup 可能拿到较小 `effectiveSeconds`
5. 触发 `<2s` 守卫，导致未补增量锚点

这不是 cleanup 守卫错，而是“回放切换后的刷新前兜底时机”不够稳。

#### 修复建议

不要直接删掉 `<2s` 守卫。

建议改为：

1. 保留 `<2s` 防脏锚点保护
2. 新增“真实历史增量”判断
3. 在回放切换后、刷新前，如果：
   - `detail.watchSec`
   - 或 `engine.getEffectiveWatchSeconds()`
   已明显大于旧基线，则允许补一次强制上报

换句话说，是否允许补偿，不只看“本轮累计秒数”，还要看“是否已经形成可信历史进度增量”。

### 4.2 断流回放后刷新页面倒计时冻结

#### 现象

- 断流生成回放后，刷新页面，奖励倒计时停住

#### 代码证据

- `useLiveRoomPage.ts:5590-5609`
  - 回放刷新时重置播放会话
- `useRewardTracks.ts:803-850`
  - 收到 `PLAYBACK_REFRESHED` 后：
    - 1 秒后先解冻显示层
    - 4 秒后 fallback 完整恢复
- `resumeActivity()` 在 `914-960` 行

#### 根因判断

当前恢复语义混合了两种事：

- “把 UI 解冻”
- “把业务倒计时真正恢复”

在 Android 上如果新 mp4 没及时产出稳定 `timeupdate/progress`，会出现：

- 显示层已经解冻
- 但 `isTracking` 仍然没起来
- `resumeActivity()` 的数据刷新与 tracking 状态仍不同步

所以表现为“倒计时冻结”。

#### 修复建议

把恢复拆成明确两层：

1. 显示恢复
2. 业务恢复

业务恢复增加统一门禁，并且这个门禁必须明确切换到 `mp4` 回放语义：

- `hasConfirmedPlaybackOnce === true`
- 或 `videoProgressStreak >= 2`
- 或统一 `PlaybackResumeChecker` 给出 `playback-stable`

未满足稳定条件时：

- 允许 UI 不冻结
- 但不恢复真实奖励计时

### 4.3 重新刷新回放页面时，页面会刷新几次

#### 现象

- 回放页面会连续刷新多次

#### 代码证据

- `handleEnded()`：`useLiveRoomPage.ts:4619`
- `handleStateChange()`：`useLiveRoomPage.ts:4645`

都可能触发 `switchToLivePlayback()`。

#### 根因判断

这是最明确的重复触发问题，而且主要发生在 `m3u8` 直播结束阶段：

- 同一轮直播结束 / 断流
- Android 连续抛出多个结束类事件
- 多入口同时触发同一切换动作

后果是：

- 多次切回放
- 多次重建播放器
- 多次回放初始化
- 多次 `PLAYBACK_REFRESHED`

#### 修复建议

优先级最高。

建议引入前置幂等锁，而不是再补 debounce：

1. 增加 `isSwitchingToPlayback`
2. 增加 `lastPlaybackSwitchToken`
3. `switchToLivePlayback()` 入口先 CAS 判重：
   - 已切换中直接返回
   - 当前已 `hasLivePlayback===1` 且播放源已是回放，也直接返回
4. 保留单主触发源
   - 推荐 `statechange(2004/2006)` 为主
   - `ended` 仅兜底

同时建议补日志区分：

- `ended -> switch attempt`
- `statechange:2004 -> switch attempt`
- `statechange:2006 -> switch attempt`
- `sourceProbe preflight result`

否则 Android 真机上很难区分到底是“结束信号重复”还是“可达性探测误导了恢复链路”。

## 5. 未修复问题分析

### 5.1 合并奖励弹窗后，1 秒后仍单独再弹；红包未并入总弹窗

#### 代码证据

- 主弹窗在 `useRewardTracks.ts`
- 积分通知在 `useLivePointsNotice.ts:314-369`
- 抑制主弹窗重复逻辑在 `useLivePointsNotice.ts:464-497`

#### 根因判断

这是“主奖励弹窗”和“积分 IM 事件通知”双写造成的结构性问题。

当前 suppress 逻辑依赖：

- `scopeKey`
- `noticeType`
- `points`
- `continuousDay`

只要 IM 事件字段和 rewardData 不完全对齐，就仍会入队。

此外，红包与积分的合并仍依赖：

- `sourceIndex`
- 或“同时间节点”

当会员等级红包、普通红包、完播积分来自不同源字段时，容易漏配。

#### 修复建议

前移到数据层，不要继续靠展示层 suppress 补洞：

1. `useRewardData` 生成稳定的“奖励组 id”
2. `useRewardTracks` 按奖励组 id 进行红包/积分配对
3. `useLivePointsNotice` 只处理真正独立的积分到账通知
4. 已被主奖励弹窗消费的奖励组，IM 事件入口直接丢弃，不再入队后 suppress

### 5.2 完播条件剩 5s 时没有触发 5 分钟锚点补偿数据

#### 代码证据

- 边沿 watcher：`useRewardTracks.ts:643-661`
- 状态型补偿：`useRewardTracks.ts:752-771`

#### 根因判断

当前虽然已经比纯边沿触发更好，但仍有两个限制：

1. 只在 `isTracking=true` 时才会走 `tryTriggerCompletionAnchor()`
2. 当前 completion 项必须已正确恢复到轨道当前项

Android 回放切到 `mp4` 后容易出现：

- 当前项先丢再建
- remaining 直接跳到 `<=5`
- 或 watcher 的 `prev` 已不是 completion 项

这会错过补偿时机。

#### 修复建议

保留现有逻辑，再补一个更显式的状态判定：

- 当前存在 completion 项
- `remaining <= 5`
- `effectiveWatchSeconds >= completionThreshold - 5`
- 本会话未触发过

也就是说：

- 既支持边沿触发
- 也支持“恢复后直接落在 5 秒窗口内”的状态触发

### 5.3 断流生成回放后，重新进入直播间，倒计时从头开始计数

#### 代码证据

- `useRewardData.activateRewardFlow(force)` 保留基线：`306-347` 行
- `useLiveWatchSession.setup()` 保留同课程更大基线：`603` 行附近

#### 根因判断

你们已经做了本地保底，但主数据源仍依赖服务端锚点。

如果刷新前锚点没落库：

- 服务端 `watchSec` 还是旧值
- 新会话初始化时本地基线不够稳定
- 最终还是会从头计

它本质上是“问题 4.1 的下游表现”。

#### 修复建议

先修“刷新前锚点不落库”。

再加一层短期本地回放基线缓存：

- key: `courseId + videoEntityId + playbackUrlSignature`
- 写入时机：`PLAYBACK_REFRESHED`、`pageHide`、`cleanup` 前
- 恢复时机：`setup()` 与服务端 `watchSec` 取 `max`

注意：

- 这只是补偿，不应替代服务端锚点

### 5.4 未开播但已到开播时间，出现生成回放标识后奖励开始倒计时；退出触发锚点补偿

#### 代码证据

- 奖励展示解锁：`useLiveRoomFeatures.ts`
  - 初始：直播课默认未解锁
  - `isTracking` 变 `true` 后解锁，见 `72-81` 行
- `hasLivePlayback` 变为 `1` 时，`useRewardTracks.ts:856-877` 会做解冻

#### 根因判断

这里的核心不是“到了开播时间”，而是“未真实推流但沿用了直播恢复语义，某些条件被误满足”。

尤其是真直播 `m3u8` 场景，如果 Android 误产生：

- 假 PLAYING
- 假 progress
- 假恢复

则可能导致：

- `isTracking` 被拉起
- 奖励展示被解锁
- 退出时走锚点补偿

这里还要补一条：

- 即使 `sourceProbe` 成功，也不能据此认为“未推流场景已可恢复”

因为 `sourceProbe` 只代表 URL 可达，不代表直播流已经形成稳定可播画面。

#### 修复建议

把“奖励解锁”和“真实推流确认”绑定得更紧：

真直播场景增加显式门禁：

- `courseStatus === success`
- 且存在真实播放证据

在未真实推流阶段，即使：

- 到了开播时间
- 有待生成回放标识
- `hasLivePlayback` 即将变化

也不允许：

- 奖励倒计时启动
- 锚点补偿上报

建议抽一个统一能力：

- `canUploadAnchor()`
- `canActivateRewardActivities()`

不要散落在页面层 if 判断。

### 5.5 断流之后生成回放后，倒计时没有恢复计数

#### 根因判断

和新问题 4.2 同根。

本质上是：

- 页面层已切到回放
- 奖励层知道 `PLAYBACK_REFRESHED`
- 但 watch / reward 恢复条件仍部分停留在直播语义，而没有完全转成 `mp4` 回放语义

导致“切换成功”和“业务恢复成功”之间断层。

#### 修复建议

建议统一恢复门禁到一份口径：

- 推荐使用现有 `PlaybackResumeChecker`
- `playback-not-stable` 时：
  - watch 不恢复
  - reward 不恢复
- `playback-stable` 时：
  - 一次性恢复 watch + reward

### 5.6 问题所属阶段映射

这一组问题建议不要再按“页面现象”混看，而是要按“当前处于直播阶段、切回放阶段、还是回放稳定阶段”拆开。

| 问题 | 所属阶段 | 主要流格式 | 关键链路 | 当前判断 |
| --- | --- | --- | --- | --- |
| 4.1 刷新页面没有记录锚点数据 | 回放刷新/退出阶段 | `mp4` | `PLAYBACK_REFRESHED -> watch/reward 基线恢复 -> flush/cleanup` | 更偏业务基线丢失与刷新前兜底不足 |
| 4.2 断流回放后刷新页面倒计时冻结 | `m3u8 -> mp4` 切换阶段 | 先 `m3u8` 后 `mp4` | `switchToLivePlayback -> PLAYBACK_REFRESHED -> resumeActivity` | 页面已切回放，但业务恢复仍停留在直播语义 |
| 4.3 刷新回放页面会刷新几次 | 切回放阶段 | `m3u8 -> mp4` | `ended/statechange(2004/2006) -> switchToLivePlayback` | 多入口抢占，Android 下被重复事件放大 |
| 5.1 合并奖励弹窗后仍被单独弹窗覆盖 | 奖励并发阶段 | 与流格式弱相关 | `completion reward popup` 与 `POINTS_CHANGE` 并行 | 双通道并行消费，抑制时机偏后 |
| 5.2 剩 5s 未触发 5 分钟锚点补偿 | 奖励倒计时边界阶段 | 与流格式弱相关 | `remainingSeconds watcher -> tryTriggerCompletionAnchor` | 过度依赖边沿触发，Android 抖动下容易漏 |
| 5.3 生成回放后重新进入，倒计时从头开始 | 回放重进阶段 | `mp4` | `进入页面 -> 基线恢复 -> resume watch/reward` | 与 4.1、4.2 同根，基线/恢复门禁未统一 |
| 5.4 未推流但到开播时间，出现回放标识后奖励开始倒计时，退出还补锚点 | 直播未开播阶段 | `m3u8` 语义未成立 | `hasLivePlayback watcher -> 奖励解冻/锚点补偿` | 把“有回放标识”误当成“可激活奖励/可上传锚点” |
| 5.5 断流后生成回放后，倒计时没有恢复计数 | `m3u8 -> mp4` 切换阶段 | 先 `m3u8` 后 `mp4` | `PLAYBACK_REFRESHED -> 显示解冻 -> 业务恢复` | 与 4.2 同根，属于半恢复态 |

从修复视角看，基本可以分成三类：

1. `m3u8` 直播阶段问题
   - 4.3
   - 5.4
2. `m3u8 -> mp4` 切换阶段问题
   - 4.2
   - 5.3
   - 5.5
3. 奖励与锚点业务层问题
   - 4.1
   - 5.1
   - 5.2

这三类里，第二类优先级最高，因为它会直接放大第一类和第三类的问题观感。

### 5.7 Android 真机事件时序梳理

这一节的目的不是复述代码，而是明确 Android 真机上的“事件先后顺序”和“哪些事件不能直接当业务恢复依据”。

#### 5.7.1 `m3u8` 真直播阶段

典型链路：

1. Android `video` 先后出现 `waiting / pause / error / statechange:2006 / ended` 中的一种或多种。
2. `PlayerHealthMonitor` 或页面层进入短观察窗口，而不是立刻判定彻底失败。
3. 观察窗口内可能触发 `sourceProbe`。
4. `sourceProbe` 成功后，只说明 `m3u8` 地址当前可达。
5. 后续仍要继续 `play()`、`reload()` 或等待新的 `play` 信号。
6. 如果此时后端已经生成回放 URL，`ended` 与 `statechange(2004/2006)` 可能同时把页面推向 `switchToLivePlayback()`。
7. Android 下这几个事件可能补发、乱序、重复，导致切回放入口被重复命中。

这里必须固定一个认知：

- `sourceProbe.ok === true` 不是恢复成功
- `play` 才是 `m3u8` 恢复里的黄金信号
- `ended/statechange` 也不是“只会来一次”的可信单次信号

这正是 4.3 会出现“刷新几次”的根因背景。

#### 5.7.2 `m3u8 -> mp4` 切回放阶段

典型链路：

1. `switchToLivePlayback()` 成功，页面语义从直播切到回放。
2. 页面层发出 `PLAYBACK_REFRESHED`。
3. `useRewardTracks` 先执行“1 秒后显示解冻”。
4. 再额外挂一个“4 秒后兜底 `resumeActivity()`”。
5. 但 watch session、奖励倒计时、弹窗恢复并不是在同一个时刻确认成功。

因此当前真实状态经常是：

- 页面看起来已经切成回放
- 倒计时 UI 可能已经解冻
- 但业务层仍未拿到足够的 `mp4` 恢复证据

这就是 4.2 和 5.5 的“半恢复态”本质。

#### 5.7.3 `mp4` 回放稳定阶段

典型链路：

1. 页面已经处于回放语义。
2. `loadedmetadata / canplay` 可能先来，也可能不稳定。
3. 真正更可信的恢复证据是 `timeupdate + currentTime` 连续推进。
4. 页面层基于连续真实进度，补做 confirmed。
5. confirmed 成立后，watch session 与 reward 才应该统一恢复。

这里要特别强调：

- 对 `mp4` 回放，不应再沿用 `m3u8` 的恢复语义
- `sourceProbe` 也不应该成为 `mp4` 回放恢复成功的依据
- “显示解冻”不等于“watch/reward 已恢复计数”

这也是为什么文档前面一直强调：

- 小程序底层统一是 `video`
- 但 `m3u8` 和 `mp4` 的恢复证据、重试策略、业务门禁必须分开看

#### 5.7.4 对修复方案的直接约束

基于上面的时序，后续改动应满足下面四条约束：

1. `switchToLivePlayback()` 必须单飞，不能允许 `ended + statechange` 并发重入。
2. `PLAYBACK_REFRESHED` 只能表示“页面已切回放”，不能直接表示“业务已恢复”。
3. `mp4` 回放恢复必须以连续 `timeupdate/currentTime` 为主证据。
4. 奖励、watch、锚点上传都要挂在同一份恢复门禁上，不能再各自放宽。

## 6. 修复优先级

### P0

1. 直播转回放前置幂等锁
2. 收敛 `switchToLivePlayback()` 触发源
3. 明确 `m3u8 -> mp4` 切换后的恢复语义边界

直接收益：

- 解决“页面刷新几次”
- 解决一部分重复初始化
- 降低后续所有回放恢复问题的放大效应

### P1

1. 统一回放恢复门禁
2. 明确区分“显示解冻”和“业务恢复”
3. 按 `mp4` 回放策略统一恢复证据为 `timeupdate/currentTime`

直接收益：

- 解决回放后倒计时冻结
- 解决回放后不恢复计数
- 降低 Android 下半恢复态

### P1

1. 完播 5 秒补偿改为“边沿 + 状态双触发”

直接收益：

- 解决剩 5 秒补偿遗漏

### P2

1. 奖励组模型前移到 `useRewardData`
2. `useLivePointsNotice` 从“补 suppress”改为“入口即丢弃已消费奖励组”

直接收益：

- 解决合并弹窗后再次被覆盖
- 解决红包/积分未正确合并

### P2

1. 刷新前锚点兜底
2. 本地短期回放基线缓存

直接收益：

- 解决刷新后锚点丢失
- 解决重新进入从头计时

## 7. 最小改造建议

建议本轮只动以下文件：

- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPage.ts`
- `src/subPackages/JTLive/pages/index/hooks/useRewardTracks.ts`
- `src/subPackages/JTLive/pages/index/hooks/useLivePointsNotice.ts`
- `src/subPackages/JTLive/pages/index/hooks/useRewardData.ts`
- `src/subPackages/JTLive/modules/player/strategies/createPlaybackStrategy.ts`
- `src/subPackages/JTLive/modules/player/strategies/MpLiveReplayMp4PlaybackStrategy.ts`
- `src/subPackages/JTLive/modules/player/strategies/MpLiveM3u8PlaybackStrategy.ts`

谨慎小改：

- `src/subPackages/JTLive/pages/index/hooks/useLiveWatchSession.ts`
- `src/subPackages/JTLive/modules/watch/WatchLifecycleOrchestrator.ts`

不建议本轮重做整个 watch session 状态机，原因：

- 当前主问题集中在“回放切换”和“奖励层并发入口”
- 状态机整体并未失控
- 大改风险高于收益

## 8. 推荐落地顺序

### 第一轮

- 给 `switchToLivePlayback()` 加单飞锁
- 收敛 `ended/statechange` 双入口
- 给 `PLAYBACK_REFRESHED` 恢复链加统一稳定门禁

### 第二轮

- 改 5 秒完播补偿为双触发
- 修正刷新前锚点兜底

### 第三轮

- 奖励组数据模型前移
- 积分通知从“事后 suppress”改为“入口丢弃”

## 9. 验证建议

### 9.1 Android 真机必测

- 直播中断流后自动生成回放
- 回放刚生成时立即刷新页面
- 回放页面反复进入/退出
- 断网/弱网恢复后回放继续播放

### 9.2 奖励链路必测

- 完播积分
- 连续完播积分
- 首次观看积分
- 普通红包
- 会员等级红包
- 红包 + 积分同节点合并弹窗

### 9.3 关键验证点

- `PLAYBACK_REFRESHED` 一次切换只触发一次有效恢复
- 页面不出现重复刷新 / 重复初始化
- 回放恢复后 `isTracking` 能重新拉起
- 倒计时显示恢复后能继续真实计数，不只是停留旧值
- 完播前剩 5 秒一定触发一次锚点补偿
- 退出未推流直播间不会上传锚点
- 主奖励弹窗出现后，不会再被积分通知二次覆盖

## 10. 最终结论

这批问题的主矛盾不是“Android 播放器本身不行”，而是：

- Android 更容易把现有代码里的时序弱点放大

最关键的三个修复方向是：

1. 直播转回放幂等化
2. 基于“小程序统一 `video`，且 `m3u8` 通过 `sourceProbe` 只做可达性检查”的前提，重做恢复门禁统一化
3. 奖励主弹窗与积分通知去双写化

只要这三点收住，剩余问题基本都会收敛到局部修补，而不是继续扩散。

## 11. 可以直接开工的开发拆分清单

这一节不是新分析，而是把前面的结论压缩成“可以直接分配给开发”的任务项。

### 11.1 第一轮开发：先收敛切回放链路

目标：

- 先解决 4.2、4.3、5.5
- 先消掉 Android 下最明显的“页面刷新几次”“倒计时冻结”“倒计时不恢复”

主要文件：

- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPage.ts`
- `src/subPackages/JTLive/pages/index/hooks/useRewardTracks.ts`

建议任务拆分：

1. `useLiveRoomPage.ts`
   - 给 `switchToLivePlayback()` 增加单飞锁或代际锁
   - 保证 `ended`
   - `statechange:2004`
   - `statechange:2006`
   - 这几个入口在同一轮切换里只能成功执行一次

2. `useLiveRoomPage.ts`
   - 把“页面已切回放”和“业务已恢复”拆成两个明确阶段
   - `PLAYBACK_REFRESHED` 只表示页面资源已切换，不再隐含 watch/reward 已恢复

3. `useRewardTracks.ts`
   - `handlePlaybackRefreshed()` 里的“1 秒显示解冻”和“4 秒兜底恢复”要接入统一门禁
   - 没有拿到 `mp4` 稳定证据前，只能解 UI，不应恢复业务计数

4. `useRewardTracks.ts`
   - `resumeActivity()` 改成统一受“回放已稳定”控制
   - 不允许 `PLAYBACK_REFRESHED` 一来就直接进入完整恢复

建议交付标准：

- Android 真机断流生成回放后，页面只发生一次有效切换
- 刷新回放页时，不再连续刷新几次
- 倒计时不会停在旧值不动
- 倒计时恢复后是真实继续计数，不是假解冻

### 11.2 第二轮开发：收敛奖励并发与 5 秒补偿

目标：

- 解决 5.1、5.2
- 把奖励链路从“双通道并行 + 事后补 suppress”收回到“单次消费”

主要文件：

- `src/subPackages/JTLive/pages/index/hooks/useRewardTracks.ts`
- `src/subPackages/JTLive/pages/index/hooks/useLivePointsNotice.ts`
- `src/subPackages/JTLive/pages/index/hooks/useRewardData.ts`

建议任务拆分：

1. `useRewardData.ts`
   - 前移奖励组装逻辑
   - 把红包、积分、连续观看积分、会员等级红包这些奖励归并成统一奖励组语义

2. `useLivePointsNotice.ts`
   - 从“主弹窗出现后再 suppress”改成“入口就丢弃已被主奖励组消费的积分事件”
   - `markRewardAsPresented()` 不再只做事后标记，而要能参与入口判定

3. `useRewardTracks.ts`
   - 主奖励弹窗的数据源必须覆盖红包和积分，不允许红包继续游离在主组外
   - 解决“先弹积分，再弹合并弹窗”或“先弹合并弹窗，1 秒后再被覆盖”的问题

4. `useRewardTracks.ts`
   - `tryTriggerCompletionAnchor()` 改成“边沿 + 状态双触发”
   - 不再只依赖 remaining 秒数恰好跨过 5 秒这一瞬间

建议交付标准：

- 完播奖励只弹一次，不再被单独积分或红包二次覆盖
- 红包和积分能稳定合并进总奖励弹窗
- 剩余 5 秒时，无论 Android 事件抖动如何，5 分钟补偿都能稳定触发一次

### 11.3 第三轮开发：补刷新前锚点与重进基线

目标：

- 解决 4.1、5.3、5.4
- 让“刷新 / 退出 / 重进”的基线与锚点上传行为稳定下来

主要文件：

- `src/subPackages/JTLive/pages/index/hooks/useLiveWatchSession.ts`
- `src/subPackages/JTLive/modules/watch/WatchLifecycleOrchestrator.ts`
- `src/subPackages/JTLive/pages/index/hooks/useRewardTracks.ts`

谨慎小改：

- `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPage.ts`

建议任务拆分：

1. `useLiveWatchSession.ts`
   - 刷新前增加锚点兜底
   - 对回放阶段的 watch 基线做短期本地保留

2. `WatchLifecycleOrchestrator.ts`
   - `cleanup()` 阶段增加更严格的上传门禁
   - 未推流、未真正进入可追踪状态时，不允许补偿上传锚点

3. `useRewardTracks.ts`
   - `hasLivePlayback` 从 0 变 1 时，只允许解冻显示，不允许自动视为可激活奖励
   - 奖励激活要依赖真正的播放/业务门禁，而不是仅依赖回放标识

4. `useLiveWatchSession.ts`
   - 回放重进时优先恢复上次有效基线
   - 避免重新进入直播间后倒计时从头开始

建议交付标准：

- 刷新前能保住必要锚点，不再完全丢失
- 回放重进后，倒计时从上次有效基线继续
- 未推流场景退出时，不会错误上传锚点
- 仅出现“回放标识”时，不会提前启动奖励计时

## 12. 每轮开发的验收口径

为了避免修了一轮又因为口径不一致返工，建议每轮都按下面的标准验收。

### 12.1 第一轮验收口径

- 以 Android 真机为准，不以开发者工具为准
- 重点看“切换是否幂等”“业务是否真正恢复”
- 不只看 UI 是否恢复显示，要看 watch/reward 是否真实继续跑

必须通过：

- 断流生成回放后，只触发一次有效 `switchToLivePlayback()`
- `PLAYBACK_REFRESHED` 后没有重复初始化
- 回放恢复后倒计时继续真实递减

### 12.2 第二轮验收口径

- 同一个奖励节点只允许一次主呈现
- 不允许先后出现两个语义相同的奖励弹窗

必须通过：

- 合并奖励弹窗出现后，不再被单独积分/红包覆盖
- 红包不会丢出总奖励组之外
- 5 秒补偿只触发一次，不漏、不重

### 12.3 第三轮验收口径

- 重点看“退出、刷新、重进”的连续场景
- 不只验证单次进入

必须通过：

- 刷新后锚点不丢
- 重进后倒计时不从头开始
- 未推流退出时不上传锚点
- 仅有回放标识时不启动奖励计时
