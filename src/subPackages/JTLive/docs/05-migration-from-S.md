# JTLive 与 S 分包复制关系分析

> 最后更新: 2026-04-03

## 概述

JTLive 分包在开发过程中，从 S 分包（社群业务）复制了部分代码作为基础，并在此基础上进行了架构重构和功能增强。本文档记录了这些复制关系，便于后续维护和代码同步。

## 复制关系总览

| 类别 | 文件对数量 | 复制程度 |
|------|-----------|---------|
| IM 服务相关 | 4 对 | 完全复制 |
| Hooks | 2 对 | 完全复制 |
| 工具函数 | 4 对 | 完全复制 |
| **总计** | **10 对** | - |

---

## 详细复制清单

### 1. IM 服务相关

#### 1.1 API 服务层

| S 分包路径 | JTLive 分包路径 |
|-----------|----------------|
| `src/subPackages/S/services/api/IM.ts` | `src/subPackages/JTLive/services/api/im.ts` |

**判断依据：**
- JTLive 文件头部明确标注：`@copyFrom src/subPackages/S/services/api/IM.ts`
- 相同的 API 枚举定义（`IMCommentApi`、`IMLiveEventEnum`、`IMNetworkStateEnum`）
- 相同的 API 函数（`getHistoryComment`、`genUserSign`、`imSendComment`、`getAppInfo`、`getBannedMemberList`）

#### 1.2 IM SDK 封装

| S 分包路径 | JTLive 分包路径 |
|-----------|----------------|
| `src/subPackages/S/Demo/hooks/useIMSDK.ts` | `src/subPackages/JTLive/modules/im/legacy/useIMSDK.ts` |

**判断依据：**
- `IMSDK` 类完全复制
- 相同的方法：`_initIM`、`login`、`logout`、`joinGroup`、`customSend`、`bindIMSDkEvent`、`on`、`removeListener`、`emits`
- 相同的事件监听逻辑

#### 1.3 IM 评论实例

| S 分包路径 | JTLive 分包路径 |
|-----------|----------------|
| `src/subPackages/S/Demo/components/CourseCommentWrapper/hooks/useIMComment.ts` | `src/subPackages/JTLive/modules/im/legacy/useIMComment.ts` |

**判断依据：**
- `IMLiveInstance` 类完全复制
- 相同的方法：`initAccount`、`onAddListener`、`initImSendComment`、`sendComment`、`getMessageList`、`messageProcessFn`、`operateIMSendComment`

#### 1.4 消息提示 Hook

| S 分包路径 | JTLive 分包路径 |
|-----------|----------------|
| `src/hooks/S/useMessage.ts` | `src/subPackages/JTLive/modules/im/legacy/useMessage.ts` |

**判断依据：**
- JTLive 文件头部明确标注：`@copyFrom src/hooks/S/useMessage.ts`
- 相同的函数返回结构：`createMessageSuccess`、`createMessagePrimary`、`createMessageDanger`、`createMessageInfo`、`createMessageError`、`createMessageWarning`、`createMessageExportSuccess`、`destoryMessage`

---

### 2. Hooks

#### 2.1 时间校准 Hook

| S 分包路径 | JTLive 分包路径 |
|-----------|----------------|
| `src/subPackages/S/Demo/hooks/useLocalTimeCalibration.ts` | `src/subPackages/JTLive/hooks/useLocalTimeCalibration.ts` |

**判断依据：**
- 相同的模块级变量 `diff`/`_diff`
- 相同的三个函数：`calcDiff`、`getDateAfterCalibration`、`getDateAfterCalibrationFormat`
- JTLive 版本添加了 JSDoc 注释

---

### 3. 工具函数

#### 3.1 日期工具

| S 分包路径 | JTLive 分包路径 |
|-----------|----------------|
| `src/utils/S/dateUtils.ts` | `src/subPackages/JTLive/utils/dateUtils.ts` |

