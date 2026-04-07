---
name: 继续迁移LiveExam缺失组件和逻辑修复
overview: 继续迁移LiveExam子包缺失的组件、视图、子组件目录，并修复核心逻辑错误
todos:
  - id: fix-course-exam-view
    content: 修复 CourseExamStyleView 使用 JCoursePanel 组件
    status: completed
  - id: fix-stream-room-view
    content: 修复 StreamRoomStyleView 使用 JCoursePanel 组件
    status: completed
  - id: migrate-questions-popup
    content: 迁移 QuestionsPopup 答题弹窗组件
    status: completed
    dependencies:
      - fix-stream-room-view
  - id: migrate-store-popup
    content: 迁移 StorePopup 商城弹窗组件及子页面
    status: completed
    dependencies:
      - fix-stream-room-view
  - id: migrate-lottery-module
    content: 迁移 Lottery 抽奖模块完整功能
    status: completed
    dependencies:
      - fix-stream-room-view
  - id: migrate-luckbag-components
    content: 迁移福袋相关组件（LuckBagBtn、LuckBagAwardTip）
    status: completed
    dependencies:
      - fix-stream-room-view
  - id: fix-useCheckIn-hook
    content: 修复 useCheckIn hook 的 computed 和状态同步问题
    status: completed
  - id: fix-useActivityProgram-hook
    content: 实现 useActivityProgram hook 的完整 API 调用逻辑
    status: completed
  - id: fix-useLuckBag-hook
    content: 修复 useLuckBag hook 添加播报监听和完整状态机
    status: completed
  - id: fix-index-main-entry
    content: 修复 index.vue 补充缺失的状态处理和组件集成
    status: completed
    dependencies:
      - fix-useCheckIn-hook
---

## 产品概述

继续完成 LiveExam 子包的迁移工作，修复已发现的逻辑错误，补充缺失的组件和功能，确保与原项目 Exam 模块功能一致。

## 核心功能

1. 修复视图组件，复用目标项目已有的 JCoursePanel 和 JMedia 组件
2. 迁移缺失的 StreamRoomStyleView 子组件（QuestionsPopup、StorePopup、Lottery 等）
3. 修复 hooks 中的逻辑错误（useCheckIn、useActivityProgram、useLuckBag）
4. 补充主入口 index.vue 缺失的状态处理和组件集成

## 技术栈

- 框架：uni-app + Vue 3 + TypeScript
- UI 组件：vant-weapp
- 状态管理：Pinia
- 样式：Less

## 实现方案

### 1. 视图组件修复策略

目标项目 `src/subPackages/S/components/JCoursePanel/` 已经实现了核心功能：

- JMedia 视频播放器
- CourseQuestionsWrapper 问答组件
- CourseCommentWrapper 评论组件
- StorePopup 商城弹窗
- CountDownHbBtn/CouponBtn 红包优惠券按钮

**修复方案**：让 LiveExam 的视图组件直接复用 JCoursePanel，而非创建简化版本。

### 2. 需迁移的核心子组件

| 组件 | 源路径 | 目标路径 | 优先级 |
| --- | --- | --- | --- |
| QuestionsPopup | Exam/views/StreamRoomStyleView/components/ | LiveExam/views/StreamRoomStyleView/components/ | 高 |
| StorePopup | Exam/views/StreamRoomStyleView/components/ | LiveExam/views/StreamRoomStyleView/components/ | 高 |
| Lottery | Exam/views/StreamRoomStyleView/components/ | LiveExam/views/StreamRoomStyleView/components/ | 中 |
| LuckBagBtn | Exam/views/StreamRoomStyleView/components/ | LiveExam/views/StreamRoomStyleView/components/ | 中 |
| LuckBagAwardTip | Exam/views/StreamRoomStyleView/components/ | LiveExam/views/StreamRoomStyleView/components/ | 中 |
| MoreBtnPopup | Exam/views/StreamRoomStyleView/components/ | LiveExam/views/StreamRoomStyleView/components/ | 低 |
| DescPopup | Exam/views/StreamRoomStyleView/components/ | LiveExam/views/StreamRoomStyleView/components/ | 低 |


### 3. Hooks 修复清单

| Hook | 问题 | 修复方案 |
| --- | --- | --- |
| useCheckIn | isCheckInAllSuccess 应为 computed | 改为 computed 返回 |
| useCheckIn | 缺少与 useExamStat 的集成 | 使用共享的 nowVideoTimeRef |
| useActivityProgram | 函数体为空占位 | 实现完整的 API 调用逻辑 |
| useActivityProgram | 缺少 calcProgramCountdown | 添加倒计时计算方法 |
| useLuckBag | 缺少播报监听 | 添加 eventsPoolListRef 监听 |
| useLuckBag | 缺少完整状态机 | 实现 lotteryWinNotify 等方法 |


### 4. 主入口 index.vue 修复

- 添加 `kickoff`、`closeRegister` 状态处理
- 完善 `openQRPopup()` 函数实现
- 集成 `useCheckIn` 完整逻辑
- 添加 `getCompletePointTask()` 积分任务功能

## 目录结构

```
src/subPackages/LiveExam/
├── components/                    # 公共组件（已存在，需补充）
│   ├── CourseQuestionsWrapper/    # [需创建] 问答包装器
│   ├── CourseDescWrapper/         # [需创建] 课程描述
│   ├── CountDownHbBtn/            # [需创建] 完播红包按钮
│   ├── CouponBtn/                 # [需创建] 优惠券按钮
│   └── ManagementInformation/     # [需创建] 管理信息
├── views/
│   ├── CourseExamStyleView/
│   │   └── index.vue              # [修改] 使用 JCoursePanel
│   └── StreamRoomStyleView/
│       ├── index.vue              # [修改] 使用 JCoursePanel
│       └── components/
│           ├── QuestionsPopup/    # [新建] 答题弹窗
│           ├── StorePopup/        # [新建] 商城弹窗
│           ├── Lottery/           # [新建] 抽奖模块
│           ├── LuckBagBtn/        # [新建] 福袋按钮
│           ├── LuckBagAwardTip/   # [新建] 福袋获奖提示
│           ├── MoreBtnPopup/      # [新建] 更多按钮弹窗
│           └── DescPopup/         # [新建] 描述弹窗
├── hooks/
│   ├── useCheckIn.ts              # [修改] 修复 computed 问题
│   ├── useActivityProgram.ts      # [修改] 实现完整逻辑
│   └── useLuckBag.ts              # [修改] 添加播报监听
└── index.vue                      # [修改] 补充状态处理
```

## 执行要点

1. **优先复用现有组件**：目标项目 S/components 下已有 JCoursePanel、JMedia 等核心组件
2. **适配小程序 API**：原项目使用浏览器 DOM API，需改为 uni-app API
3. **保持样式一致**：原项目使用 `div`/`img`，需改为 `view`/`image`
4. **API 路径适配**：原项目 `@/services/api/stream`，目标项目 `@/services/api/S/stream`