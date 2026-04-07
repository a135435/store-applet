# 直播功能迁移开发指南

> **创建日期**: 2026-04-01
> **最后梳理**: 2026-04-03
> **文档定位**: 迁移蓝图、能力来源、模块边界
> **当前实现状态**: 以 [任务跟踪文档](./TASK_TRACKING.md) 为准

---

## 📁 文档索引

### 🚀 实施与跟踪

| 序号 | 文档 | 说明 |
|------|------|------|
| 00 | [迁移实施指南](./00-迁移实施指南.md) | **⭐ 必读** - 总览、策略、步骤 |
| TRACK | [任务跟踪文档](./TASK_TRACKING.md) | **⭐ 最新现状** - 基于 `src/subPackages/JTLive` 的代码核对结论 |
| 09 | [API接口汇总](./09-API接口汇总.md) | 统一 API 接口清单 |
| 10 | [Socket消息定义](./10-Socket消息定义.md) | 统一消息格式定义 |
| 15 | [Core层依赖说明](./15-Core层依赖说明.md) | BasePlayer 和 CommentList 的依赖分析 |
| 16 | [适配器实现指南](./16-适配器实现指南.md) | 适配器完整代码实现 |
| 17 | [BasePlayer修改指南](./17-BasePlayer修改指南.md) | BasePlayer 修改说明和精简版 |

### 📦 可复用功能文档

| 序号 | 文档 | 复用程度 | 功能来源 |
|------|------|---------|----------|
| 01 | [评论互动系统](./01-可复用-评论互动系统.md) | ⭐⭐⭐⭐⭐ 95% | `📦 复用-录播` |
| 02 | [答题考核系统](./02-可复用-答题考核系统.md) | ⭐⭐⭐⭐⭐ 90% | `📦 复用-录播` |
| 03 | [商品展示系统](./03-可复用-商品展示系统.md) | ⭐⭐⭐⭐ 85% | `📦 复用-录播` |
| 04 | [权限控制系统](./04-可复用-权限控制系统.md) | ⭐⭐⭐⭐⭐ 95% | `📦 复用-录播` |
| 05 | [营销激励系统](./05-可复用-营销激励系统.md) | ⭐⭐⭐⭐⭐ 95% | `📦 复用-录播` |

### 🆕 目标蓝图（实际已部分落地）

| 序号 | 文档 | 原始定位 | 当前情况 |
|------|------|---------|----------|
| 11 | [签到模块](./11-新增-签到模块.md) | `📖 参考-H5` - 视频播放随机签到 | 🟡 已有随机弹窗版，但未完全按 Socket 方案落地 |
| 12 | [抽奖模块](./12-新增-抽奖模块.md) | `📖 参考-H5` - 转盘抽奖 | ❌ 未落地 |
| 13 | [福袋模块](./13-新增-福袋模块.md) | `📖 参考-H5` - 评论参与抽奖 | ❌ 未落地 |
| 14 | [直播播放器](./14-新增-直播播放器.md) | `📦 复用-livecore` | ✅ 已落地到 JTLive 分包 |

---

## 📌 当前代码现状（2026-04-03）

| 能力 | 现状 | 说明 |
|------|------|------|
| 初始化与入口承接 | ✅ 已完成 | `pages/check/index.vue`、`useLiveRoomPageSession.ts`、`useLiveBootstrap.ts`、`useLiveInit.ts` 已形成完整链路 |
| 状态处理 | ✅ 已完成 | 已处理 `FECountDown`、`notConfirm`、`FEExpriration` 等业务态，`initStatus` 与业务状态分离 |
| 播放器 / 评论 / IM | ✅ 已完成 | BasePlayer、CommentList、IM 初始化、在线人数轮询均已接线 |
| 权限控制 | 🟡 基础版完成 | `usePermission.ts` 与评论发送拦截已落地，管理侧 UI 尚未接 `canManageComment` / `canKickUser` / `canMuteUser` |
| 答题 | 🟡 基础版完成 | `useLiveAnswer.ts`、`QuestionsPopup`、奖励弹窗已接线，并已支持进度驱动自动弹题，仍缺实时推题 / Socket 驱动 |
| 商品 | 🟡 部分完成 | `useLiveStore.ts`、`StorePopup` 已落地，但 `handleGoodsAction()` 仍是占位实现 |
| 营销激励 | 🟡 基础版完成 | 优惠券、红包、完播奖励、积分提示已接入 |
| 签到 | 🟡 部分完成 | 已有随机弹窗签到方案，与文档里的 Socket 方案不完全一致 |
| 抽奖 / 福袋 / 连麦 | ❌ 未开始 | 仅见零散常量 / 资源痕迹，未形成 Hook、组件与页面接线 |