**判断依据：**
- 相同的枚举定义：`TimeFormat`、`DateTimeNameEnum`、`DataTypeValueEnum`
- 相同的对象：`dataTimes`、`dateTimeList`、`dateTypeList`
- 相同的函数：`getTimeRangeByType`、`getDate`、`getDateRangeByNumber`、`getDateCountdownText`、`formatTimeToCommentDisplay`、`twoDigits`、`convertToISO8601CST`、`formatRelativeDate`、`getAdjustedTime`、`formateTimeInfo`、`getTimeDiff`、`createTimeFormat`

#### 3.2 通用工具

| S 分包路径 | JTLive 分包路径 |
|-----------|----------------|
| `src/utils/S/commonUtils.ts` | `src/subPackages/JTLive/utils/commonUtils.ts` |

**判断依据：**
- 相同的函数：`duplicateNewCopy`、`getRandomValByRange`、`OngoingTimeSecond`、`randomSleep`、`hidePhoneNumber`、`createDummyId`、`timeoutPromise`、`formatVideoTime`、`transExamUrl`、`transMemberSignupUrl`、`generateRandomString`、`replaceSubdomain`、`getRandomUrl`、`getRandomWXOauthDomain`、`getWxAuthType`、`getRandomQWOauthDomain`

#### 3.3 URL 工具

| S 分包路径 | JTLive 分包路径 |
|-----------|----------------|
| `src/utils/S/urlUtils.ts` | `src/subPackages/JTLive/utils/urlUtils.ts` |

**判断依据：**
- JTLive 文件头部明确标注：`@copyFrom src/utils/S/urlUtils.ts（精简版）`
- 相同的函数：`parseUrlParams`、`getSPlatformPrefix`

#### 3.4 答题断言工具

| S 分包路径 | JTLive 分包路径 |
|-----------|----------------|
| `src/subPackages/S/Demo/utils/answerReturnAssert.ts` | `src/subPackages/JTLive/utils/answerReturnAssert.ts` |

**判断依据：**
- 相同的类型守卫函数：`isHBAndPointsReturn`、`isNewHBRulesBanedReturn`、`isAfterCourseSyncReturn`、`isAlreadyGetHBTodayReturn`、`isOldHBRulesBanedReturn`、`isErrorAnswerReturn`

---

## JTLive 新增架构

JTLive 在复制代码的基础上，新增了以下架构：

### 1. 核心基础设施 (`core/`)

| 目录 | 使用状态 | 使用位置 | 职责 |
|------|---------|---------|------|
| `core/event/` | ✅ 使用中 | `CommentList/index.vue` | 事件总线，聊天滚动到底部 |
| `core/cleanup/` | ⚠️ 未使用 | - | 清理管理器已定义但未集成 |
| `core/adapters/` | ⚠️ 仅类型 | `message-dispatcher.ts` | 仅类型导入，实现未使用 |
| `core/service-locator/` | ✅ 使用中 | `useComment.ts` | 服务定位器，获取 CommentManager |
| `core/queue/` | ✅ 使用中 | `message-dispatcher.ts` | 控制消息队列 |
| `core/utils/env` | ✅ 使用中 | `usePlayer.ts`, `store.ts` | 小程序环境判断 |
| `core/utils/error` | ✅ 使用中 | `usePlayer.ts` | 异步包装工具 |
| `core/constants/` | ✅ 使用中 | 多处 | PlayerType 常量 |
| `core/types/` | ✅ 使用中 | 多处 | PlayerError 类型 |

### 2. 模块化设计 (`modules/`)

| 目录 | 使用状态 | 使用位置 | 职责 |
|------|---------|---------|------|
| `modules/im/core/service.ts` | ✅ 使用中 | `useComment.ts` | CommentManager 服务 |
| `modules/im/stores/comment.ts` | ✅ 使用中 | 多处 | Pinia 评论状态管理 |
| `modules/im/hooks/useComment.ts` | ✅ 使用中 | `CommentList/index.vue` | 重构版评论 Hook |
| `modules/im/legacy/*` | ✅ 使用中 | `useIMConnect.ts` | 旧代码兼容层 |
| `modules/player/*` | ✅ 使用中 | `usePlayerControl.ts` | 播放器模块 |

