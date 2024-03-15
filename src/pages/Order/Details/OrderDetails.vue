<template>
  <view class="details-box" :style="{backgroundImage:order_static[OrderData.status].background_image}">
    <van-nav-bar
        custom-style="background-color: rgba(255, 255, 255, 0);z-index: 200;
        position: fixed;
        width: 100vw;
        height:108rpx;
        top: 0;"
        @click-left=""
        @click-right=""
    >
      <view slot="title">
        <text style="font-size:36rpx;font-weight: 550">订单详情</text>
      </view>
      <view slot="left" @click="jumpBack">
        <van-icon name="arrow-left" style="font-size:42rpx;color: #14232B"/>
      </view>
    </van-nav-bar>
    <view class="details-subject">
      <view class="details-static">
        <van-row>
          <van-col span="4">
            <van-image class="center" style="margin-top: 12rpx;" width="76rpx" height="76rpx" :src="order_static[OrderData.status].images" />
          </van-col>
          <van-col span="18">
            <van-row gutter="16">
              <text class="title-text1">{{ order_static[OrderData.status].name }}</text>
            </van-row>
            <van-row gutter="16">
              <text class="desc-text1">
                {{ order_static[OrderData.status].desc }}
              </text>
            </van-row>
          </van-col>
        </van-row>
      </view>
      <view class="details-site">
        <van-row gutter="10">
          <van-col span="3">
            <view class="site-images">
              <van-image width="64rpx" fit="contain" height="64rpx" src="../../../static/images/Slice 14.png"/>
            </view>
          </van-col>
          <van-col span="20">
            <van-row gutter="16">
              <text class="title-text2">{{ OrderData.customerAddressDTO.name }}</text>
              <text class="title-text2" style="margin-left: 10rpx">{{ OrderData.customerAddressDTO.name }}</text>
            </van-row>
            <van-row gutter="16">
              <view class="desc-text2">
                {{'您的订单正在安排发货'}}
              </view>
            </van-row>
          </van-col>
        </van-row>
      </view>
      <view class="logistics-message">
        <van-row gutter="10">
          <van-col span="12">
            <view class="title-text1">物流信息</view>
          </van-col>
          <van-col span="12">
            <view class="desc-text1" style="float: right" @click="showModelClick">
              详细信息
              <van-image width="28rpx" fit="contain" height="28rpx" src="../../../static/images/下拉@2x.png" />
            </view>
          </van-col>
        </van-row>
        <van-row>
          <van-col style="width: 10%">
            <view class="center" style="height: 40rpx">
              <view class="red-icon">
              </view>
            </view>
          </van-col>
          <van-col style="width: 90%">
            <view style="height: 40rpx;margin-left: 12rpx">
              <text class="title-text2" style="color:#FF4D00">{{ OrderData.customerAddressDTO.state }}</text>
              <text class="desc-text1" style="margin-left: 10rpx">{{ OrderData.customerAddressDTO.acceptTime }}</text>
            </view>
          </van-col>
        </van-row>
        <van-row>
            <view class="desc-text2" style="margin-left: 32rpx;width: 90%">
              {{OrderData.customerAddressDTO.acceptStation}}
