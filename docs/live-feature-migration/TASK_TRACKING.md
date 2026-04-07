# JTLive 直播分包 - 任务跟踪文档

> **创建时间**: 2026-04-02
> **最后更新**: 2026-04-03
> **核对基准**: `src/subPackages/JTLive` + `docs/live-feature-migration/*` + 直播 / 录播分析文档
> **当前判断**: 阶段三主体完成，阶段四已有部分能力前置落地
> **整体进度**: 约 75%（按 README 全量蓝图估算）

---

## 📌 当前结论

1. JTLive 已经不是“只完成骨架”的状态，初始化、播放器、评论、IM、在线人数、状态处理链路都已落地。
2. 初始化和状态处理应判定为“已完成”，因为入口中转、参数解析、详情加载、业务态映射、页面展示态拆分都已成链。
3. 权限控制应判定为“基础版完成”，而不是“全量完成”，当前已有角色判断和互动权限控制，但没有评论管理、禁言、踢人等页面级闭环。
4. 答题、商品、营销也不是“待复制 / 待验证”的空白状态，而是已经有基础实现，当前缺的是实时驱动、业务动作闭环和联调验证。
5. 阶段四并非 0%，签到已经以随机弹窗方式接入；抽奖、福袋、连麦仍未开始。

---

## 📊 总体进度概览

| 阶段 | 状态 | 完成度 | 说明 |
|------|------|--------|------|
| **阶段一：核心组件引入** | ✅ 已完成 | 100% | BasePlayer、CommentList、Core 层能力都已落地到 JTLive |
| **阶段二：评论 / IM 适配** | ✅ 已完成 | 100% | IM 初始化、评论 Store、在线人数轮询、发送节流均已接线 |
| **阶段三：复用现有功能** | 🟡 基础版完成 | 85% | 初始化、状态、权限、答题、商品、营销已落地，但仍有闭环缺口 |
| **阶段四：新增互动模块** | 🟡 部分开始 | 20% | 签到已实现简化版，抽奖 / 福袋 / 连麦未开始 |

---

## 📋 详细对齐情况

### 1. 初始化与状态处理 ✅

- [x] **入口中转页** `src/subPackages/JTLive/pages/check/index.vue`
  - 已处理 `state / scene` 入口、`sgLogin`、已登录刷新、未登录补登录、登录后统一跳转。
  - 已处理会员地区禁入校验。

- [x] **页面会话编排** `src/subPackages/JTLive/pages/index/hooks/useLiveRoomPageSession.ts`
  - 已负责页面参数解析、初始化触发、页面卸载清理、分享路径拼装。

- [x] **启动引导** `src/subPackages/JTLive/pages/index/hooks/useLiveBootstrap.ts`
  - 已处理系统变量、`state / liveId` 解析、直播详情加载、时间校准、观看进度恢复。
  - 已处理 `FECountDown`、`notConfirm`、`FEExpriration` 等业务态映射。

- [x] **初始化总控** `src/subPackages/JTLive/pages/index/hooks/useLiveInit.ts`
  - 已处理播放器初始化、IM 初始化、进房 / 退房、在线人数轮询、评论发送节流。
  - `initStatus` 已和业务态分离，业务态不再直接判定为初始化失败。

- [x] **页面展示态** `src/subPackages/JTLive/pages/index/hooks/useLiveRoomUI.ts`
  - 已按课程状态、是否结束、登录态、禁言态生成页面标题、输入框禁用态和占位文案。

- [x] **观看进度适配** `src/subPackages/JTLive/pages/index/hooks/useLiveWatchProgress.ts`
  - 已使用 `completionTime` 作为直播完播阈值，不再沿用纯录播口径。

**结论**: 初始化和状态处理已经形成完整链路，当前主要需求不是“补初始化”，而是做业务场景回归验证。

---

### 2. 权限控制 🟡

- [x] **角色归类** `src/subPackages/JTLive/hooks/usePermission.ts`
  - 已提供 `isMember`、`isAdmin`、`isDealer`、`isStreamer`、`isGuest`、`isLoggedIn`。

- [x] **基础权限判断** `src/subPackages/JTLive/hooks/usePermission.ts`
  - 已提供 `canSpeak`、`canManageComment`、`canKickUser`、`canMuteUser`、`hasViewPermission`、`canInteract`。

- [x] **页面互动拦截** `src/subPackages/JTLive/pages/index/hooks/useLiveInit.ts`
  - 评论发送已校验登录态、评论开关、禁言状态、发送频率。

