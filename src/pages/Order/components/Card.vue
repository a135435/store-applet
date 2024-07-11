<template>
  <view class="item-background">
    <view class="item" v-for="(item,index) in props.card_list" :key="index">
      <view v-if="placeOrder=='1'" class="item-top" style="padding-bottom: unset;margin-bottom: 4rpx">
        <view style="display: flex;justify-content: space-between; ">
          <view class="name" style="margin-right: auto">
            <text style="padding-right: 8rpx;border-right: 2rpx solid #EEEEEE;">会员昵称:{{item.customerNickname}}</text>
            <text style="padding-left: 8rpx;border-left: 2rpx solid #EEEEEE;">姓名:{{item.customerName}}</text>
          </view>
        </view>
      </view>
      <view class="item-top">
        <view style="display: flex;justify-content: space-between;  ">
          <view class="item-num" style="margin-right: auto;display: flex;">
            <view v-if="placeOrder!='1' && item.fromType == '3'" class="ethicals">代下单</view>
            <view v-else-if="isIntegral == '1' && item.fromType == '4'" class="ethicals">积分兑换</view>
            <view style="margin-right: 8rpx;">订单编号:{{item.code}}</view>
            <van-image style="margin: 0; padding: 0;height: auto;" fit="fill" width="28rpx" height="28rpx" src="../../../static/images/order/复制.png" @click="copy(item.code)"/>
          </view>
          <view class="item-num" style="color:#4DA4FF;font-weight: 400">
            <view>{{ card_static_list[item.status].value }}</view>
          </view>
        </view>
      </view>
      <view @click="jumpToDetails(item.code)">
        <view class="card">
          <view class="card-left">
            <van-image width="112rpx" fit="contain" height="112rpx" radius="16rpx" :src="item.orderItemDTOList[0].productImgPath" />
          </view>
          <view class="card-right">
            <view class="card-text">
              <view class="item-title" style="margin-right: auto;display: flex">
                <view class="item-name">
                  {{productStr(item.orderItemDTOList[0])}}
                </view>
              </view>
              <view class="item-title no-break" style="max-width: 30%">
                <view v-if="isIntegral=='1'">{{(item.orderItemDTOList[0].exchangePoints??0) + (item.orderItemDTOList[0].price?'积分+￥' + item.orderItemDTOList[0].price / 100:'积分')}}</view>
                <view v-else>￥{{item.orderItemDTOList[0].price / 100}}</view>
              </view>
            </view>
            <view class="card-text">
              <view v-show="item.orderItemDTOList[0].type == 3 || isIntegral=='1'" class="item-desc" style="margin-right: auto">
                <text>{{item.orderItemDTOList[0].specName}}</text>
              </view>
              <view class="item-desc" style="margin-left: auto">
                <text>X{{ item.orderItemDTOList[0].count }}</text>
              </view>
            </view>
            <view class="card-text" v-if="item.orderItemDTOList.length>1">
              <view class="item-desc" style="margin-right: auto">
                <text style="color: #FF6864;">等{{ item.orderItemDTOList.length }}种商品</text>
              </view>
            </view>
          </view>
        </view>
      </view>
      <view class="item-bottom">
        <view style="display: flex;flex-direction: column;">
          <view class="item-price" >
            <view :style="{float: 'right',width:item.status == 1 && isIntegral!='1'?'100%':''}">
              <text v-if="isIntegral=='1'">订单金额￥{{item.money / 100??'0.00'}}</text>
              <view v-else-if="item.status == 1">
                <view v-if="item.cancellationTime" class="time-item">
                  <van-count-down use-slot :ref="`countDown${index}`" :time="item.cancellationTime" @change="timeDataChange(index,$event)" @finish="timeFinish(item.code)">
                    <text v-if="item.timeData.days">{{ item.timeData.days }}天</text>
                    <text v-if="item.timeData.hours">{{ item.timeData.hours>=10?item.timeData.hours:'0'+item.timeData.hours }}:</text>
                    <text>{{ item.timeData.minutes>=10?item.timeData.minutes:'0'+item.timeData.minutes}}:</text>
                    <text>{{ item.timeData.seconds>=10?item.timeData.seconds:'0'+item.timeData.seconds }}后订单自动取消</text>
                  </van-count-down>
                </view>
                <text style="float:right;">订单金额￥{{item.money / 100}}</text>
              </view>
              <text v-else-if="item.status == 5">合计￥{{item.money / 100}}</text>
              <text v-else>实付款￥{{item.money / 100}}</text>
            </view>
          </view>
          <view class="item-btn">
            <view v-if="props.placeOrder == '1'" style="float: right;margin-top: 24rpx">
              <van-button
                  v-show="item.status==1"
                  size="small"
                  open-type="share"
                  :dataset="{orderCode:item.code}"
                  :custom-style="customBtn_right"
              >分享给客户</van-button>
            </view>
            <view v-else-if="props.isIntegral == '1'" style="float: right;margin-top: 24rpx">
              <view v-if="item.status == 3">
                <van-button
                    v-show="card_static_list[3].operation_left"
                    size="small"
                    @click="buttonClick(false,3,item.code,null,item.fromType)"
                    :custom-style="customBtn_left"
                >{{ card_static_list[3].operation_left}}</van-button>
                <van-button
                    v-show="card_static_list[3].operation_right"
                    size="small"
                    @click="buttonClick(true,3,item.code,item.completeType,item.fromType)"
                    :custom-style="customBtn_right"
                >{{ card_static_list[item.status].operation_right }}</van-button>
              </view>
            </view>
            <view v-else style="float: right;margin-top: 24rpx">
              <van-button
                  v-show="card_static_list[item.status].operation_left"
                  size="small"
                  @click="buttonClick(false,item.status,item.code,null,item.fromType)"
                  :custom-style="customBtn_left"
              >{{ card_static_list[item.status].operation_left}}</van-button>
              <van-button
                  v-show="card_static_list[item.status].operation_right"
                  size="small"
                  @click="buttonClick(true,item.status,item.code,item.completeType,item.fromType)"
                  :custom-style="customBtn_right"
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
import {ref} from "vue";
import TipModal from "@/pages/Order/components/Tip.vue";
import {
  CancelOrder,
  ConfirmSign,
  DelOrder,
  GetOrder,
  GetRequestNo,
  PointConfirmSign,
  TracesList
} from "@/services/api/Order";
import type { card_list } from "@/pages/Order/hooks/type";
import {navigateTo} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
import {order} from "@/pages/Order/hooks";
const {productStr, customBtn_left, customBtn_right} = order()
type AdverProps={
  card_list:card_list[],
  active:any,
  placeOrder:string,
  isIntegral:string
}
const props = withDefaults(defineProps<AdverProps>(),{
  card_list: () => {
    return []
  },
  placeOrder:'0',
  isIntegral: '0',
  active:null,
})
const timeDataChange = (index,e) => {
  props.card_list[index].timeData = e.detail
}
const timeFinish = (code:string) => {
  GetRequestNo().then((requestNo) => {
    CancelOrder({data:code},requestNo).then(res=>{
      changeList(false,code,5)
      showTip.value = false
    })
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
//幂等性ID
const requestNo = ref<string>('')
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
  if (props.active == 4){
    navigateTo({
      url:RouteName.AfterSaleDetail,
      props:{
        orderCode:item,
      }
    })
  }else {
    navigateTo({
      url:RouteName.OrderDetail,
      props:{
        orderCode:item,
        placeOrder:props.placeOrder,
        isIntegral:props.isIntegral
      }
    })
  }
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
const buttonClick = (btn:boolean,s:number,code:string,completeType:number,fromType:number) => {
  // btn 按钮状态 付款收货true 取消删除false
  card_static.value = s
  if (btn){
    switch (s) {
      case 1:
        // 付款
        if (fromType == 3){
          showDialog(code,3)
        } else {
          PostPayOrder(code)
        }
        break
      case 3:
        if (completeType == 5){
          OrderCode.value = code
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
      if (props.isIntegral == '1'){
        PostPointConfirmSign(OrderCode.value)
      }else {
        PostConfirmSign(OrderCode.value)
      }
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
  GetRequestNo().then((requestNo) => {
    DelOrder(code,requestNo).then(res=>{
      if (res){
        changeList(true,code,5)
      }else {
        uni.showToast({
          title: `删除失败：${res}`,
          icon: "error",
          mask: true
        });
      }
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
  })
}
// 确认收货订单
const PostConfirmSign = (code:string)=>{
  uni.showLoading({
    title: "确认收货中...",
    mask: true,
  });
  GetRequestNo().then((requestNo) => {
    ConfirmSign(code,requestNo).then(res=>{
      changeList(false,code,4)
      showTip.value = false
    }).catch(err=>{
      uni.showToast({
        title: `确认收货失败：${err}`,
        icon: "error",
        mask: true
      });
    }).finally(()=>{
      uni.hideLoading();
    })
  })
}

// 积分订单确认收货
const PostPointConfirmSign = (code:string)=>{
  uni.showLoading({
    title: "确认收货中...",
    mask: true,
  });
  GetRequestNo().then((requestNo) => {
    PointConfirmSign(code,requestNo).then(res=>{
      changeList(false,code,4)
      showTip.value = false
    }).catch(err=>{
      uni.showToast({
        title: `确认收货失败：${err}`,
        icon: "error",
        mask: true
      });
    }).finally(()=>{
      uni.hideLoading();
    })
  })
}
// 取消交易
const PostCancelOrder = (code:string)=>{
  uni.showLoading({
    title: "交易取消中...",
    mask: true,
  });
  GetRequestNo().then((requestNo) => {
    CancelOrder({data:code},requestNo).then(res=>{
      changeList(false,code,5)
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
  })
}
// 更新列表
const changeList = (key:boolean,code:string,status:number) => {
  let index = props.card_list.findIndex((e: { code: string; })=>e.code == code)
  if (props.active || key){
    props.card_list.splice(index, 1)
  }else {
    props.card_list[index].status = status
  }
}
// 付款
const PostPayOrder = (code:string)=>{
  showTip.value = false
  navigateTo({
    url:RouteName.Pay,
    props:{
      orderCode:code
    }
  })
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
  }).catch (e=>{
    uni.showToast({
      title: `获取物流序列号失败：${e}`,
      mask: true,
      icon: "none",
    });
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
  .name{
    font-weight: 400;
    font-size: 24rpx;
    color: #666666;
    line-height: 28rpx;
  }
}
.item-num{
  font-weight: 500;
  font-size: 24rpx;
  color: #333333;
  line-height: 28rpx;
}
.item-title{
  font-size: 24rpx;
  font-weight: 500;
  line-height: 28rpx;
  color: #333333;
}
.item-name{
  word-break: break-all;
  font-weight: 500;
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
  font-weight: 500;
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