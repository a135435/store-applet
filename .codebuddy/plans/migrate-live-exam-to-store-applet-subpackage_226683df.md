---
name: migrate-live-exam-to-store-applet-subpackage
overview: 将 `social-groups-front-mobile-1` 的直播观看页（Exam）迁移到 `store-applet` 新分包 `subPackages/LiveExam`，先交付最小可用（核心播放+互动+路由入口），并保留后续补齐完整能力的扩展点。
todos:
  - id: audit-live-chain
    content: 使用[subagent:code-explorer]核对直播迁移依赖闭环与MVP边界
    status: completed
  - id: wire-liveexam-routing
    content: 新增LiveExam路由与分包注册并同步pages配置
    status: completed
    dependencies:
      - audit-live-chain
  - id: build-liveexam-entry
    content: 实现LiveExam入口页并接入state/desc与分享进入流程
    status: completed
    dependencies:
      - wire-liveexam-routing
  - id: migrate-stream-room-mvp
    content: 迁移直播间视图与评论答题商品弹层核心能力
    status: completed
    dependencies:
      - build-liveexam-entry
  - id: integrate-api-state
    content: 对接S直播API与缓存锚点并补齐异常状态处理
    status: completed
    dependencies:
      - migrate-stream-room-mvp
  - id: connect-stream-list
    content: 改造直播列表跳转新分包并完成主链路回归验证
    status: completed
    dependencies:
      - integrate-api-state
---

## User Requirements

- 将 `e:/oukeye/code/social-groups-front-mobile-1` 的直播页面迁移到 `e:/oukeye/code/store-applet` 的**新独立分包**中。
- 迁移范围包含：
- 直播观看主页面（原 `src/views/Exam/index.vue` + 直播房间视图）。
- 题目提交、评论互动、商品弹层等核心直播互动能力。
- 入口方式同时支持：
- 小程序内路由跳转进入；
- 分享卡片/外链参数（`state/desc`）进入。
- 上线策略：先完成最小可用版本（核心播放+互动），后续再补充复杂扩展能力。

## Product Overview

- 在商城小程序中新增一个直播分包页面，用户可从直播列表或分享入口进入直播间。
- 页面在视觉上延续现有直播间样式：上方视频播放区域，中下部评论与互动区，弹窗式答题/商品/状态反馈。

## Core Features

- 直播间播放与状态同步（播放、暂停、结束、进度锚点）。
- 评论互动与消息输入（含禁言/禁用状态处理）。
- 答题提交流程（答题校验、提交结果弹窗、次数与权限控制）。
- 商品相关互动（商品弹层/购物入口等 MVP 必需能力）。
- 双入口兼容（站内跳转 + `state/desc` 分享参数解析）。

## Tech Stack Selection

- 复用现有技术栈：`uni-app + Vue3 + TypeScript + Vite`。
- 复用现有直播能力基础：`src/services/api/S/stream.ts`、`src/hooks/S/useExamDeatil.ts`、`src/subPackages/S/Demo/**` 的实现模式。
- 路由与分包配置沿用现有机制：`routesMap + pagesConfig -> pages.json`。

## Implementation Approach

- 采用“**新分包承载 + MVP优先 + 渐进补齐**”策略：先打通直播主流程（播放、评论、答题、关键弹层、入口参数），再分阶段补齐复杂营销互动。
- 关键决策：

1. 新建 `LiveExam` 独立分包并接入路由体系，满足用户指定分包要求。
2. 优先复用已有 API/状态流/缓存策略，避免重复造轮子与行为偏差。
3. 控制改动面在直播链路，不改动无关页面与公共流程。

- 性能与可靠性：
- 继续使用现有分段锚点上传与本地缓存策略，避免高频无效请求。
- 关键流程保持 O(1) 状态更新 + 事件驱动，避免额外轮询开销。
- 对 `state/desc`、课程状态、权限状态做兜底，保证异常可回退。

## Implementation Notes

- 路由接入必须同时更新：`RouteName`、`routes/maps/*.map.ts`、`routes/maps/index.ts`、`config/pagesConfig.ts`，并同步 `pages.json` 产物。
- 分享入口能力需对齐现有 `subPackages/S/WebView/Check.vue` 的登录与参数处理链路，避免出现“可进入但无课程态”问题。
- 优先复用 `services/api/S/stream.ts` 与 `hooks/S/useExamDeatil.ts`，确保答题/锚点/课程状态判定一致。
- 分包依赖需避免高风险跨包耦合；如存在分包引用限制，MVP所需组件在 `LiveExam` 内落地同构实现。

## Architecture Design

- 结构保持现有分层：
- 页面层：LiveExam 分包页面（直播容器、视图切换、弹窗编排）。
- 业务层：课程详情获取、答题提交、评论互动、播放事件处理。
- 数据层：S 业务 API + 本地缓存（watchSec、videoProcess 等）。
- 数据流：入口参数解析 → 课程详情拉取 → 播放/评论/答题事件 → 接口回写与状态更新 → UI反馈。

## Directory Structure

### Directory Structure Summary

本次以“新增分包 + 路由接入 + 直播MVP页面”实现迁移，优先保证可用链路，再扩展能力。

- `e:/oukeye/code/store-applet/src/routes/enums/routeNameEnum.ts`  # [MODIFY] 新增 LiveExam 路由枚举，作为统一路由标识。
- `e:/oukeye/code/store-applet/src/routes/maps/liveExam.map.ts`  # [NEW] 新增 LiveExam 页面路由映射与页面样式配置。
- `e:/oukeye/code/store-applet/src/routes/maps/index.ts`  # [MODIFY] 汇总 liveExam.map，纳入 routesMap。
- `e:/oukeye/code/store-applet/src/config/pagesConfig.ts`  # [MODIFY] 新增 `subPackages/LiveExam` 分包与页面注册。
- `e:/oukeye/code/store-applet/src/pages.json`  # [MODIFY] 同步分包页面配置产物，确保运行时可访问。
- `e:/oukeye/code/store-applet/src/subPackages/LiveExam/index.vue`  # [NEW] LiveExam 主入口页；承载课程状态、播放事件、答题提交、弹窗控制、分享能力。
- `e:/oukeye/code/store-applet/src/subPackages/LiveExam/type.ts`  # [NEW] 直播页面枚举与类型定义（房间风格/课程状态等）以支撑分包内实现。
- `e:/oukeye/code/store-applet/src/subPackages/LiveExam/views/StreamRoomStyleView/index.vue`  # [NEW] 直播间风格视图（评论、答题入口、商品互动区）。
- `e:/oukeye/code/store-applet/src/subPackages/LiveExam/views/StreamRoomStyleView/components/*`  # [NEW] MVP所需弹层与互动组件集合（问题弹层/更多操作/商品弹层等）。
- `e:/oukeye/code/store-applet/src/pages/Stream/index.vue`  # [MODIFY] 直播列表到 LiveExam 新入口跳转联动（替换或补充原 Demo 入口）。

## Agent Extensions

### SubAgent

- **code-explorer**
- Purpose: 用于迁移前后跨目录依赖核对（路由、分包、页面、组件、API调用链）。
- Expected outcome: 输出可执行的文件改动清单与依赖闭环，降低遗漏与回归风险。