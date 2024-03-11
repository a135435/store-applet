<template>
  <van-tabs swipeable :active="0" title-active-color="#FF4D00" title-inactive-color="#666666" line-height="4rpx" @change="onChange">
    <van-tab title="全部">
      <Card :card_list="order_List"></Card>
    </van-tab>
    <van-tab title="待付款">
      <Card :card_list="order_List.filter(e=>{
        return e.static == 0
      })"></Card>
    </van-tab>
    <van-tab title="待发货">
      <Card :card_list="order_List.filter(e=>{
        return e.static == 1
      })"></Card>
    </van-tab>
    <van-tab title="待收货">
      <Card :card_list="order_List.filter(e=>{
        return e.static == 2
      })"></Card>
    </van-tab>
  </van-tabs>

</template>
<script setup lang="ts">
import Card from "@/pages/Order/components/Card.vue";
import { order } from "./hooks"
const {order_List} = order()
function onChange(e){
  console.log(e)
}
</script>
<style scoped>
</style>