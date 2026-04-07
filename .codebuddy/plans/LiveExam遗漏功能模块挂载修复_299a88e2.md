---
name: LiveExam遗漏功能模块挂载修复
overview: 修复 LiveExam 分包中已存在但未挂载到页面的功能组件，包括抽奖、福袋、支付状态、虚拟人数、完善信息按钮等模块
todos:
  - id: streamroom-full-migration
    content: StreamRoomStyleView 添加所有遗漏组件引用和 hooks 初始化
    status: completed
  - id: courseexam-migration
    content: CourseExamStyleView 添加 StorePopup 和 payStatusPopup
    status: completed
  - id: lottery-adapt
    content: LotteryBtn 组件 div→view 适配
    status: completed
    dependencies:
      - streamroom-full-migration
  - id: luckbag-adapt
    content: LuckBagBtn 和 LuckBagAwardTip 组件 div→view 适配
    status: completed
    dependencies:
      - streamroom-full-migration
---

## 产品概述

补充迁移 LiveExam 分包遗漏的功能模块，恢复用户可见的关键功能入口

## 核心功能

1. **恢复 StreamRoomStyleView 遗漏组件**：VirtualNumber、EnterBseInfoBtn、抽奖模块、福袋模块、支付状态弹窗、分享排行榜
2. **补充 CourseExamStyleView 缺失组件**：StorePopup、payStatusPopup
3. **适配小程序语法**：将部分组件中的 div/img 改为 view/image

## 技术栈

- 框架：Vue 3 + TypeScript（uni-app 小程序）
- 状态管理：Vue Composition API
- 组件库：Vant Weapp

## 组件迁移状态分析

### 已存在且完整的组件（只需页面引用）

| 组件 | 路径 | 状态 |
| --- | --- | --- |
| VirtualNumber | components/VirtualNumber/index.vue | 已存在，被注释 |
| EnterBseInfoBtn | components/EnterBseInfoBtn/index.vue | 已存在，未引用 |
| LotteryBtn | views/.../Lottery/LotteryBtn/index.vue | 已存在，需 div→view |
| LotteryWheelPopup | views/.../Lottery/LotteryWheelPopup/index.vue | 已存在 |
| useLotteryWheel | views/.../Lottery/LotteryWheelPopup/hooks/useLotteryWheel.ts | 已存在且适配小程序 |
| LuckBagBtn | views/.../LuckBagBtn/index.vue | 已存在，需 div→view |
| LuckBagAwardTip | views/.../LuckBagAwardTip/index.vue | 已存在，需 div→view |
| LuckBagPopup | views/.../LuckBagPopup/index.vue | 已存在 |
| useLuckBag | hooks/useLuckBag.ts | 已存在且完整 |
| payStatusPopup | views/.../StorePopup/components/payStatusPopup.vue | 已存在 |
| useFuyouPaystatus | hooks/useFuyouPaystatus.ts | 已存在且已适配小程序 |
| ShareRankingPopup | views/.../ShareRankingPopup/index.vue | 已存在 |
| StorePopup | views/.../StorePopup/index.vue | 已存在 |


### 实现方案

#### StreamRoomStyleView/index.vue 修改

**模板部分添加：**

```
<!-- 1. 取消 VirtualNumber 注释 -->
<VirtualNumber 
    v-if="!isShowAnnouncementRef"
    displayUserInfo
    style="margin-bottom: 5px; position: absolute; top: 15px; left: 10px; z-index: 20;"
/>

<!-- 2. 添加 EnterBseInfoBtn -->
<EnterBseInfoBtn 
    v-if='!userStore.userInfo.mobile && (userStore.userInfo.isRegistrationPhoneVerify || userStore.userInfo.isAttendClassPhoneVerify)' 
    :roomStyle="RoomStyleEnum.stream"
/>

<!-- 3. 福袋模块 -->
<LuckBagAwardTip v-model:show="showAwardTip" :count="lotteryInfo.winners.length"></LuckBagAwardTip>
<LuckBagBtn @clickEv="handleClickBagBtn" :time="lotteryInfo.timeVal" :show="showLuckBagBtn" :isDraw="isThothyLuckBag"></LuckBagBtn>
<LuckBagPopup :opt-type="luckyBagOptType" @update:opt-type="handleUpdateOptType" v-if="showLuckBagPopup" v-model:isDraw="isThothyLuckBag" v-model:is-participate="isParticipate" @joinLuckyBagEv="joinLuckyBagEv" @commitLuckyBagEv="commitLuckyBagEv" v-model:type="luckyBagType" 
    :time-info="lotteryInfo.timeInfo" :lotteryInfo="lotteryInfo.liveLotteryInfo" :receivedInfo="receivedInfo"
    :courseDetail="courseDetailReactive" v-model:show="showLuckBagPopup"></LuckBagPopup>

<!-- 4. 分享排行榜 -->
<ShareRankingPopup v-model:show="shareRankingPopupShowRef" :courseDetail="courseDetailReactive"></ShareRankingPopup>

<!-- 5. 支付状态弹窗 -->
<payStatusPopup v-model:showStatusPopup="payStatusPopupShowRef" v-if="payStatusPopupShowRef" :paystatus="paystatus" :isVirtualOrder="isVirtualOrder" :orderCode="orderCode" @closePopup="closepayStatusPopup"></payStatusPopup>

<!-- 6. 抽奖模块 -->
<LotteryBtn @clickEv="handleClickLotteryBtn" :time="0" :show="showLotteryIconBtn" :isDraw="false"></LotteryBtn>
<LotteryWheelPopup
    v-model:show="showLotteryWheelPopup"
    v-model:lottery-result-show="lotteryResultShow"
    v-model:show-lottery-accept-prize="showLotteryAcceptPrize"
    v-model:show-lottery-user-list="showLotteryUserList"
    v-model:lottery-wheel-status="lotteryWheelStatus"
    v-model:lucky-lottery-current-status="luckyLotteryCurrentStatus"
    :live-prize-info-reactive="livePrizeInfoReactive"
    :lottery-result="lotteryResult"
/>
```

**脚本部分添加 import 和 hook 调用**

#### CourseExamStyleView/index.vue 修改

添加 StorePopup、payStatusPopup 引用及相应 hooks

## 目录结构

```
src/subPackages/LiveExam/
├── views/StreamRoomStyleView/
│   └── index.vue              # [MODIFY] 添加所有遗漏组件引用
├── views/CourseExamStyleView/
│   └── index.vue              # [MODIFY] 添加 StorePopup、payStatusPopup
├── components/
│   ├── VirtualNumber/         # [EXIST] 取消页面注释即可
│   ├── EnterBseInfoBtn/       # [EXIST] 添加页面引用
│   └── ShareRanking/          # [EXIST] 已被 ShareRankingPopup 引用
└── hooks/
    ├── useLuckBag.ts          # [EXIST] 已完整
    └── useFuyouPaystatus.ts   # [EXIST] 已适配小程序
```

## 实现注意事项

- 部分组件（LotteryBtn、LuckBagBtn、LuckBagAwardTip）使用 div/img，需改为 view/image 适配小程序
- useLotteryWheel 路径在组件目录下，引用路径为相对路径
- payStatusPopup 在小程序中通过页面参数触发（checkPayStatusFromParams）