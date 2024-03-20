<template>
  <view class="box">
    <van-tabs swipeable sticky :active="active" title-active-color="#FF4D00" title-inactive-color="#666666" line-height="4rpx" @change="onChange">
      <van-tab title="全部" name="0">
        <Card v-if="order_list.length" :card_list="order_list" :showModelClick="showModelClick" :requestNo="requestNo"></Card>
        <van-empty v-show="showEmpty" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
      </van-tab>
      <van-tab title="待付款">
        <Card v-if="order_list.length" :card_list="order_list" :requestNo="requestNo"></Card>
        <van-empty v-show="showEmpty" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
      </van-tab>
      <van-tab title="待发货">
        <Card v-if="order_list.length" :card_list="order_list" :requestNo="requestNo"></Card>
        <van-empty v-show="showEmpty" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
      </van-tab>
      <van-tab title="待收货">
        <Card v-if="order_list.length" :card_list="order_list" :showModelClick="showModelClick" :requestNo="requestNo"></Card>
        <van-empty v-show="showEmpty" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
      </van-tab>
    </van-tabs>
    <logistics v-model:show="showModal"/>
  </view>
</template>
<script setup lang="ts">
import Card from "@/pages/Order/components/Card.vue";
import logistics from "@/pages/Order/components/Logistics.vue";
import {reactive, ref} from "vue";
import {GetRequestNo, OrderList} from '@/services/api/Order';
import {onLoad, onReachBottom, onPullDownRefresh, onShow} from "@dcloudio/uni-app";
const isNextPageFinishedRef = ref(false)
const showModal = ref(false)
const showEmpty = ref(false)
// 订单分页
const active = ref(null)
// 订单列表
const order_list = ref([])
// 订单列表参数
const pageVO = reactive({
  // 当前页
  current:1,
  size:10,
  total:0
})
// 请求单号
const requestNo = ref('')
// 切换tab页
function onChange(e){
  active.value = e.detail.index?e.detail.index:null
  onRefresh()
}
onLoad((e) => {
  active.value = Number(e.active)?Number(e.active):null
  GetRequestNoFn()
})
//触底查询下一页
onReachBottom(() => {
  handleLoad()
})

//下拉刷新
onPullDownRefresh(async () => {
  await GetOrderList()
})
// 重新获取请求单号
const GetRequestNoFn = () => {
  GetRequestNo().then((res) => {
    requestNo.value = res
  })
}
// 物流弹窗
const showModelClick = () =>{
  showModal.value = true
}
async function onRefresh(){
  pageVO.current = 1
  pageVO.total = 0
  order_list.value = []
  isNextPageFinishedRef.value = false
  await GetOrderList()
}
onShow(()=>{
  console.log(111)
  wx.showLoading({
    title: '加载中',
  })
  setTimeout(function () {
    wx.hideLoading()
  }, 2000)
  onRefresh()
})
async function GetOrderList(load){
  try{
    // 加载提示
    await uni.showLoading({
      title: '加载中...',
      duration: 5000
    });
    await OrderList({
      data: {
        status:active.value
      },
      pageVO:{
        current:0,
        size:10,
      }
    }).then( res => {
      if (load) {
        uni.showToast({
          title: '没有更多了',
          icon: 'success',
          duration: 1000
        })
        setTimeout(function () {
          uni.hideLoading();
        }, 2000);
        return
      } else {
        uni.hideLoading();
      }
      const _order_list = order_list.value
      order_list.value = [
        ..._order_list,...res.records
      ]
      showEmpty.value = !order_list.value.length
      pageVO.current = Number(res.current)
      pageVO.total = Number(res.total)
    })
  }
  catch(e){
    console.log(e);
  }
}
function handleLoad(){
  let currentSize = pageVO.current * pageVO.size
  let shouldIncrement = currentSize < pageVO.total;
  if(shouldIncrement){
    pageVO.current++
    GetOrderList(true)
  }
}
</script>
<style lang="scss" scoped>
@import "../../static/css/Order.css";
.box{
  width: 100vw;
  height: 100vh;
  background-color: #F8F8F8;
}
</style>