<!--              <text style="color: #FF4D00">1582314123413</text>-->
            </view>
        </van-row>
      </view>
      <view class="details-message">
        <van-row gutter="">
          <van-col span="8">
            <view class="title-text1" style="margin-bottom: 20rpx">商品信息</view>
          </van-col>
        </van-row>
        <van-row v-for="(item,index) in OrderData.orderItemDTOList" :key="index">
          <van-col span="4">
            <van-image width="112rpx" fit="contain" height="112rpx" :src="item.path" />
          </van-col>
          <van-col span="20">
            <van-row>
              <van-col span="18">
                <text v-show="item.isPres" class="ethicals">处方药</text>
                <text class="desc-text1">{{item.productName}}</text>
              </van-col>
              <van-col span="6" style="float: right">
                <text class="desc-text1">{{item.price}}</text>
              </van-col>
            </van-row>
            <van-row gutter="16">
              <van-col span="16">
                <text class="desc-text2">{{item.specId}}</text>
              </van-col>
              <van-col span="8" style="float: right">
                <text class="desc-text2">X{{item.count}}</text>
              </van-col>
            </van-row>
          </van-col>
        </van-row>
        <van-row gutter="">
          <van-col span="24">
            <view class="title-text1" style="float: right">实付款￥{{OrderData.payedMoney}}</view>
          </van-col>
        </van-row>
      </view>
      <view class="commodity-message">
        <van-row>
          <view class="title-text1">订单信息</view>
        </van-row>
        <van-row style="margin: 10rpx 0;">
          <van-col span="5">
            <view class="title-text2">订单编号</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{ OrderData.code }}</view>
          </van-col>
        </van-row>
        <van-row>
          <van-col span="5">
            <view class="title-text2">手机号码</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{ OrderData.customerAddressDTO.mobile }}</view>
          </van-col>
        </van-row>
        <van-row>
          <van-col span="5">
            <view class="title-text2">创建时间</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{OrderData.createTime}}</view>
          </van-col>
        </van-row>
        <van-row>
          <van-col span="5">
            <view class="title-text2">取消时间</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{OrderData.cancelTime}}</view>
          </van-col>
        </van-row>
        <van-row>
          <van-col span="5">
            <view class="title-text2">下单时间</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{OrderData.customerAddressDTO.createTime}}</view>
          </van-col>
        </van-row>
        <van-row>
          <van-col span="5">
            <view class="title-text2">发货时间</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{OrderData.shipTime}}</view>
          </van-col>
        </van-row>
        <van-row>
          <van-col span="5">
            <view class="title-text2">签收时间</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{OrderData.completeTime}}</view>
          </van-col>
        </van-row>
      </view>
      <view class="prescription-message">
        <view>
          展开处方单信息
          <van-image width="28rpx" fit="contain" height="28rpx" src="../../../static/images/下拉@2x.png" />
        </view>
      </view>
    </view>
    <view class="details-operation">
      <view v-if="OrderData.status === '2'" class="details-button">
        <van-button color="linear-gradient(90deg,#FF8B03 0%,#FF4E01 100%)" round type="default">确认收货</van-button>
      </view>
      <view v-else-if="OrderData.status === '0'" class="details-button1">
        <view class="left-button">
          <van-button round type="default">取消订单</van-button>
        </view>
        <view class="right-button">
          <van-button color="linear-gradient(90deg,#FF8B03 0%,#FF4E01 100%)" round type="default">去支付</van-button>
        </view>
      </view>
  <!--    <view v-else-if="OrderData.status === ''" class="details-button">-->
  <!--      <van-button color="linear-gradient(90deg,#FF8B03 0%,#FF4E01 100%)" round type="default">确认收货</van-button>-->
  <!--    </view>-->
    </view>
    <logistics v-model:show="showModal"/>
  </view>
</template>
<script setup lang="ts">
import logistics from "@/pages/Order/components/Logistics.vue";
import { order } from '../hooks'
import {GetOrder,CancelOrder,PayOrder,ConfirmSign} from '@/services/api/Order'
import {computed, reactive, ref} from "vue"
import {onLoad, onShow} from "@dcloudio/uni-app";
const id = null
const from = {
  steps:[
    {
      text: '步骤一',

      desc: '描述信息',
    },
    {
      text: '步骤二',
      desc: '描述信息',
      inactiveIcon: 'like-o',
      activeIcon: 'plus',
    },
    {
      text: '步骤三',
      desc: '描述信息',
      inactiveIcon: 'star-o',
      activeIcon: 'cross',
    },
    {
      text: '步骤四',
      desc: '描述信息',
      inactiveIcon: 'phone-o',
      activeIcon: 'fail',
    }],
  active:1,
  showModal:false
}
const {order_particulars,order_static} = order()
const OrderData = reactive({
  "id": 0,
  "createTime": "",
  "updateTime": "",
  "code": "",
  "payType": 0,
  "customerId": 0,
  "customerName": "",
  "addrId": 0,
  "presId": 0,
  "money": 0,
  "payedMoney": 0,
  "status": 0,
  "payStatus": 0,
  "payRecordId": 0,
  "completeType": 0,
  "shipCompanyName": "",
  "shipCompanyCode": "",
  "trackingNo": "",
  "fromType": 0,
  "thirdGroupMgrId": 0,
  "thirdGroupMgrName": "",
  "thirdCourseId": 0,
  "thirdCourseName": "",
  "shipTime": "",
  "completeTime": "",
  "customerAddressDTO": {
"id": 0,
    "createTime": "",
    "updateTime": "",
    "name": "",
    "mobile": "",
    "companyId": 0,
    "company": "",
    "provinceId": 0,
    "province": "",
    "cityId": 0,
    "cityName": "",
    "areaId": 0,
    "area": "",
    "townId": 0,
    "town": "",
    "address": "",
    "customerId": 0,
    "isDefault": 0,
    "isSnapshot": 0,
    "createBy": 0,
    "updateBy": 0
},
  "shipTracesDTO": {
    "id": 0,
        "createTime": "",
        "updateTime": "",
        "orderCode": "",
        "trackingNo": "",
        "shipCompanyCode": "",
        "state": "",
        "acceptStation": "",
        "acceptTime": "",
        "location": "",
        "station": "",
        "stationTel": "",
        "stationAdd": "",
        "deliveryMan": "",
        "deliveryManTel": ""
  },
  "orderItemDTOList": [
    {
      "id": 0,
      "createTime": "",
      "updateTime": "",
      "orderId": 0,
      "productId": 0,
      "specId": 0,
      "isPres": 0,
      "price": 0,
      "count": 0,
      "productName": "",
      "frontName": "",
      "path": "",
      "specName": "",
      "unitPrice": 0
    }
  ],
  "requestNo": ""
})
const details_object = ref(
    [
      {
        color: "linear-gradient(to bottom, #D3E6FF, #ffffff)",
        imgs: "../../../static/images/发货.png",
      },
      {
        color: "linear-gradient(to bottom, #FFE2F4, #ffffff)",
        imgs: "../../../static/images/交易取消.png",
      },
      {
        color: "linear-gradient(to bottom, #D3E6FF, #ffffff)",
        imgs: "../../../static/images/交易成功.png",
      },
      {
        color: "linear-gradient(to bottom, #FFE0BC, #ffffff)",
        imgs: "../../../static/images/待付款.png"
      }
    ]
)
const showModal = ref<boolean>(false)
// 获取订单详情
const GetOrderParticulars = ()=>{
  GetOrder(id).then(res=>{
    console.log(res)
  })
}
// 取消订单
const PostCancelOrder = ()=>{
  CancelOrder(id).then(res=>{
    console.log(res)
  })
}
// 支付订单
const PostPayOrder = ()=>{
  PayOrder(id).then(res=>{
    console.log(res)
  })
}
// 确认收货
const PostConfirmSign = ()=>{
  ConfirmSign(id).then(res=>{
    console.log(res)
  })
}
// 物流详情弹窗
const showModelClick = () =>{
  showModal.value = true
}
// 返回订单列表
const jumpBack = () => {
  uni.navigateBack()
}
onLoad((e) => {
  id.value = Number(e.id)
})
onShow(()=>{
  wx.showLoading({
    title: '加载中',
  })
  setTimeout(function () {
    wx.hideLoading()
  }, 2000)
  GetOrderParticulars()
})
</script>

