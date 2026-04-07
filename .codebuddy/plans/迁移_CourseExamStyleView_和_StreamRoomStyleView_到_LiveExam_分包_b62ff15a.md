---
name: 迁移 CourseExamStyleView 和 StreamRoomStyleView 到 LiveExam 分包
overview: 将原项目 social-groups-front-mobile-1 的直播考核完整功能迁移到 store-applet 的 LiveExam 分包，包括两个核心视图组件及其所有依赖的 hooks、components 和类型定义。
todos:
  - id: migrate-hooks
    content: 迁移 Exam/hooks 所有缺失的 hooks 文件到 LiveExam/hooks/
    status: completed
  - id: migrate-common-components
    content: 迁移 Exam/components 公共组件到 LiveExam/components/
    status: completed
    dependencies:
      - migrate-hooks
  - id: migrate-streamroom-components
    content: 迁移 StreamRoomStyleView/components 所有子组件到 LiveExam/views/StreamRoomStyleView/components/
    status: completed
    dependencies:
      - migrate-hooks
  - id: migrate-views
    content: 迁移 CourseExamStyleView 和 StreamRoomStyleView 主视图并适配小程序
    status: completed
    dependencies:
      - migrate-streamroom-components
  - id: migrate-assets
    content: 迁移所需图片资源到 static/images/
    status: completed
  - id: update-index
    content: 更新 LiveExam/index.vue 使用新的视图组件
    status: completed
    dependencies:
      - migrate-views
  - id: fix-imports
    content: 修复所有导入路径和类型错误
    status: completed
    dependencies:
      - update-index
---

## 用户需求

将原项目 `social-groups-front-mobile-1/src/views/Exam` 的 `CourseExamStyleView` 和 `StreamRoomStyleView` 两个视图组件**完整迁移**到 `store-applet/src/subPackages/LiveExam` 分包中，保留原项目的所有功能（商城、福袋、抽奖、活动、评论等）。

## 产品概述

原项目是一个 H5 Web 端的直播考核系统，包含完整的功能模块：

- 视频播放与考核答题
- 福袋抽奖系统
- 转盘抽奖系统
- 活动红包系统
- 商城弹窗与支付流程
- 评论互动系统
- 虚拟人数显示
- 分享排行榜

## 核心功能

- 直播/录播课程播放与答题
- 福袋发布、参与、开奖全流程
- 转盘抽奖功能
- 新会员红包活动
- 商品展示与购买流程
- 实时评论互动

## Tech Stack

- **Framework**: Vue 3 + TypeScript + uni-app（小程序）
- **Styling**: Less/SCSS
- **State**: Pinia + Vue Reactivity
- **UI Components**: Vant Weapp

## Implementation Approach

### 迁移策略

1. **分层迁移**：先迁移基础 hooks 和工具函数，再迁移视图组件
2. **小程序适配**：所有 H5 特有 API 需适配为小程序 API
3. **依赖复用**：优先使用目标项目已有的适配版本（如 JMedia、JCoursePanel 等）

### 关键适配点

- `div/span/p` → `view/text`
- `document.getElementById` → `uni.createSelectorQuery`
- `location.href` → `uni.navigateTo` / `uni.redirectTo`
- `window.addEventListener` → `uni.onAppShow` 等
- 图片路径 `@/assets/` → `@/static/images/`
- 导入路径 `@/views/Exam/` → `./`（相对路径）

### Directory Structure

```
src/subPackages/LiveExam/
├── index.vue                    # [MODIFY] 主入口，使用新的视图组件
├── type.ts                      # [MODIFY] 补充缺失类型
├── hooks/
│   ├── useActivityProgram.ts    # [NEW] 活动程序管理
│   ├── useActivityProgramStatus.ts  # [NEW] 活动状态
│   ├── useAnswerStatus.ts       # [MODIFY] 补充方法
│   ├── useBtnWrapperHeight.ts   # [NEW] 按钮容器高度
│   ├── useCheckIn.ts            # [NEW] 签到
│   ├── useCourseId.ts           # [EXISTS]
│   ├── useExamAnswerStatus.ts   # [NEW] 考试答题状态
│   ├── useExamDetail.ts         # [MODIFY] 补充属性
│   ├── useExamShopkey.ts        # [NEW] 考试商城密钥
│   ├── useExamSystemVar.ts      # [MODIFY] 补充属性
│   ├── useFinishCountDownInterval.ts  # [NEW] 完成倒计时
│   ├── useFuyouPaystatus.ts     # [NEW] 富友支付状态
│   ├── useLocalTimeCalibration.ts     # [EXISTS]
│   ├── useLuckBag.ts            # [NEW] 福袋逻辑
│   ├── useStoreAutoDownUp.ts    # [NEW] 商品自动上下架
│   ├── useStorePopup.ts         # [NEW] 商城弹窗
│   └── useStreamIntervalData.ts # [NEW] 直播间隔数据
├── utils/
│   └── answerReturnAssert.ts    # [EXISTS]
├── views/
│   ├── CourseExamStyleView/
│   │   └── index.vue            # [NEW] 课程考试样式视图
│   └── StreamRoomStyleView/
│       ├── index.vue            # [NEW] 直播间样式视图
│       ├── style/
│       │   └── index.less       # [NEW] 样式文件
│       └── components/
│           ├── DescPopup/       # [NEW] 描述弹窗
│           ├── Lottery/         # [NEW] 转盘抽奖（含多个子组件）
│           ├── LuckBagAwardTip/ # [NEW] 福袋奖励提示
│           ├── LuckBagBtn/      # [NEW] 福袋按钮
│           ├── LuckBagPopup/    # [NEW] 福袋弹窗
│           ├── MoreBtnPopup/    # [NEW] 更多按钮弹窗
│           ├── QuestionsPopup/  # [NEW] 答题弹窗
│           ├── ShareRankingPopup/ # [NEW] 分享排行榜弹窗
│           ├── StorePopup/      # [NEW] 商城弹窗（含多个子组件）
│           └── WXOfficalStatus/ # [NEW] 微信官方状态
└── components/
    ├── ActivitityBtn/           # [NEW] 活动按钮
    ├── ActivitityOperationWrapper/ # [NEW] 活动操作包装器
    ├── CartBtn/                 # [NEW] 购物车按钮（完整版）
    ├── CourseCheckInWrapper/    # [NEW] 课程签到包装器
    ├── CourseCommentWrapper/    # [NEW] 课程评论包装器
    ├── CoursePopUp/             # [NEW] 课程弹窗
    ├── EnterBseInfoBtn/         # [NEW] 进入基本信息按钮
    ├── NewMemberHBBtn/          # [NEW] 新会员红包按钮
    ├── RequestStreamBtn/        # [NEW] 请求直播按钮
    ├── StreamStatusWidget/      # [NEW] 直播状态小部件
    └── VirtualNumber/           # [NEW] 虚拟人数
```

## Implementation Notes

1. **图片资源**：原项目 `@/assets/image/` 需复制到 `@/static/images/` 并适配路径
2. **API 调用**：检查 `@/services/api/S/` 是否有对应 API，缺失则补充
3. **类型定义**：合并原项目的 type.ts 和各组件内的类型定义
4. **样式隔离**：使用 `scoped` 避免样式污染，注意小程序不支持某些 CSS 选择器

## Agent Extensions

### SubAgent

- **code-explorer**
- Purpose: 深入分析原项目各组件的完整依赖链，确保迁移无遗漏
- Expected outcome: 生成完整的依赖关系图和迁移文件清单