- [x] **禁言状态承接** `src/subPackages/JTLive/modules/im/stores/comment.ts`
  - 已有禁言 / 全员禁言相关状态存储能力。

- [ ] **管理侧 UI 接线**
  - 当前未看到删除评论、禁言用户、踢人等页面入口与操作链路。

- [ ] **评论管理闭环**
  - 虽然 Hook 层有管理权限字段，但页面层未形成完整管理能力。

**结论**: 权限控制已具备“观看 + 发言 + 互动限制”基础能力，但还不能视为直播管理能力已完整落地。

---

### 3. 答题系统 🟡

- [x] **答题能力接线** `src/subPackages/JTLive/pages/index/hooks/useLiveAnswer.ts`
  - 已处理答题入口、题目展示、选项选择、提交状态、奖励弹层。

- [x] **答题弹窗组件** `src/subPackages/JTLive/components/answer/QuestionsPopup/index.vue`
  - 页面级弹窗组件已存在。

- [x] **答题奖励弹窗** `src/subPackages/JTLive/components/reward/AnswerRewardPopup/index.vue`
  - 答题奖励展示组件已存在。

- [x] **观看进度联动**
  - 提交答题前已与观看进度同步逻辑联动。

- [x] **自动弹题 / 进度驱动**
  - 已基于后端可选 `questionTriggerSeconds` 字段或当前答题可提交阈值，在条件满足时自动弹出答题面板。

- [ ] **实时推题 / Socket 驱动**
  - 当前仍未看到后端已确认的答题推送协议，现阶段不应宣称已完成 Socket 化。

- [ ] **完整联调验证**
  - 仍需结合真实直播场景验证题目触发时机、提交流程和奖励结果。

**结论**: 答题已具备“入口 + 自动触发 + 提交 + 奖励”的基础闭环，但仍未对齐到“Socket 实时推题型直播答题”的完整方案。

---

### 4. 商品系统 🟡

- [x] **商品入口与弹窗** `src/subPackages/JTLive/pages/index/hooks/useLiveStore.ts`
  - 已根据商品开关、位置、模板 ID 控制商品入口和弹窗显示。

- [x] **商品列表组件** `src/subPackages/JTLive/components/store/StorePopup/index.vue`
  - 商品列表弹窗已存在。

- [x] **列表加载**
  - 已接入商品列表查询接口。

- [ ] **商品动作闭环**
  - `handleGoodsAction()` 当前仍是 Toast 占位，没有详情 / 下单 / 跳转闭环。

- [ ] **商品推送**
  - 当前未看到基于 Socket 的商品实时推送链路。

- [ ] **购物车 / 下单**
  - 当前未看到直播间内购物车或购买闭环实现。

**结论**: 商品能力当前可定义为“列表展示完成，业务动作未完成”。

---

### 5. 营销激励 🟡

- [x] **优惠券** `src/subPackages/JTLive/pages/index/hooks/useLiveCoupon.ts`
- [x] **红包** `src/subPackages/JTLive/pages/index/hooks/useLiveRedPacket.ts`
- [x] **完播奖励** `src/subPackages/JTLive/pages/index/hooks/useCompletionReward.ts`
- [x] **积分提示** `src/subPackages/JTLive/pages/index/hooks/useLivePointsNotice.ts`

- [ ] **更复杂营销活动**
  - 抽奖、福袋及其奖励链路未实现。

- [ ] **实时活动驱动**
  - 当前未看到统一的 Socket 活动编排对齐到文档方案。

**结论**: 营销基础模块已接线，但活动体系仍停留在基础版。

---

### 6. 签到 / 阶段四能力 🟡

- [x] **签到 Hook** `src/subPackages/JTLive/pages/index/hooks/useLiveCheckIn.ts`
  - 当前实现是基于观看进度和随机时间点计算触发。

- [x] **签到弹窗** `src/subPackages/JTLive/components/checkin/CourseCheckInPopup/index.vue`
  - 组件已存在，并已接入房间弹层互斥控制。

- [x] **房间特性总装配** `src/subPackages/JTLive/pages/index/hooks/useLiveRoomFeatures.ts`
  - 已统一编排签到、答题、商品、红包、奖励等弹层显隐。

- [ ] **Socket 化签到方案**
  - 当前实现和文档里的 Socket 驱动方案并不一致。

- [ ] **福袋**
  - 当前仅见资源痕迹，未形成 Hook、组件与页面接线。

