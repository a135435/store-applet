<template>
  <view class="orderContainer">
    <van-tabs
      color="#4DA4FF"
      title-active-color="#4DA4FF"
      title-inactive-color="#666666"
      line-height="4rpx"
      :active="orderType"
      sticky
    >
      <van-tab v-for="(item, index) in tabs" :title="item.title"></van-tab>
      <orderList></orderList>
    </van-tabs>
  </view>
</template>
<script setup lang="ts">
import { ref } from "vue";
import orderList from "./components/orderList.vue";
const orderType = ref<number>(0);

const tabs = [
  {
    title: "全部",
    status: 0,
  },
  {
    title: "待结算",
    status: 1,
  },
  {
    title: "已结算",
    status: 2,
  },
  {
    title: "已取消",
    status: 3,
  },
];
</script>
<style lang="scss">
.orderContainer {
  height: 100%;
//   border: 1px solid red;
}
</style>
<style>
page {
  background-color: #f5f5f5;
}
</style>
