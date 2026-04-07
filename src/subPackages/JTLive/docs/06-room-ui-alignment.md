# JTLive 直播入口 UI 对齐记录

> 最后更新: 2026-04-05

> 补充说明: 若需要查看基于 `src/subPackages/S/Demo/views/StreamRoomStyleView/index.vue` 的详细逐项对比，请继续阅读 `07-stream-room-style-comparison.md`。

## 背景

JTLive 直播模式入口需要向录播直播间 `src/subPackages/S/Demo/views/StreamRoomStyleView/index.vue` 靠齐，但不能把录播页面级组件整页搬入 JTLive。原因是两边的页面上下文、状态编排和业务数据契约已经分叉。

## 复用结论

| 能力 | 结论 | 说明 |
| --- | --- | --- |
| 异常状态弹窗 | 直接复用 | 已接入 `JPopupNotice` / `JPopupNoticeNew`，统一异常态与权限态视觉。 |
| 经营信息 | 薄适配复用 | 复用录播 UI 结构，JTLive 补齐 `studioOperateInfoId` / `studioOperateInfoDTO` 后接入。 |
| 反馈 | 独立实现，复用接口与文案 | 录播 `ComplainBtn` 强依赖 `S/Demo` 页面缓存、红包倒计时定位和页面状态，因此在 JTLive 单独实现入口与参数组装。 |
| 商品 | 不直接复用 | JTLive 已走 `useLiveStore` 装配链路。 |
| 优惠券 | 不直接复用 | JTLive 已走 `useLiveCoupon` 装配链路。 |
| 积分 | 不直接复用 | JTLive 使用 `PointsNotice`，与录播 `JPointNoticeV2` 交互模型不同。 |
| 答题 | 不直接复用 | JTLive 使用 `QuestionsPopup`，与录播页面内嵌答题结构不同。 |
| 完播奖励 | 不直接复用 | JTLive 已走 `useCompletionReward` 链路。 |

## 本次执行

### 1. 入口与状态弹窗

- 直播入口布局已改为“底部输入区 + 右侧功能组”。
- 异常状态与权限弹窗已复用录播弹窗组件。
- 初始化阶段不直接渲染业务状态弹窗，统一使用 `uni.showLoading` 作为页面加载反馈。
- 顶部返回入口不再单独占用 `room-stage__topbar`，改为并入左侧头像卡区域，并使用状态栏高度作为顶部偏移。

### 2. 经营信息

- 在 `JTLiveCourseDetail` 中补齐经营信息字段。
- 在 `useLiveBootstrap` 中把直播详情返回的经营信息映射到 JTLive 响应式状态。
- 新增 JTLive 经营信息组件，复用录播弹窗样式，改为读取 JTLive 页面上下文。

### 3. 反馈

- 复用录播投诉项配置与投诉提交接口。
- 去掉对 `S/Demo` 的 `useCountDownHB`、`useExamDetail` 和 `courseDto` 结构依赖。
- 在 JTLive 中单独提供右侧固定反馈按钮，参数改为从 `liveCourseDetailReactive`、`liveInfo`、`officialState` 组装。
- 反馈入口仅在直播正常内容态展示；异常态、权限态弹窗出现时自动收起，避免与统一后的状态弹窗叠层。
- 反馈按钮位置：页面级挂载（`pages/index/index.vue`），固定在右侧 `top: 244px`，避免与底部输入区和右侧功能组抢占空间。

### 4. 后续建议

- 反馈按钮不要直接引入录播 `ComplainBtn`，应拆成”投诉项配置 + 接口提交 + JTLive 定位样式”三层。
- 商品、优惠券、积分、答题、完播奖励继续保留 JTLive 自有业务组件，只做视觉和入口层对齐，不替换底层实现。

## 补充说明

### 1. IM 会话治理（2026-04-05 新增）

JTLive 与录播 `S/Demo` 共享腾讯云 IM SDK 实例，需要跨分包协调唯一会话持有权：

- **唯一会话门闩**：通过 `src/utils/im-session-registry.ts` 实现 `acquireExclusiveIMSession` / `releaseExclusiveIMSession`，同一时刻只允许一个分包持有 IM。
- **串行操作队列**：`useIMConnect.ts` 中实现 `enqueueOperation`，确保 `disconnect -> reconnect` 严格串行，避免旧连接未释放就启动新连接。
- **页面生命周期区分**：
  - `onHide / onShow`：只处理观看进度暂停/恢复，以及”直播 IM 被其它分包抢占后”的补连。
  - `cleanup / onUnload`：代表真正离房，负责退出 IM、回收播放器、上报离房。
- **SDK 监听引用保存**：`legacy/useIMSDK.ts` 保存并复用 SDK 监听函数引用，避免 `off(() => {})` 无效解绑导致重复监听。

### 2. 观看进度生命周期（2026-04-05 新增）

观看进度计时与页面生命周期绑定，区分”暂离”与”真正离房”：

- **页面隐藏时**（`onHide`）：
  - 调用 `pauseForPageHide()` 暂停计时器
  - 上报当前累积进度（兜底上报）
- **页面显示时**（`onShow`）：
  - 调用 `resumeForPageShow()` 恢复计时器（如果之前正在播放）
  - 尝试恢复被抢占的 IM 连接
- **页面卸载时**（`onUnload`）：
  - 调用 `cleanup()` 真正离房
  - 停止计时、上报最终进度、退出 IM、上报离房事件

关键实现文件：
- `pages/index/hooks/useLiveWatchProgress.ts`：独立管理观看进度计时、缓存和上报
- `pages/index/hooks/useLiveInit.ts`：编排页面生命周期与进度 Hook 的联动
- `pages/index/hooks/useLiveRoomPageSession.ts`：页面级会话管理，注入 `onPageHide` / `onPageShow` 回调
