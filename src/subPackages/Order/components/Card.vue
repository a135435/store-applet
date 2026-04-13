<template>
  <view class="item-background">
    <view class="item" v-for="(item,index) in props.card_list" :key="index">
      <PrescriptionType v-if="isShowPrescriptionSteps(item) && item.presVersionType != 1" :status="item.presStatus" />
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
            <view v-else-if="isIntegral == '1' || item.type == '3'" class="ethicals">积分兑换</view>
            <view style="margin-right: 8rpx;">订单编号:{{item.code}}</view>
            <van-image style="margin: 0; padding: 0;height: auto;" fit="fill" width="28rpx" height="28rpx" src="../../../static/images/order/copy.png" @click="copy(item.code)"/>
          </view>
          <view class="item-num" style="color:#4DA4FF;font-weight: 400">
            <view>{{ Card_static_list[item.status].value }}</view>
          </view>
        </view>
      </view>
      <view @click="jumpToDetails(item.code,item.type)">
        <view class="card" v-if="item.orderItemDTOList[0].medicineType != PrescriptionDrugType.ChineseMedicine" >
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
              <view class="item-title">
                <view v-if="isIntegral=='1' || item.type == 3" style="white-space: nowrap;">{{(item.orderItemDTOList[0].exchangePoints??0) + (item.orderItemDTOList[0].exchangePrice?'积分+￥' + item.orderItemDTOList[0].exchangePrice / 100:'积分')}}</view>
                <view v-else>￥{{item.orderItemDTOList[0].price / 100}}</view>
              </view>
            </view>
            <view class="card-text">
              <view v-show="item.orderItemDTOList[0].type == orderItemType.Common || isIntegral=='1'" class="item-desc" style="margin-right: auto">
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
        <view
        class="chineseMedicineCard"
        v-else>
          <chineseMedicineCard 
            :is-show-detail="false" 
            :medicine-info="{
              price:item.chineseMedicineUnitPrice || 0,
              dosage:item.orderItemDTOList[0].count,
              prescriptionId:item.presId
            }"
          />
        </view>
      </view>
      <view class="item-bottom">
        <view style="display: flex;flex-direction: column;">
          <view class="item-price" >
            <view :style="{float: 'right',width:item.status == OrderStatusEnum.Unpaid?'100%':''}">
              <view v-if="item.status == OrderStatusEnum.Unpaid">
                <view v-if="item.cancellationTime" class="time-item">
                  <van-count-down use-slot :ref="`countDown${index}`" :time="item.cancellationTime" @change="timeDataChange(index,$event)" @finish="timeFinish(item.code)">
                    <text v-if="item.timeData.days">{{ item.timeData.days }}天</text>
                    <text v-if="item.timeData.hours">{{ item.timeData.hours>=10?item.timeData.hours:'0'+item.timeData.hours }}:</text>
                    <text>{{ item.timeData.minutes>=10?item.timeData.minutes:'0'+item.timeData.minutes}}:</text>
                    <text>{{ item.timeData.seconds>=10?item.timeData.seconds:'0'+item.timeData.seconds }}后订单自动取消</text>
                  </van-count-down>
                </view>
                <text style="float:right;">订单金额￥{{(item.money / 100).toFixed(2)}}</text>
              </view>
              <text v-else-if="item.status == OrderStatusEnum.Cancel">合计￥{{(item.money / 100).toFixed(2)}}</text>
              <text v-else>实付款￥{{(item.money / 100).toFixed(2)}}</text>
            </view>
          </view>
          <view class="item-btn">
            <view v-if="props.placeOrder == '1'" style="float: right;margin-top: 24rpx">
              <van-button
                v-if="(item.attribute == OrderGoodsAttribute.Prescription
                ? (item.presStatus != PrescriptionStatus.Pending && item.status == OrderStatusEnum.Unpaid)
                : item.status == OrderStatusEnum.Unpaid)"
                size="small"
                type="primary"
                round
                custom-style="height:44rpx;font-size:24rpx;padding:4rpx 24rpx;"
                @click="placeOrderPay(item.code)"
              >帮客户付款</van-button>
              <van-button
                  v-if="item.attribute == OrderGoodsAttribute.Prescription
                  ? item.presStatus != PrescriptionStatus.Pending
                  : true"
                  size="small"
                  open-type="share"
                  :dataset="{orderCode:item.code}"
                  :custom-style="customBtn_right"
              >分享给客户</van-button>
              <van-button
                  v-if="item.attribute == OrderGoodsAttribute.Prescription
                  ? item.presStatus == PrescriptionStatus.Pending && item.status == OrderStatusEnum.Unpaid
                  : false"
                  size="small"
                  @click="toViewPrescription(item.presLink || '',{orderCode:item.code,placeOrder:1,presId:item.presId})"
                  :custom-style="customBtn_right"
              >问诊开方</van-button>
              <van-button
                  v-if="item.status == OrderStatusEnum.WaitForReceiving && item.isDisplayConfirmReceiptButton"
                  size="small"
                  @click="buttonClick(true,item,item.completeType)"
                  :custom-style="customBtn_right"
              >确认收货</van-button>
            </view>
            <view v-else style="float: right;margin-top: 24rpx">
              <van-button
                  v-show="Card_static_list[item.status].operation_left"
                  size="small"
                  @click="buttonClick(false,item,null)"
                  :custom-style="customBtn_left"
              >{{ Card_static_list[item.status].operation_left}}</van-button>
              <van-button
                  v-if="item.presStatus == PrescriptionStatus.Pending && item.attribute == OrderGoodsAttribute.Prescription && item.status == OrderStatusEnum.Unpaid
                  && item.presVersionType != 1"
                  size="small"
                  @click="toViewPrescription(item.presLink || '',{orderCode:item.code,placeOrder:0,presId:item.presId})"
                  :custom-style="customBtn_right"
              >问诊开方</van-button>
              <van-button
                  v-else-if="item.status == OrderStatusEnum.WaitForReceiving && item.isDisplayConfirmReceiptButton"
                  size="small"
                  @click="buttonClick(true,item,item.completeType)"
                  :custom-style="customBtn_right"
              >确认收货</van-button>
              <van-button
                  v-else-if="item.status !== OrderStatusEnum.WaitForReceiving && Card_static_list[item.status].operation_right"
                  size="small"
                  @click="buttonClick(true,item,item.completeType)"
                  :custom-style="customBtn_right"
              >{{ Card_static_list[item.status].operation_right }}</van-button>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
  <TipModal v-model:show="showTip" :desc="desc" :btn_2="btn_2" @onOk="OkClick(card_static,btn_status)"/>
  <logistics v-model:show="showModal" :steps="step"/>
  <ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
