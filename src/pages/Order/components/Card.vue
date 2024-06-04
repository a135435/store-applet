<template>
  <view class="item-background">
    <view class="item" v-for="(item,index) in props.card_list" :key="index">
      <view class="item-top">
        <view style="display: flex;justify-content: space-between;  ">
          <view class="item-num" style="margin-right: auto">
            <text  class="ethicals">代下单</text>
            <text style="margin-right: 8rpx;">订单编号:{{item.code}}</text>
            <van-image style="margin: 0; padding: 0;height: auto;" fit="fill" width="28rpx" height="28rpx" src="../../../static/images/order/复制.png" @click="copy(item.code)"/>
          </view>
          <view class="item-num" style="color:#4DA4FF">
            <text>{{ card_static_list[item.status].value }}</text>
          </view>
        </view>
      </view>
<!--      v-if="item.orderItemDTOList.length<=3"-->
      <view @click="jumpToDetails(item.code)">
        <view class="card">
          <view class="card-left">
            <van-image width="112rpx" fit="contain" height="112rpx" radius="16rpx" :src="item.orderItemDTOList[0].productImgPath" />
          </view>
          <view class="card-right">
            <view class="card-text">
              <view class="item-title" style="margin-right: auto;display: flex">
                <view class="item-name">
<!--                  <text v-show="item.presId" class="ethicals">处方药</text>-->
                  {{item.orderItemDTOList[0].productName}}
                </view>
              </view>
              <view class="item-title">
                <text>￥{{item.orderItemDTOList[0].price / 100}}</text>
              </view>
            </view>
            <view class="card-text">
              <view class="item-desc" style="margin-right: auto">
                <text v-if="item.orderItemDTOList.length>1" style="color: #FF6864;">等{{ item.orderItemDTOList.length }}种商品</text>
              </view>
              <view class="item-desc">
                <text>X{{ item.orderItemDTOList[0].count }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
<!--      <view v-else>-->
<!--        <van-cell border=false custom-style="padding: 10rpx 0">-->
<!--          <template slot="title" class="card-list-image">-->
<!--            <van-image v-if="item.orderItemDTOList[0]" style="margin: 0 8rpx" width="112rpx" height="112rpx" :src="item.orderItemDTOList[0].productImgPath" />-->
<!--            <van-image v-if="item.orderItemDTOList[1]" style="margin: 0 8rpx" width="112rpx" height="112rpx" :src="item.orderItemDTOList[1].productImgPath" />-->
<!--            <van-image v-if="item.orderItemDTOList[2]" style="margin: 0 8rpx" width="112rpx" height="112rpx" :src="item.orderItemDTOList[2].productImgPath" />-->
<!--            <van-image v-if="item.orderItemDTOList[3]" style="margin: 0 8rpx" width="112rpx" height="112rpx" :src="item.orderItemDTOList[3].productImgPath" />-->
<!--          </template>-->
<!--          <template slot="right-icon" @click.stop="jumpToDetails(item.code)">-->
<!--            <view class="card-list-right">-->
<!--              <view>-->
<!--                {{ '共' + item.orderItemDTOList.length + '件' }}-->
<!--              </view>-->
<!--              <van-icon name="arrow" />-->
<!--            </view>-->
<!--          </template>-->
<!--        </van-cell>-->
<!--      </view>-->
      <view class="item-bottom">
        <view style="display: flex;flex-direction: column;">
          <view class="item-price" >
            <view :style="{float: 'right',width:item.status == 1?'100%':''}">
              <view  v-if="item.status == 1">
                <view v-if="item.cancellationTime" class="time-item">
                  <van-count-down use-slot :ref="`countDown${index}`" :time="item.cancellationTime" @change="timeDataChange(index,$event)" @finish="timeFinish(item.code)">
                    <text v-if="item.timeData.days">{{ item.timeData.days }}天</text>
                    <text v-if="item.timeData.hours">{{ item.timeData.hours>=10?item.timeData.hours:'0'+item.timeData.hours }}:</text>
                    <text>{{ item.timeData.minutes>=10?item.timeData.minutes:'0'+item.timeData.minutes}}:</text>
                    <text>{{ item.timeData.seconds>=10?item.timeData.seconds:'0'+item.timeData.seconds }}后订单自动取消</text>
                  </van-count-down>
                </view>
                <text style="float:right" >订单金额￥{{item.money / 100}}</text>
              </view>
<!--              <text v-if="item.status == 1">待付款￥{{item.money / 100}}</text>-->
              <text v-else-if="item.status == 5">合计￥{{item.money / 100}}</text>
              <text v-else>实付款￥{{item.money / 100}}</text>
            </view>
          </view>
          <view class="item-btn">
            <view v-if="props.placeOrder == '1'" style="float: right;margin-top: 24rpx">
<!--              <sharebtn :order-code="item.code"></sharebtn>-->
              <van-button
                  size="small"
                  open-type="share"
                  @click="shareClick(item.orderItemDTOList[0].productName,item.code)"
                  custom-style="margin-left: 16rpx;padding: 4rpx 24rpx;
                          background-color: #ECF5FF;
                          height:48rpx;
                          font-size:24rpx;
                          line-height:40rpx;
                          color: #4DA4FF;
                          border: none;
                          font-weight:400;
                          border-radius: 1998rpx;"
              >分享给客户</van-button>
            </view>
            <view v-else style="float: right;margin-top: 24rpx">
              <van-button
                  v-show="card_static_list[item.status].operation_left"
                  size="small"
                  @click="buttonClick(false,item.status,item.code,null)"
                  custom-style="padding: 4rpx 24rpx;
                          background-color: #F8F8F8;
                          height:48rpx;
                          font-size:24rpx;
                          line-height:40rpx;
                          color: #333333 ;
                          border: none;
                          font-weight:400;
                          border-radius: 1998rpx;"
              >{{ card_static_list[item.status].operation_left}}</van-button>
              <van-button
                  v-show="card_static_list[item.status].operation_right"
                  size="small"
                  @click="buttonClick(true,item.status,item.code,item.completeType)"
                  custom-style="margin-left: 16rpx;padding: 4rpx 24rpx;
                          background-color: #ECF5FF;
                          height:48rpx;
                          font-size:24rpx;
                          line-height:40rpx;
                          color: #4DA4FF;
                          border: none;
                          font-weight:400;
                          border-radius: 1998rpx;"
              >{{ card_static_list[item.status].operation_right }}</van-button>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
  <TipModal v-model:show="showTip" :desc="desc" :btn_2="btn_2" @onOk="OkClick(card_static,btn_status)"/>
  <logistics v-model:show="showModal" :steps="step"/>
</template>
<script setup lang="ts">
import logistics from "@/pages/Order/components/Logistics.vue";
import {reactive, ref} from "vue";
import TipModal from "@/pages/Order/components/Tip.vue";
import {CancelOrder, ConfirmSign, DelOrder, GetOrder, GetRequestNo, PayOrder, TracesList} from "@/services/api/Order";
import {UserPayment} from "@/pages/Order/hooks";
import type { card_list } from "@/pages/Order/hooks/type";
import {navigateTo, redirectTo} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
import {order} from '../hooks/index'
import Sharebtn from "@/pages/Order/components/Sharebtn.vue";
const { paymentFn } = UserPayment()
const { Order_Time } = order()
type AdverProps={
  card_list:card_list[],
  active:any,
  placeOrder:string,
  requestNo:string,
  GetRequestNoFn?: () => void,
}
const props = withDefaults(defineProps<AdverProps>(),{
  card_list: () => {
    return []
  },
  placeOrder:'0',
  requestNo:'',
  active:null,
  GetRequestNoFn:function () {}
})
// const timeData = ref<any>({
//   days:0,
//   hours:0,
//   minutes:0,
//   seconds:0
// })
const timeDataChange = (index,e) => {
  props.card_list[index].timeData = e.detail
}
const timeFinish = (code:string) => {
  props.GetRequestNoFn()
  CancelOrder({data:code},props.requestNo).then(res=>{
    changeList(false,code)
    showTip.value = false
  })
}
//提示弹窗
const showTip = ref<boolean>(false)
//记录操作的code以传入弹窗事件
const OrderCode = ref<string>('')
//弹窗内容
const desc = ref<string>('')
//确认按钮内容
const btn_2 = ref<string>('确认')
//按钮
const btn_status = ref<boolean>(true)
//记录当前订单的状态
const card_static = ref<number>(0)
//根据订单状态显示不同的按钮
const card_static_list=[
  {
    value: "",
    operation_left: "",
    operation_right: "",
  },
  {
    value: "待付款",
    operation_left: "取消交易",
    operation_right: "付款",
  },
  {
    value:"待发货",
    operation_left:"",
    operation_right:""
  },
  {
    value:"待收货",
    operation_left:"查看物流",
    operation_right:"确认收货"
  },
  {
    value:"已完成",
    operation_left:"",
    operation_right:""
  },{
    value:"交易取消",
    operation_left:"删除订单",
    operation_right:""
  }
]
//根据订单状态给予不同的提示内容
const desc_list=[
    '请确认是否删除该订单',
    '请确认是否收到该货物',
    '请确认是否取消该交易',
    '支付前，请你先确认订单中的商品是否是你所要购买的产品。如果是处方药，还请你一并确认用药人已在线下就诊过，使用过所购买的药品且无过敏及不良反应。'
]
// 物流弹窗
const showModal = ref<boolean>(false)
// 物流弹窗信息
const step = ref({
  list:[],
  trackingNo:'',
  shipCompanyName:''
})
// 前往订单详情
const jumpToDetails = (item:string) => {
  navigateTo({
    url:RouteName.OrderDetail,
    props:{
      orderCode:item
    }
  })
}
// 复制订单号
const copy = (e:string) => {
  uni.setClipboardData({
    data: e,
    success: function(res) {
      wx.showToast({
        title: '复制成功',
        icon: 'success',
        duration: 2000
      });
    }
  });
}
//提示弹窗
const showDialog = (code:string,num:number) => {
  showTip.value = true
  btn_status.value = true
  desc.value = desc_list[num]
  if (num == 3){
    btn_2.value = '确认无误'
    btn_status.value = false
  }else {
    btn_2.value = '确认'
  }
  OrderCode.value = code
}
//按钮组点击事件
const buttonClick = (btn:boolean,s:number,code:string,completeType:number) => {
  // btn 按钮状态 付款收货true 取消删除false
  card_static.value = s
  if (btn){
    switch (s) {
      case 1:
        // 付款
        if (1){
          showDialog(code,3)
        } else {
          PostPayOrder(code)
        }
        break
      case 3:
        if (completeType == 5){
          OkClick(3,true)
        }else {
          showDialog(code,1)
        }
        break
    }
  } else {
    switch (s) {
      case 1:
        showDialog(code,2)
        break
      case 3:
        // 查看物流
        showModelClick(code)
        break
      case 5:
        showDialog(code,0)
        break
    }
  }
}
const OkClick = (e:number,btn_status:boolean) => {
  switch (e) {
    case 1:
      if (btn_status) {
        PostCancelOrder(OrderCode.value)
      }else {
        PostPayOrder(OrderCode.value)
      }
      break
    case 3:
      PostConfirmSign(OrderCode.value)
      break
    case 5:
      Del(OrderCode.value)
      break
  }
}
// 删除订单
const Del = (code:string)=>{
  uni.showLoading({
    title: "删除订单中...",
    mask: true,
  });
  props.GetRequestNoFn()
  DelOrder(code,props.requestNo).then(res=>{
    changeList(true,code)
    showTip.value = false
  }).catch(err=>{
    uni.showToast({
      title: `删除失败：${err}`,
      icon: "error",
      mask: true
    });
  }).finally(()=>{
    uni.hideLoading();
  })
}
// 确认收货订单
const PostConfirmSign = (code:string)=>{
  uni.showLoading({
    title: "确认收货中...",
    mask: true,
  });
  props.GetRequestNoFn()
  ConfirmSign(code,props.requestNo).then(res=>{
    changeList(false,code)
    showTip.value = false
  }).catch(err=>{
    uni.showToast({
      title: `收货失败：${err}`,
      icon: "error",
      mask: true
    });
  }).finally(()=>{
    uni.hideLoading();
  })
}
// 取消交易
const PostCancelOrder = (code:string)=>{
  uni.showLoading({
    title: "交易取消中...",
    mask: true,
  });
  props.GetRequestNoFn()
  CancelOrder({data:code},props.requestNo).then(res=>{
    changeList(false,code)
    showTip.value = false
  }).catch(err=>{
    uni.showToast({
      title: `交易取消失败：${err}`,
      icon: "error",
      mask: true
    });
  }).finally(()=>{
    uni.hideLoading();
  })
}
// 更新列表
const changeList = (key:boolean,code:string) => {
  let index = props.card_list.findIndex((e: { code: string; })=>e.code == code)
  if (props.active || key){
    props.card_list.splice(index, 1)
  }else {
    props.card_list[index].status = 5
  }
}
// 付款
const PostPayOrder = (code:string)=>{
  // uni.showLoading({
  //   title: "交易进行中...",
  //   mask: true,
  // });
  showTip.value = false
  console.log(showTip.value)
  navigateTo({
    url:RouteName.Pay,
    props:{
      orderCode:code
    }
  })
  // props.GetRequestNoFn()
  // PayOrder({data:code},props.requestNo).then(res=>{
  //   // paymentFn(res.response,res.orderCode)
  //   navigateTo({
  //     url: RouteName.Pay,
  //     props: {
  //       orderCode: res.orderCode
  //     }
  //   })
  // }).finally(()=>{
  //   uni.hideLoading();
  // })
}
const showModelClick = (code:string) =>{
  GetOrder({orderCode: code}).then(res=>{
    TracesList({
      data:{
        orderCode:code,
        trackingNo:res.trackingNo,
        shipCompanyCode:res.shipCompanyCode,
      }
    }).then(s=>{
      step.value.list = s
      step.value.trackingNo = res.trackingNo
      step.value.shipCompanyName = res.shipCompanyName
      showModal.value = true
    }).catch (e=>{
      uni.showToast({
        title: `物流查询失败：${e}`,
        mask: true,
        icon: "none",
      });
    })
  })
}
</script>
<style scoped lang="scss">
.item-background{
  width: 100%;
  height: 100%;
  padding: 1% 0 1% 0;
}
.item{
  padding: 24rpx;
  margin: 16rpx 24rpx 16rpx 24rpx;
  border-radius: 16rpx;
  background-color: #FFFFFF;
}
.item-top{
  font-size: 26rpx;
  font-weight: 600;
  padding-bottom: 16rpx;
}
.item-num{
  font-weight: bold;
  font-size: 24rpx;
  color: #333333;
  line-height: 28rpx;
}
.item-title{
  font-size: 24rpx;
  font-weight: bold;
  line-height: 28rpx;
  color: #333333;
}
.item-name{
  word-break: break-all;
  font-weight: bold;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.item-desc{
  font-size: 24rpx;
  line-height: 28rpx;
  font-weight: 400;
  color: #999999;
}
.item-price{
  font-size: 28rpx;
  font-weight: bold;
  color: #333333;
  line-height: 33rpx;
  .time-item {
    display: inline-flex;
    margin-right: 8rpx;
    line-height: 33rpx;
    float: left;
    text{
      font-weight: 500;
      font-size: 20rpx;
      color: #FF6864;
      line-height: 33rpx;
    }
  }
}
.item-btn{
  font-size: 24rpx;
  font-weight: 400;
  color: #333333;
  line-height: 40rpx;
}
.card{
  display: flex;
  justify-content: space-between;
  margin: 10rpx 0;
}
.card-right{
  display: flex;
  width: 80%;
  flex-direction: column;
}
.card-text{
  width:100%;
  margin-bottom: 8rpx;
  display: flex;
  justify-content: space-between;
}
.card-left{
  display: flex;
  width: 20%;
  flex-direction: column;
}
.card-list-image{
  margin: 0;
}
.card-list-right{
  display: flex;
  align-content: center;
  height: 100%;
  font-size: 22rpx;
  font-weight: 600;
  color: #C4C4C4;
}
.card-list-right view{
  align-items: center;
  display: inline-flex;
  justify-content: center;
  margin-right: 10rpx;
}
.ethicals{
  //background-color: #1677FF;
  background-color: #FFBC47;
  color: #FFFFFF;
  margin: 0 8rpx 6rpx 0;
  font-size: 18rpx;
  padding: 4rpx 10rpx;
  border-radius:4rpx
}
</style>