---

## 🔍 当前与蓝图的主要差异

1. `README` 原始规划里的阶段三能力，不再是“仅待验证”，而是大多已经有基础实现。
2. 阶段四并非完全未开始，签到能力已经提前以简化版方式接入。
3. 权限控制不能简单判定为“全部完成”，当前仅完成角色判断和互动权限控制，缺少评论管理、踢人、禁言等页面级闭环。
4. 商品、答题、营销的主要缺口不是“有没有页面”，而是是否具备实时驱动、跳转闭环和完整联调能力；其中答题已补到进度驱动自动弹题。

---

## 📊 功能模块来源对照表（更新版）

| 功能模块 | 主要来源 | JTLive 当前实现 | 备注 |
|---------|---------|----------------|------|
| 初始化与状态承接 | `📦 复用-录播` + `📖 参考-H5` | ✅ 已完成 | 已覆盖入口中转、参数解析、详情加载、状态映射 |
| 直播播放器 | `📦 复用-livecore` | ✅ 已完成 | 当前落点为 `src/subPackages/JTLive/components/player/BasePlayer.vue` |
| 评论系统 | `📦 复用-录播` + `📦 复用-livecore` | ✅ 已完成 | 评论列表、IM 连接、历史消息、在线人数均已接线 |
| 权限控制 | `📦 复用-录播` | 🟡 基础版完成 | 角色、观看、发言权限已落地，管理权限未形成 UI 闭环 |
| 答题系统 | `📦 复用-录播` | 🟡 基础版完成 | 弹窗与奖励已实现，缺实时推题 |
| 商品系统 | `📦 复用-录播` | 🟡 部分完成 | 商品列表可用，商品动作和推送链路未补齐 |
| 营销激励 | `📦 复用-录播` | 🟡 基础版完成 | 优惠券、红包、完播奖励、积分提示已实现 |
| 签到模块 | `📖 参考-H5` | 🟡 部分完成 | 当前实现为观看进度驱动的随机弹窗 |
| 抽奖模块 | `📖 参考-H5` | ❌ 未实现 | 仅见消息枚举等零散痕迹，未形成页面能力 |
| 福袋模块 | `📖 参考-H5` | ❌ 未实现 | 仅见资源痕迹，未形成页面能力 |
| 连麦模块 | `📖 参考-H5` | ❌ 未实现 | 仅见 API 注释和播放器模式痕迹，未形成房间能力 |

---

## 🎯 核心组件（必须复用）

### BasePlayer.vue - 统一播放器

**来源**: `📦 复用-livecore`

**源路径**: `livecore-extract/ui/components/core/player/player-engine/internal/BasePlayer.vue`

**当前落点**: `src/subPackages/JTLive/components/player/BasePlayer.vue`

**价值**:
- ✅ 三端统一：H5 + 小程序 + APP
- ✅ 智能选择：根据流类型自动切换 `live-player` / `video`
- ✅ 格式支持：M3U8 / FLV / RTMP / MP4 自动检测
- ✅ 生产验证：已在生产环境使用

### CommentList - 评论列表

**来源**: `📦 复用-livecore`

**源路径**: `livecore-extract/ui/components/core/comment/CommentList/index.vue`

**当前落点**: `src/subPackages/JTLive/components/comment/CommentList/index.vue`

**价值**:
- ✅ z-paging 聊天记录模式
- ✅ 消息队列处理
- ✅ 新消息提示
- ✅ 昵称脱敏

---