</template>
<script setup lang="ts">
import {storeToRefs} from "pinia";
import logistics from "@/subPackages/Order/components/Logistics.vue";
import {nextTick, ref} from "vue";
import TipModal from "@/subPackages/Order/components/Tip.vue";
import chineseMedicineCard from "../components/ChineseMedicineCard.vue"
import { PrescriptionDrugType } from "@/enum/prescriptionsEnum";
import {
  CancelOrder,
  ConfirmSign,
  DelOrder,
  GetOrder,
  GetRequestNo,
  PointConfirmSign,
  TracesList,
  GetOrderLogistics,
} from "@/services/api/Order";
import type { card_list } from "@/subPackages/Order/hooks/type";
import {navigateTo} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
import {order} from "@/subPackages/Order/hooks";
import {orderItemType, OrderStatusEnum, OrderTypeEnum} from "@/subPackages/Order/hooks/showConfigEum";
import {OrderFromType} from "@/enum/goodsTypeEnum";
import ToastBanner from "@/components/ToastBanner/index.vue";
import PrescriptionType from "@/subPackages/Order/components/prescriptionType.vue";
import { PrescriptionStatus,OrderGoodsAttribute } from "@/enum/orderTypesEnum";
import  useConfirmOrder  from "@/subPackages/Order/hooks/useConfirmOrder";
const { toViewPrescription } = useConfirmOrder()
import { usePrescriptionOrderSteps } from "@/subPackages/Order/hooks/usePrescriptionOrderSteps";
const { isShowPrescriptionSteps } = usePrescriptionOrderSteps()
import {systemStore} from "@/stores/modules/system";
const { getLogisticsChannels } = storeToRefs(systemStore())
import uselogisticsPlugin from "@/subPackages/Order/hooks/uselogisticsPlugin";
const { getOrderLogistics } = uselogisticsPlugin()
import { routesMap } from '@/routes/maps';

const messageRef = ref({
  msg:'',
  show:false,
})
const {
  productStr,
  customBtn_left,
  customBtn_right,
  Card_static_list,
  Desc_list,} = order()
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
//记录操作的fromType以传入弹窗事件
const FromType = ref<number>()
//弹窗内容
const desc = ref<string>('')
//确认按钮内容
const btn_2 = ref<string>('确认')
//支付单号
const wxPayNo = ref<string>('')
//按钮
const btn_status = ref<boolean>(true)
//记录当前订单的状态
const card_static = ref<number>(0)
//幂等性ID
const requestNo = ref<string>('')
// 物流弹窗
const showModal = ref<boolean>(false)
// 订单类型
const orderType = ref<number>(1)
// 物流弹窗信息
const step = ref({
  list:[],
  trackingNo:'',
  shipCompanyName:''
})
// 前往订单详情
const jumpToDetails = (item:string,type:number) => {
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
        isIntegral:type==OrderTypeEnum.POINTS?'1':props.isIntegral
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
  desc.value = Desc_list[num]
  if (num == OrderFromType.GmPlaceOrder){
    btn_2.value = '确认无误'
    btn_status.value = false
  }else {
    btn_2.value = '确认'
  }
  OrderCode.value = code
}

