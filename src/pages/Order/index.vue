<template>
  <van-tabs swipeable sticky :active="active" title-active-color="#FF4D00" title-inactive-color="#666666" line-height="4rpx" @change="onChange">
    <van-tab title="全部">
      <Card :card_list="order_List" :showModelClick="showModelClick"></Card>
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
      <Card :showModelClick="showModelClick" :card_list="order_List.filter(e=>{
        return e.static == 2
      })"></Card>
    </van-tab>
  </van-tabs>
  <logistics v-model:show="showModal"/>
</template>
<script setup lang="ts">
import Card from "@/pages/Order/components/Card.vue";
import logistics from "@/pages/Order/components/Logistics.vue";
import { order } from "./hooks"
import {ref} from "vue";
import '../../static/css/Order.css'
import {onLoad} from "@dcloudio/uni-app";
const {order_List} = order()
const showModal = ref(false)
// 订单分页
const active = ref(0)
function onChange(e){
  console.log(e)
}
onLoad((e) => {
  active.value = Number(e.active)
})
// 物流弹窗
const showModelClick = () =>{
  showModal.value = true
}
</script>
<style scoped>
</style>