- [ ] **抽奖**
  - 当前仅见消息枚举等零散痕迹，未形成 Hook、组件与页面接线。

- [ ] **连麦**
  - 当前仅见 API 注释和播放器模式痕迹，未形成直播房间能力。

**结论**: 阶段四不能再写“0% / 暂不实现”，更准确的说法是“签到已部分落地，其余未开始”。

---

## 🔧 API / 能力接入情况

| 类别 | 现状 | 备注 |
|------|------|------|
| 初始化接口 | ✅ 已接入 | 系统变量、官方 `state` 反查、直播详情、观看进度恢复均已串起来 |
| 房间接口 | ✅ 已接入 | 进房、退房、在线人数轮询已落地 |
| IM / 评论接口 | ✅ 已接入 | IM 登录、评论发送、历史评论、禁言状态已有实现 |
| 商品接口 | 🟡 部分接入 | 商品列表已接入，商品动作未闭环 |
| Socket 驱动业务 | 🟡 部分接线 | 评论链路可用，但实时推题、商品推送、Socket 化签到未见完整落地 |

---

## 📝 待补齐与待验证

### 高优先级

1. 补权限管理 UI，把 `canManageComment` / `canKickUser` / `canMuteUser` 变成真实页面能力。
2. 补商品动作闭环，明确商品详情、跳转和下单路径。
3. 明确答题、商品、签到是否需要 Socket 驱动，并补齐与文档一致的实时触发链路。
4. 做一次真实直播场景回归，确认初始化、状态切换、评论发送、奖励弹层是否互斥正常。

### 中优先级

1. 统一阶段四能力边界，确定签到保留现方案还是改成文档方案。
2. 决定是否继续实现抽奖、福袋、连麦。
3. 梳理营销模块的统一活动编排，避免多个弹层各自维护时序。

### 低优先级

1. 做高频评论和长时观看场景下的性能回归。
2. 进一步核对文档中的旧路径和旧阶段表述，避免再次失真。

---

## 🎯 下一步建议

1. 先把 `README.md` 和本文件作为“现状基线”，后续任务拆分都基于这两个文档继续推进。
2. 下一轮优先补“权限管理 UI + 商品动作闭环”，这是最容易形成认知偏差的两块。
3. 再决定是否要按 `10-Socket消息定义.md` 把答题、商品、签到统一改造成 Socket 驱动。
4. 抽奖、福袋、连麦建议单独立项，不要继续混在“已迁移能力”里描述。

---

## 📊 风险评估

| 风险项 | 等级 | 说明 | 建议 |
|--------|------|------|------|
| 文档与代码认知不一致 | 高 | 旧文档会误导阶段判断和任务优先级 | 统一以本文件和 `README.md` 为准 |
| 权限能力被高估 | 中 | Hook 有权限字段，但页面未接线 | 按“基础权限”和“管理能力”拆开描述 |
| 业务闭环被高估 | 中 | 商品、答题、签到已有页面，但未必具备实时联动和完整联调 | 按“基础版完成”标记，不写成全量完成 |
| 阶段四范围失控 | 中 | 签到已部分落地，但抽奖 / 福袋 / 连麦未明确排期 | 单独确认范围和优先级 |

---

## 📚 相关文档

- [README.md](./README.md) - 迁移蓝图与能力来源总览
- [00-迁移实施指南.md](./00-迁移实施指南.md) - 详细步骤
- [09-API接口汇总.md](./09-API接口汇总.md) - API 清单
- [10-Socket消息定义.md](./10-Socket消息定义.md) - Socket 消息定义
- [11-新增-签到模块.md](./11-新增-签到模块.md)
- [12-新增-抽奖模块.md](./12-新增-抽奖模块.md)
- [13-新增-福袋模块.md](./13-新增-福袋模块.md)

---

## 📈 更新日志

### 2026-04-03

- ✅ 基于 `src/subPackages/JTLive` 实际代码重写任务跟踪文档
- ✅ 更正“阶段三仍在验证中”的旧判断
- ✅ 更正“阶段四 0% / 签到暂不实现”的旧判断
- ✅ 明确初始化、状态处理已经完整落地
- ✅ 明确权限控制当前仅为基础版完成
- ✅ 明确商品、答题、营销已存在基础实现但仍有闭环缺口

### 2026-04-02

- ✅ 创建任务跟踪文档
- ⚠️ 初版内容已过时，不能再作为真实进度依据

---

**文档维护者**: AI Assistant
**最后更新**: 2026-04-03