// 代下单付款
const placeOrderPay = (code:string) => {
  navigateTo({
    url:RouteName.Pay,
    props:{
      orderCode:code,
      placeOrder:1
    }
  })
}

//按钮组点击事件
const buttonClick = (btn:boolean,obj: card_list,completeType:number) => {
  // btn 按钮状态 付款收货true 取消删除false
  OrderCode.value = obj.code
  FromType.value = obj.fromType
  card_static.value = obj.status
  wxPayNo.value = obj.wxPayNo
  orderType.value = obj.type
  if (btn){
    switch (card_static.value) {
      case OrderStatusEnum.Unpaid:
        // 付款
        if (OrderFromType.GmPlaceOrder == FromType.value){
          showDialog(OrderCode.value,3)
        } else {
          PostPayOrder(OrderCode.value)
        }
        break
      case OrderStatusEnum.WaitForReceiving:
        if (obj.isShippingInfoPushWx){
          openBusinessFn(obj.wxPayNo)
        }else if (completeType == 5){
          OkClick(3,true)
        }else {
          showDialog(OrderCode.value,1)
        }
        break
    }
  } else {
    switch (card_static.value) {
      case OrderStatusEnum.Unpaid:
        showDialog(OrderCode.value,2)
        break
      case OrderStatusEnum.WaitForReceiving:
        // 查看物流
        showModelClick(OrderCode.value)
        break
      case OrderStatusEnum.Cancel:
        showDialog(OrderCode.value,0)
        break
    }
  }
}
const OkClick = (e:number,btn_status:boolean) => {
  switch (e) {
    case OrderStatusEnum.Unpaid:
      if (btn_status) {
        PostCancelOrder(OrderCode.value)
      }else {
        PostPayOrder(OrderCode.value)
      }
      break
    case OrderStatusEnum.WaitForReceiving:
      if (props.isIntegral == '1'){
        PostPointConfirmSign(OrderCode.value)
      }else {
        PostConfirmSign(OrderCode.value)
      }
      break
    case OrderStatusEnum.Cancel:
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
        messageRef.value.msg = `删除失败：${res}`
        messageRef.value.show = true
      }
      showTip.value = false
    }).catch(err=>{
      messageRef.value.msg = `删除失败：${err}`
      messageRef.value.show = true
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
      messageRef.value.msg = `确认收货失败：${err}`
      messageRef.value.show = true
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
      messageRef.value.msg = `确认收货失败：${err}`
      messageRef.value.show = true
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
      messageRef.value.msg = `交易取消失败：${err}`
      messageRef.value.show = true
    }).finally(()=>{
      uni.hideLoading();
    })
  })
}
// 更新列表
const changeList = (key:boolean,code:string,status:number) => {
  const index = props.card_list.findIndex((e: { code: string }) => e.code == code)
  if (index < 0) return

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
      orderCode:code,
      isIntegral:(props.isIntegral == '1' || orderType.value == 3)?'1':'0',
      fromType:FromType.value
    }
  })
}

const openBusinessFn = (wxPayNo: string): void => {
  uni.showLoading({ mask: true })
  //拉起确认收货组件
  if (wx.openBusinessView) {
    wx.openBusinessView({
      businessType: 'weappOrderConfirm',
      extraData: {
        transaction_id: wxPayNo
      },
      success: e => {
        if (e.extraData.status === 'success') {
          OkClick(3,true)
        } else if (e.extraData.status === 'fail') {
          // 用户确认收货失败
          console.log('下单opedId和确认收货人的要一致')
        } else if (e.extraData.status === 'cancel') {
          // 用户取消
          console.log('需要确定用户状态为待发货')
        }
      },
      fail: e => {
        console.log("e2", e)
      },
      complete: e => {
        console.log("e3", e)
        console.log("无论是否成功都会执行")
      }
    });
  } else {
    //引导用户升级微信版本
    uni.showToast({
      title: "请升级微信版本",
      duration: 3000,
      icon: "none",
    });
  }
}

const showModelClick = (code:string) =>{
  if (getLogisticsChannels.value == 1) {
     getOrderLogistics(code,`${routesMap[RouteName.Order].path}`)
     return
  }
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
      messageRef.value.msg = `物流查询失败：${e}`
      messageRef.value.show = true
    })
  }).catch (e=>{
    messageRef.value.msg = `获取物流序列号失败：${e}`
    messageRef.value.show = true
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
.chineseMedicineCard{
  border-radius: 16rpx;
  background: #F8F8F8;
  padding: 24rpx;
  box-sizing: border-box;
  margin: 10rpx 0rpx;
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