## 📂 当前目录结构（已落地）

```text
src/subPackages/JTLive/
├── pages/
│   ├── check/index.vue
│   └── index/
│       ├── index.vue
│       └── hooks/
│           ├── useLiveRoomPageSession.ts
│           ├── useLiveBootstrap.ts
│           ├── useLiveInit.ts
│           ├── useLiveRoomUI.ts
│           └── useLiveRoomFeatures.ts
├── components/
│   ├── player/BasePlayer.vue
│   ├── comment/CommentList/index.vue
│   ├── answer/QuestionsPopup/index.vue
│   ├── store/StorePopup/index.vue
│   ├── marketing/
│   ├── checkin/CourseCheckInPopup/index.vue
│   └── reward/
├── hooks/usePermission.ts
├── modules/
│   ├── im/
│   └── player/
└── services/api/
```

---

## 📝 快速复用清单（当前真实路径）

### 页面初始化与状态链路

```text
src/subPackages/JTLive/pages/check/index.vue
src/subPackages/JTLive/pages/index/hooks/useLiveRoomPageSession.ts
src/subPackages/JTLive/pages/index/hooks/useLiveBootstrap.ts
src/subPackages/JTLive/pages/index/hooks/useLiveInit.ts
src/subPackages/JTLive/pages/index/hooks/useLiveRoomUI.ts
src/subPackages/JTLive/pages/index/hooks/useLiveWatchProgress.ts
```

### 房间功能装配层

```text
src/subPackages/JTLive/pages/index/hooks/useLiveRoomFeatures.ts
src/subPackages/JTLive/pages/index/hooks/useLiveAnswer.ts
src/subPackages/JTLive/pages/index/hooks/useLiveStore.ts
src/subPackages/JTLive/pages/index/hooks/useLiveCoupon.ts
src/subPackages/JTLive/pages/index/hooks/useLiveRedPacket.ts
src/subPackages/JTLive/pages/index/hooks/useCompletionReward.ts
src/subPackages/JTLive/pages/index/hooks/useLiveCheckIn.ts
src/subPackages/JTLive/pages/index/hooks/useLivePointsNotice.ts
```

### IM 与权限

```text
src/subPackages/JTLive/hooks/usePermission.ts
src/subPackages/JTLive/pages/index/hooks/useIMConnect.ts
src/subPackages/JTLive/modules/im/stores/comment.ts
src/subPackages/JTLive/components/comment/CommentList/index.vue
```

### 当前仍需补齐的能力

```text
商品动作闭环（详情 / 下单 / 跳转）
评论管理侧 UI（删除评论 / 禁言 / 踢人）
实时推题 / 商品推送 / Socket 化签到
抽奖 / 福袋 / 连麦
```

---

## ⚠️ 注意事项

1. 本文档保留“迁移蓝图”属性，不再单独维护日常进度，真实进度请查看 [TASK_TRACKING.md](./TASK_TRACKING.md)。
2. 初始化链路已前置处理 `state / scene`、登录补偿、会员地区限制、课程状态映射，后续评估问题时不要再按旧骨架文档判断。
3. 权限能力目前只有 Hook 层和评论发送校验闭环，不能把“有权限字段”直接等同于“有管理功能页面”。
4. 当前签到实现是观看进度驱动的随机弹窗方案，不等同于 H5 / 文档中的 Socket 驱动方案。
5. 商品、答题、营销虽然已有基础实现，但仍需以后端联调场景确认是否真正达到业务闭环。

---

## 📌 功能来源标识说明

| 标识 | 含义 | 开发量 |
|------|------|--------|
| `📦 复用-录播` | 直接复用现有录播代码 | 0 |
| `📦 复用-livecore` | 直接使用 livecore-extract 组件 | 需引入依赖 |
| `📖 参考-H5` | 参考 H5 Exam 直播实现 | 需适配小程序 |
| `📖 参考-livecore` | 参考 livecore-extract 设计 | 需适配业务 |
| `🆕 新增` | 全新开发 | 完整开发 |

---

**文档维护者**: AI Assistant
**最后更新**: 2026-04-03
