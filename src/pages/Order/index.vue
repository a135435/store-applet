<template>
  <view class="box">
    <van-tabs v-if="token" swipeable sticky :active="active" color="#4DA4FF" title-active-color="#4DA4FF" title-inactive-color="#666666" line-height="4rpx" @change="onChange">
      <van-tab title="全部" name="0">
        <Card v-if="active == null" :active="active" :placeOrder="placeOrder" :card_list="orderList"></Card>
        <van-empty v-show="!orderList.length" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
      </van-tab>
      <van-tab title="待付款">
        <Card v-if="active == '1'" :active="active" :placeOrder="placeOrder" :card_list="orderList"></Card>
        <van-empty v-show="!orderList.length" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
      </van-tab>
      <van-tab title="待发货">
<<<<<<< HEAD
        <Card v-if="active == '2'" active="active" :placeOrder="placeOrder" :card_list="orderList"></Card>
        <van-empty v-show="!orderList.length" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
      </van-tab>
      <van-tab title="待收货">
        <Card v-if="active == '3'" active="active" :placeOrder="placeOrder" :card_list="orderList"></Card>
        <van-empty v-show="!orderList.length" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
=======
        <Card v-if="active == '2'" :placeOrder="placeOrder" :card_list="orderList"></Card>
        <van-empty v-show="!orderList.length" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
      </van-tab>
      <van-tab title="待收货">
        <Card v-if="active == '3'" :placeOrder="placeOrder" :card_list="orderList"></Card>
        <van-empty v-show="!orderList.length" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
      </van-tab>
      <van-tab title="退款/售后">
        <AfterSaleCard v-if="active == '4'" :active="active" :placeOrder="placeOrder" :title="'售后单号'" :afterSale_list="afterSaleList"></AfterSaleCard>
        <van-empty v-show="!afterSaleList.length" image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
>>>>>>> origin/feat-普通商品类型
      </van-tab>
    </van-tabs>
    <view class="empty-box" v-else>
      <van-empty image="../../../static/images/order/order_null.png" description="空空如也，偷闲下一单吧"/>
      <van-button custom-style="padding:0 60rpx" round type="primary"
                  @click="jumpToUrl('Login')">
        登录查看订单
      </van-button>
    </view>
  </view>
</template>
<script setup lang="ts">
import Card from "@/pages/Order/components/Card.vue";
import {reactive, ref} from "vue";
import {getMyList, GetRequestNo, OrderList} from '@/services/api/Order';
import {placeOrderByStatus} from '@/services/api/placeOrder';
import { userInfoStore } from "@/stores/modules/user";
import {order,detail} from './hooks'
import {onLoad, onReachBottom, onPullDownRefresh, onShow} from "@dcloudio/uni-app";
import {storeToRefs} from "pinia";
import {useCommon} from "@/hooks";
import useShare from "@/pages/OrderAgentResult/hooks/useShare";
import AfterSaleCard from "@/pages/Order/components/AfterSaleCard.vue";
const { token } = storeToRefs(userInfoStore())
const { jumpToUrl } = useCommon()
const isNextPageFinishedRef = ref<boolean>(false)
const load = ref<boolean>(false)
// 订单分页
const active = ref<number>(null)
// 订单列表
const {order_List, Order_Time} = order()
const {afterSale_List} = detail()
// 是否代下单 1:是,
const placeOrder = ref<string>('0')
const orderList = ref(order_List)
const afterSaleList = ref(afterSale_List)
// 订单列表参数
const pageVO = reactive({
  // 当前页
  current:1,
  size:10,
  total:0
})
// 请求单号
const requestNo = ref<string>('')
// 切换tab页
function onChange(e:any){
  active.value = e.detail.index?e.detail.index:null
  onRefresh()
}
let onShareAppMessage
onLoad((e) => {
  active.value = Number(e.active)?Number(e.active):null
  placeOrder.value = e.placeOrder??'0'
  useShare({
    title:"请您查看订单详情并付款"
  })
})
//触底查询下一页
onReachBottom(() => {
  handleLoad()
})

//下拉刷新
onPullDownRefresh(async () => {
  await GetOrderList(false)
})
async function onRefresh(){
  pageVO.current = 1
  pageVO.total = 0
  orderList.value = []
  isNextPageFinishedRef.value = false
  await GetOrderList(true)
}
onShow(()=>{
  wx.showLoading({
    title: '加载中',
  })
  setTimeout(function () {
    wx.hideLoading()
  }, 500)
  if (token.value){
    if (!active.value){
      onRefresh()
    }
    else if (load.value){
      onRefresh()
    }
  }
  load.value = true
})
async function GetOrderList(s:boolean){
  if (s){
    orderList.value = []
    afterSaleList.value = []
  }
  try{
    // 加载提示
    await uni.showLoading({
      title: '加载中...',
      duration: 5000
    });
    let api
    if (String(active.value) == '4'){
      api = getMyList
      console.log(api)
      await api({
        data: {
          status:active.value
        },
        pageVO:{
          current:pageVO.current,
          size:pageVO.size,
        }
      }).then( res => {
        // res.records.forEach(e=>{
        //   if (e.status == 1){
        //     e.cancellationTime = Order_Time(e.createTime,e.cancellationTime)
        //     e.timeData = {
        //       days:0,
        //       hours:0,
        //       minutes:0,
        //       seconds:0
        //     }
        //   }
        // })
        const _afterSale_list = afterSaleList.value
        afterSaleList.value = [
          ..._afterSale_list,...res.records
        ]
        pageVO.current = Number(res.current)
        pageVO.total = Number(res.total)
        uni.hideLoading();
      })
    } else {
      if (placeOrder.value != '0'){
        api = placeOrderByStatus
      }else {
        api = OrderList
      }
      await api({
        data: {
          status:active.value
        },
        pageVO:{
          current:pageVO.current,
          size:pageVO.size,
        }
      }).then( res => {
        res.records.forEach(e=>{
          if (e.status == 1){
            e.cancellationTime = Order_Time(e.createTime,e.cancellationTime)
            e.timeData = {
              days:0,
              hours:0,
              minutes:0,
              seconds:0
            }
          }
        })
        const _order_list = orderList.value
        orderList.value = [
          ..._order_list,...res.records
        ]
        pageVO.current = Number(res.current)
        pageVO.total = Number(res.total)
        uni.hideLoading();
      })
    }
  }
  catch(e){
    await uni.showToast({
      title: `查询订单列表失败${e}`,
      icon: 'none',
      duration: 3000
    })
  }
}
function handleLoad(){
  let currentSize = pageVO.current * pageVO.size
  let shouldIncrement = currentSize < pageVO.total;
  console.log(shouldIncrement)
  if(shouldIncrement){
    pageVO.current++
    GetOrderList(false)
  }else {
    uni.showToast({
      title: '没有更多了',
      icon: 'success',
      duration: 3000
    })
    setTimeout(function () {
      uni.hideToast();
    }, 2000);
  }
}
</script>
<style lang="scss" scoped>
@import "../../static/css/Order.css";
.box{
  width: 100%;
  height: 100%;
  //min-width: 100vw;
  min-height: 100vh;
  background-color: #F8F8F8;
}
.empty-box {
  display: flex;
  flex-direction: column;
  align-items: center;
}
</style>