<style lang="scss" scoped>
@import "../../../static/css/Order.css";
$bot:128rpx;
$top:166rpx;
.details-box{
  width: 100vw;
  height: 100vh;
  z-index: -999;
}
.details-subject{
  position: fixed;
  width: 100vw;
  height: calc(100% - #{$bot} - #{$top});
  padding-bottom: 121rpx;
  top: 166rpx;
  overflow: auto;
  z-index: 200;
}
.details-operation{
  z-index: 200;
  position: fixed;
  width: 100vw;
  bottom: 0;
}
.details-site{
  background-color: #FFFFFF;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;
}
.logistics-message{
  background-color: #FFFFFF;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;
}
.details-message{
  background-color: #FFFFFF;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;
}
.commodity-message{
  background-color: #FFFFFF;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;
}
.commodity-message view{
  margin: 10rpx 0;
  padding: 12rpx 0;
}
.prescription-message{
  display: flex;
  align-items: center; /* 垂直居中 */
  justify-content: center; /* 水平居中（如果需要） */
  background-color: #FFFFFF;
  color: #333333;
  font-size: 24rpx;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;
}
.details-button{
  position: fixed;
  left: 0rpx;
  bottom: 0rpx;
  width: 100%;
  box-sizing: border-box;
  padding:20rpx;
  ::v-deep button{
    width: 100%;
    height: 80rpx;
    color: #fff !important;
  }
}

.details-button1 {
  display: grid;
  grid-template-columns: 4fr 7fr;
  background: #fff;
  padding: 16rpx 24rpx;
  box-sizing: border-box;
  .left-button{
    ::v-deep button{
      width: 94%;
      height: 80rpx;
      font-size: 28rpx;
      background-color: #F8F8F8;
      color: #333333 !important;
      border-width: 0;
    }
  }
  .right-button{
    ::v-deep button{
      width: 94%;
      height: 80rpx;
      font-size: 28rpx;
      color: #fff !important;
    }
  }
}
.red-icon{
  width: 16rpx;
  height: 16rpx;
  margin-left: 6rpx;
  background: #FF4D00;
  border-radius: 16rpx;
}
.ethicals{
  background-color: #1677FF;
  color: #FFFFFF;
  font-size: 16rpx;
  padding: 6rpx 10rpx;
  border-radius:4rpx
}
</style>