### 3. 待处理项

| 模块 | 问题 | 建议 |
|------|------|------|
| `core/cleanup/` | 已定义未使用 | 集成到页面卸载流程，或移除 |
| `core/adapters/` | 仅类型引用 | 评估是否需要完整实现，或移除 |

### 3. 页面级 Hooks (`pages/index/hooks/`)

| 文件 | 职责 |
|------|------|
| `useLiveInit.ts` | 初始化总控 |
| `useLiveBootstrap.ts` | 启动引导 |
| `useLiveRoomPageContext.ts` | 页面级 Context |
| `useLiveRoomFeatures.ts` | 功能装配 |

---

## 维护建议

### 代码同步策略

1. **Bug 修复同步**
   - 如果在 S 分包中发现并修复了 Bug，需同步到 JTLive 的 `legacy/` 目录
   - 如果在 JTLive 中修复了 Bug，评估是否需要同步回 S 分包

2. **新功能开发**
   - JTLive 的新功能应优先在新架构中开发（`modules/im/core/`、`modules/player/`）
   - 避免在 `legacy/` 目录中添加新代码

3. **废弃计划**
   - `legacy/` 目录中的代码是过渡期的兼容代码
   - 后续应逐步迁移到新架构，最终删除 `legacy/` 目录

### 标记规范

复制文件应在文件头部添加 `@copyFrom` 标记：

```typescript
/**
 * @copyFrom src/subPackages/S/services/api/IM.ts
 * @description 说明是否有修改（如：精简版、添加注释等）
 */
```

---

## UI 组件说明

**JTLive 的 UI 组件是重新设计的，没有从 S 分包复制。**

| 对比项 | JTLive 组件 | S 分包组件 | 差异说明 |
|--------|-------------|-----------|----------|
| **评论组件** | `CommentList` | `StreamRoomComments` | z-paging 聊天记录模式 vs scroll-view 列表 |
| **积分提示** | `PointsNotice` | `JPointNoticeV2` | 简洁弹窗 vs 复杂多类型展示 |
| **优惠券** | `CouponPopup` | `CouponBtn` | 列表式弹窗 vs 按钮+单卡弹窗 |
| **答题组件** | `QuestionsPopup` | `CourseQuestionsWrapper` | van-popup 弹窗 vs 页面内嵌 |
| **描述弹窗** | `DescPopup` | `CourseDescWrapper` | 独立弹窗组件 vs 包装器组件 |
| **红包弹窗** | `RedPacketPopup` | `CountDownHbBtn` | 弹窗展示 vs 按钮+倒计时 |

**设计差异：**
- JTLive 使用 `van-popup` 作为弹窗容器，统一交互体验
- JTLive 采用 BEM 命名规范（如 `questions-popup__header`）
- JTLive 组件更精简，职责单一
- S 分包组件功能更复杂，包含更多业务场景

---

## 附录：复制文件快速索引

```
S 分包                              JTLive 分包
─────────────────────────────────────────────────────────────────
services/api/IM.ts            →    services/api/im.ts
Demo/hooks/useIMSDK.ts        →    modules/im/legacy/useIMSDK.ts
Demo/components/CourseCommentWrapper/hooks/useIMComment.ts
                              →    modules/im/legacy/useIMComment.ts
Demo/hooks/useLocalTimeCalibration.ts
                              →    hooks/useLocalTimeCalibration.ts
Demo/utils/answerReturnAssert.ts
                              →    utils/answerReturnAssert.ts
─────────────────────────────────────────────────────────────────
src/hooks/S/useMessage.ts     →    modules/im/legacy/useMessage.ts
src/utils/S/dateUtils.ts      →    utils/dateUtils.ts
src/utils/S/commonUtils.ts    →    utils/commonUtils.ts
src/utils/S/urlUtils.ts       →    utils/urlUtils.ts
```
