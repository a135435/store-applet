---
name: 修复 LiveExam 遗漏功能并完成功能对齐
overview: 按优先级修复遗漏功能：1)恢复上下架弹窗渲染 2)接入活动入口组件 3)评估CartBtn差异处理方案
todos:
  - id: restore-shelf-modals
    content: 恢复 GoodsShelveModal 和 GoodsUpModal 组件渲染及 import 语句
    status: pending
  - id: add-activity-buttons
    content: 添加活动入口组件容器，引入 ActivitityBtn 和 NewMemberHBBtn
    status: pending
    dependencies:
      - restore-shelf-modals
  - id: init-activity-program
    content: 初始化 useActivityProgram 定时器并传递数据到活动组件
    status: pending
    dependencies:
      - add-activity-buttons
  - id: verify-cartbtn-strategy
    content: 确认 CartBtn 当前实现是否满足小程序需求
    status: pending
    dependencies:
      - init-activity-program
---

## 产品概述

修复 LiveExam 分包迁移后遗漏的功能组件渲染链路，恢复用户可见的关键功能

## 核心功能

1. **恢复上下架弹窗**：取消 GoodsShelveModal 和 GoodsUpModal 组件的注释，恢复商品上下架提醒功能
2. **恢复活动入口组件**：将 ActivitityBtn 和 NewMemberHBBtn 组件挂载到 StreamRoomStyleView 页面，恢复活动红包入口
3. **确认 CartBtn 策略**：评估当前小程序定制实现是否满足需求

## 技术栈

- 框架：Vue 3 + TypeScript（uni-app 小程序）
- 状态管理：Vue Composition API（reactive/ref）
- 组件库：Vant Weapp

## 实现方案

### 1. 恢复上下架弹窗渲染链路

- 组件已存在：`GoodsShelveModal` 和 `GoodsUpModal` 在 `LiveExam/views/StreamRoomStyleView/components/StorePopup/components/` 下
- Hook 已就绪：`useStoreAutoDownUp` 已提供 `storeShelveShowRef`、`storeUpShowRef`、`goodsDownList`、`goodsUpTip` 状态
- **修复操作**：取消第169-170行模板注释，取消第211-212行 import 注释

### 2. 恢复活动入口组件

- 组件已存在：`ActivitityBtn`、`NewMemberHBBtn`、`ActivitityOperationWrapper` 在 `LiveExam/components/` 下
- Hook 已存在：`useActivityProgram` 和 `useActivityProgramStatus` 在 `LiveExam/hooks/` 下
- **需要完善**：
- 当前 ActivitityBtn 实现已简化，需确认是否需要对接 `useActivityProgram` 的完整逻辑
- 在 StreamRoomStyleView 中添加活动按钮容器和组件引用
- 初始化 `useActivityProgram` 定时器

### 3. CartBtn 策略确认

- 当前实现：使用 `recommendProductInfo` props 传递推荐商品数据
- 数据源：由 `useStoreAutoDownUp` hook 提供
- **策略**：保持小程序定制实现，当前方案已适配小程序环境

## 目录结构

```
src/subPackages/LiveExam/
├── views/StreamRoomStyleView/
│   └── index.vue              # [MODIFY] 恢复上下架弹窗、添加活动入口组件
├── components/
│   ├── ActivitityBtn/
│   │   └── index.vue          # [EXIST] 活动红包按钮组件
│   ├── NewMemberHBBtn/
│   │   └── index.vue          # [EXIST] 新会员红包按钮组件
│   └── ActivitityOperationWrapper/
│       └── index.vue          # [EXIST] 活动操作弹窗组件
└── hooks/
    ├── useStoreAutoDownUp.ts  # [EXIST] 上下架弹窗状态管理
    ├── useActivityProgram.ts  # [EXIST] 活动节目定时器
    └── useActivityProgramStatus.ts # [EXIST] 活动弹窗状态
```

## 实现注意事项

- 保持与源项目功能对齐，但适配小程序组件语法（view/image 替代 div/img）
- 确保 `useActivityProgram` 定时器在组件卸载时正确清理
- 活动按钮的显示条件需结合 `userStore.userInfo.isRegistrationPhoneVerify` 和 `isAttendClassPhoneVerify` 判断