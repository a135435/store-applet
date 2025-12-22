<template>
  <view class="details-box" :style="{background: 'linear-gradient(to bottom, #FFC4C4 0%, #F8F8F8 80%);',}">
    <van-nav-bar :customStyle="customStyle"
    >
      <view slot="title">
        <text style="font-size:32rpx;font-weight: 400;color: #000000">售后详情</text>
      </view>
      <view slot="left" @click="jumpBack">
        <van-icon name="arrow-left" size="40rpx" custom-style="color: #000000"/>
      </view>
    </van-nav-bar>
    <view v-if="!token" class="empty-box">
      <van-empty style="margin: auto;" image="../../../static/images/order/access_denied.png" description="登录后查看">
        <van-button custom-style="padding:0 60rpx" round type="primary"
                    @click="jumpToUrl('Login')">
          登录查看订单
        </van-button>
      </van-empty>
    </view>
    <view v-else-if="union">
      <view class="details-subject">
        <view>
          <van-row>
            <van-col span="4">
              <van-image class="center" width="76rpx" height="76rpx" :src="afterSaleStatic[afterSale.state].imgUrl || ''" />
            </van-col>
            <van-col span="18">
              <view class="status-title">{{ afterSaleStatic[afterSale.state].name }}</view>
            </van-col>
          </van-row>
        </view>
        <view v-if="afterSaleStatic[afterSale.state].Cause  && (afterSaleStatic[afterSale.state].CauseType?afterSale.type == afterSaleStatic[afterSale.state].CauseType:true)" class="commodity-message">
          <van-row>
            <view class="commodity-title">{{afterSaleStatic[afterSale.state].causeStr}}</view>
          </van-row>
          <van-row v-if="afterSale.rejectionReasonDescription">
            <view class="commodity-desc no-break" style="padding: 0;margin: 0">{{afterSale.rejectionReasonDescription}}</view>
          </van-row>
          <van-row v-else-if="afterSale.state==9 && afterSale.refundType==2">
            <view class="commodity-desc no-break" style="padding: 0;margin: 0">线下退款</view>
          </van-row>
          <van-row v-else>
            <view class="commodity-desc no-break" style="padding: 0;margin: 0">{{afterSaleStatic[afterSale.state].causeTitle}}</view>
          </van-row>
          <van-row>
            <view style="font-weight: 400;
                  font-size: 24rpx;
                  color: #999999;
                  line-height: 28rpx;">
              {{ afterSale.updateTime }}
            </view>
          </van-row>
        </view>
        <view v-if="afterSaleStatic[afterSale.state].ReturnLogistics" class="commodity-message">
          <van-row>
            <view class="commodity-title">退货物流</view>
          </van-row>
          <van-row>
            <van-col span="6">
              <view class="commodity-name">物流公司</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc">{{ afterSale.shipCompanyName }}</view>
            </van-col>
          </van-row>
          <van-row>
            <van-col span="6">
              <view class="commodity-name">物流单号</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc">{{ afterSale.trackingNo }}</view>
            </van-col>
          </van-row>
        </view>
        <view v-if="afterSaleStatic[afterSale.state].ReturnInformation" class="commodity-message">
          <van-row>
            <view class="commodity-title">商家退货信息</view>
          </van-row>
          <van-row>
            <van-col span="6">
              <view class="commodity-name">收件人</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc">{{ afterSale.customerAddressDTO.name}}</view>
            </van-col>
          </van-row>
          <van-row>
            <van-col span="6">
              <view class="commodity-name">联系电话</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc">{{ afterSale.customerAddressDTO.mobile }}</view>
            </van-col>
          </van-row>
          <van-row>
            <van-col span="6">
              <view class="commodity-name">收货地址</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc no-break">{{ siteStr(afterSale.customerAddressDTO) }}</view>
            </van-col>
          </van-row>
          <van-row v-if="afterSale.state == 4">
            <van-button
                round @click="jumpClick('LogisticsDetail',afterSale)"
                custom-style="
                        height:48rpx;
                        font-size:24rpx;
                        line-height:40rpx;
                        float:right
                "
                type="primary"
            >填写物流单号</van-button>
            <view v-if="afterSale.cancellationTime" class="time-item"
                  style="float:right;margin: 0;padding: 0 8rpx 0 0;">
              <van-count-down use-slot
                  :time="afterSale.cancellationTime"
                  @change="timeDataChange"
                  @finish="timeFinish()">
                  <text>倒计时:</text>
                  <text v-if="afterSale.timeData.days">{{ afterSale.timeData.days }}天</text>
                  <text v-if="afterSale.timeData.hours">{{ afterSale.timeData.hours>10?afterSale.timeData.hours:'0'+afterSale.timeData.hours }}:</text>
                  <text>{{ afterSale.timeData.minutes>10?afterSale.timeData.minutes:'0'+afterSale.timeData.minutes}}:</text>
                  <text>{{ afterSale.timeData.seconds>10?afterSale.timeData.seconds:'0'+afterSale.timeData.seconds }}</text>
              </van-count-down>
            </view>
          </van-row>
        </view>
        <view class="details-message">
          <van-row gutter="">
            <van-col span="8">
              <view class="details-title" style="margin-bottom: 20rpx">售后商品</view>
            </van-col>
          </van-row>
          <van-row v-for="(item,index) in afterSale.orderItemDTOList" :key="index">
            <van-col span="5">
              <van-uploader  accept="media" :file-list="[{url:item.productImgPath}]" :deletable="false" :disabled="true" :show-upload="false"/>
            </van-col>
            <van-col span="19" >
              <van-row>
                <van-col span="18">
                  <text class="details-top-r no-break">{{productStr(item)}}</text>
                </van-col>
                <van-col span="6" style="float: right">
                  <text class="details-top-l">￥{{ item.price / 100 }}</text>
                </van-col>
              </van-row>
              <van-row>
                <van-col span="6" style="float: right">
                  <text class="details-desc">X{{item.count}}</text>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <van-row v-if="afterSale.type < 3">
            <van-col span="24">
              <view class="details-price" style="float: right">退款金额￥{{afterSale.refundAmount / 100}}</view>
            </van-col>
          </van-row>
        </view>
        <view class="commodity-message">
          <van-row style="margin: 10rpx 0;">
            <van-col span="7">
              <view class="commodity-name">售后类型</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">{{ typeStr[afterSale.type]}}</view>
            </van-col>
          </van-row>
          <van-row style="margin: 10rpx 0;">
            <van-col span="7">
              <view class="commodity-name">申请原因</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay no-break">{{reasonStr[afterSale.reason]}}</view>
            </van-col>
          </van-row>
          <van-row v-if="afterSale.reasonDescription" style="margin: 10rpx 0;">
            <van-col span="7">
              <view class="commodity-name">具体描述</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay no-break">{{afterSale.reasonDescription}}</view>
            </van-col>
          </van-row>
          <van-row v-show="fileList.length>=1" style="margin: 10rpx 0;">
            <van-col span="7">
              <view class="commodity-name">相关图片</view>
            </van-col>
            <van-col span="17">
              <van-uploader style="float:right"  accept="media" :file-list="fileList" :deletable="false" :disabled="true" :show-upload="false"/>
            </van-col>
          </van-row>
          <van-row style="margin: 10rpx 0;">
            <van-col span="7">
              <view class="commodity-name">联系电话</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">{{afterSale.phone}}</view>
            </van-col>
          </van-row>
          <van-row style="margin: 10rpx 0;">
            <van-col span="7">
              <view class="commodity-name">售后单号</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">{{afterSale.recordNo}}</view>
            </van-col>
          </van-row>
          <van-row style="margin: 10rpx 0;">
            <van-col span="6">
              <view class="commodity-name">创建时间</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{afterSale.createTime}}</view>
            </van-col>
          </van-row>
        </view>
      </view>
      <view class="details-operation">
        <view class="details-button1" style="grid-template-columns: 1fr 1fr 1fr;">
          <view class="left-button" style="grid-column: 3">
            <van-button v-if="afterSaleStatic[afterSale.state].Cancel && systemStore.getIsRefundRevokeEnable" round type="default" @click="buttonClick('请确认是否撤消售后单申请')">撤消申请</van-button>
            <van-button v-else-if="afterSaleStatic[afterSale.state].Del" round type="default" @click="buttonClick('请确认是否删除售后单')">删除</van-button>
          </view>
        </view>
      </view>
    </view>
    <view v-else class="empty-box" >
      <van-empty style="margin: auto;" image="../../../static/images/order/access_denied.png" description="暂无查看权限"/>
    </view>
    <van-dialog id="van-dialog" />
    <TipModal v-model:show="showTip" :desc="desc" @onOk="OkClick()"/>
    <ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
  </view>
</template>
<script setup lang="ts">
import {order} from '../hooks'
import {AfterDelete, doAction, getMyRecord} from '@/services/api/Order'
import {computed, ref} from "vue"
import {onHide, onLoad, onShow, onUnload} from "@dcloudio/uni-app";
import TipModal from "@/subPackages/Order/components/Tip.vue";
import userRectInfo from "@/hooks/useRectInfo"
import {navigateBack, navigateTo, redirectTo} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
import {useCommon} from "@/hooks";
import {storeToRefs} from "pinia";
import {detail} from "@/subPackages/Order/hooks";
import type {afterSaleObj} from "@/subPackages/Order/hooks/type";
import {userInfoStore} from "@/stores/modules/user";
import {CustomerOperation} from "@/subPackages/Order/hooks/showConfigEum";
import ToastBanner from "@/components/ToastBanner/index.vue";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
const systemStore = useSystemStoreWithoutSetup();
const {afterSaleStatic,typeStr,reasonStr,AfterSaleRecordDTO} = detail()
const {Order_Time, productStr, jumpClick} = order()
const { jumpToUrl } = useCommon()
const { getRectSizeInfo, rectInfo } = userRectInfo()
const id = ref<string>('')
const messageRef = ref({
  msg:'',
  show:false,
})
const afterSale = ref<afterSaleObj>(AfterSaleRecordDTO);
const customStyle = computed(() => {
  return `
  background-color: transparent;
  z-index: 200;
  position: fixed;
  width: 100vw;
  padding-top: ${rectInfo.value.mTSize}px;
  top: -20rpx`
})
const fileList = ref<any>([
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片1',
  },
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片2',
  }
])
// 是否第一次进入页面 1:是,
const Load = ref<boolean>(true)
// 定时器
const time = ref<any>()
//提示弹窗
const showTip = ref<boolean>(false)
//弹窗内容
const desc = ref<string>('')
//权限
const union = ref<boolean>(true)
//token
const { token } = storeToRefs(userInfoStore())
//物流信息
const step = ref({
  list:[],
  trackingNo:'',
  shipCompanyName:''
})
// 收货地址拼接
const siteStr = (e:any) =>{
  let str = ''
  if (e.province){
    str = e.province
  }
  if (e.cityName){
    str += ' ' + e.cityName
  }
  if (e.area){
    str += ' ' + e.area
  }
  if (e.town){
    str += ' ' + e.town
  }
  if (e.address){
    str += ' ' + e.address
  }
  return str
}
const timeDataChange = (e) => {
  afterSale.value.timeData = e.detail
}
const timeFinish = () => {
  doAction({
    data: {
      recordNo: id.value,
      action: CustomerOperation.RETURN_TIMEOUT,
    }
  }).then(e=>{
    redirectTo({
      url:RouteName.AfterSaleDetail,
      props:{
        orderCode:id.value
      }
    })
  }).catch(err=>{
    messageRef.value.msg = `退货退款关闭失败：${err}`
    messageRef.value.show = true
  })
}

const buttonClick = (s:string) => {
  desc.value = s
  showTip.value = true
}
// 弹窗点击事件
const OkClick = () => {
  if (afterSaleStatic[afterSale.value.state].Cancel){
    doAction({
      data: {
        recordNo: id.value,
        action: CustomerOperation.WITHDRAW_APPLICATION,
      }
    }).then(e=>{
      redirectTo({
        url:RouteName.AfterSaleDetail,
        props:{
          orderCode:id.value
        }
      })
    }).catch(err=>{
      messageRef.value.msg = `撤消申请失败：${err}`
      messageRef.value.show = true
    })
  }else {
    AfterDelete(id.value).then(e=>{
      if (e){
        navigateBack()
      }
    }).catch(err=>{
      messageRef.value.msg = `删除售后订单失败：${err}`
      messageRef.value.show = true
    })
  }
}

// 返回订单列表
const jumpBack = () => {
  let pages = getCurrentPages();
  if(pages[pages.length - 2]){
    //如果有上一页，就返回上一页
    navigateBack()
  }else{
    uni.switchTab({
      url: '../../User/index'
    })
  }
}
function OrderInit() {
  uni.showLoading({
    title: "加载中...",
    mask: true,
  });
  getMyRecord(id.value).then(e=>{
    afterSale.value= e
    // 4=待客户退货
    if (afterSale.value.state == 4 && afterSale.value.returnsDeadline){
      afterSale.value.cancellationTime = Order_Time(afterSale.value.returnsDeadline)
      afterSale.value.timeData = {
        days:0,
        hours:0,
        minutes:0,
        seconds:0
      }
    }
    fileList.value = afterSale.value.afterSaleImgDTOList.map((item)=>{return {url:item.path,name:item.img}})
  }).catch(err=>{
    messageRef.value.msg = `获取详情失败：${err}`
    messageRef.value.show = true
    if(err != '令牌无效'){
      setTimeout(function () {
        navigateBack()
      },3000)
    }
  }).finally(()=>{
    uni.hideLoading();
  })
}
onLoad(e => {
  wx.showLoading({
    title: '加载中',
  })
  setTimeout(function () {
    wx.hideLoading()
  }, 2000)
  getRectSizeInfo()
  id.value = e.orderCode
  OrderInit()
})
onShow(e=>{
  if (token.value && !Load.value){
    OrderInit()
  }
  Load.value = false
})
</script>

<style lang="scss" scoped>
@import "../../../static/css/Order.css";
$bot:128rpx;
$top:166rpx;
::v-deep .van-cell{
  padding-left: 0 !important;
}
.details-box{
  width: 100vw;
  height: 100vh;
  z-index: -999;
  .details-subject{
    position: fixed;
    width: 100vw;
    height: calc(100% - #{$bot} - #{$top});
    padding-bottom: 121rpx;
    top: 166rpx;
    overflow: auto;
    z-index: 200;
    .status-title{
      font-weight: bold;
      font-size: 36rpx;
      color: #333333;
      line-height: 76rpx;
    }
    .status-desc{
      font-weight: 400;
      font-size: 24rpx;
      color: #333333;
      line-height: 40rpx;
    }
    .details-site{
      background-color: #FFFFFF;
      border-radius: 20rpx;
      padding: 16rpx 24rpx;
      margin: 20rpx 24rpx;
      .site-people{
        font-weight: bold;
        font-size: 28rpx;
        color: #333333;
        line-height: 33rpx;
      }
      .site-desc{
        font-weight: 400;
        font-size: 24rpx;
        color: #666666;
        line-height: 28rpx;
      }
    }
    .logistics-message{
      background-color: #FFFFFF;
      border-radius: 20rpx;
      padding: 16rpx 24rpx;
      margin: 20rpx 24rpx;
      .red-icon{
        width: 16rpx;
        height: 16rpx;
        margin-left: 6rpx;
        background: #4DA4FF;
        border-radius: 16rpx;
      }
      .logistics-title{
        font-weight: bold;
        font-size: 32rpx;
        color: #333333;
        line-height: 40rpx;
      }
      .logistics-right{
        font-weight: 400;
        font-size: 24rpx;
        color: #333333;
        line-height: 40rpx;
      }
      .logistics-status{
        font-weight: bold;
        font-size: 28rpx;
        color: #4DA4FF;
        line-height: 33rpx;
      }
      .logistics-time{
        font-weight: 400;
        font-size: 24rpx;
        color: #333333;
        line-height: 28rpx;
      }
      .logistics-desc{
        font-weight: 400;
        font-size: 20rpx;
        color: #333333;
        line-height: 23rpx;
      }
    }
    .details-message{
      background-color: #FFFFFF;
      border-radius: 20rpx;
      padding: 16rpx 24rpx;
      margin: 20rpx 24rpx;
      .ethicals{
        background-color: #1677FF;
        color: #FFFFFF;
        font-size: 16rpx;
        padding: 6rpx 10rpx;
        border-radius:4rpx
      }
      .details-title{
        font-weight: bold;
        font-size: 32rpx;
        color: #333333;
        line-height: 40rpx;
      }
      .details-top-r{
        font-weight: bold;
        font-size: 24rpx;
        color: #333333;
        line-height: 28rpx;
      }
      .details-top-l{
        font-weight: bold;
        font-size: 24rpx;
        color: #333333;
        line-height: 28rpx;
      }
      .details-desc{
        font-weight: 400;
        font-size: 24rpx;
        color: #999999;
        line-height: 28rpx;
      }
      .details-price{
        font-weight: bold;
        font-size: 28rpx;
        color: #333333;
        line-height: 33rpx;
      }
      ::v-deep .uploader-index--van-uploader__preview{
        margin: 16rpx 16rpx 16rpx 0;
        width: 112rpx !important;
        height: 112rpx !important;
      }
      ::v-deep .uploader-index--van-uploader__file{
        width: 112rpx !important;
        height: 134rpx !important;
      }
      ::v-deep .uploader-index--van-uploader__preview-image{
        border-radius: 16rpx;
        width: 112rpx !important;
        height: 112rpx !important;
      }
    }
    .commodity-message{
      background-color: #FFFFFF;
      border-radius: 20rpx;
      padding: 16rpx 24rpx;
      margin: 20rpx 24rpx;
      view{
        margin: 4rpx 0;
        padding: 12rpx 0;
      }
      .time-item {
        display: inline-flex;
        margin-right: 8rpx;
        line-height: 40rpx;
        text{
          font-weight: 400;
          font-size: 20rpx;
          color: #FF6864;
          line-height: 40rpx;
        }
      }
      .pay{
        float: right;
      }
      .commodity-title{
        font-weight: bold;
        font-size: 32rpx;
        color: #333333;
        line-height: 40rpx;
      }
      .commodity-name{
        font-weight: 400;
        font-size: 28rpx;
        color: #666666;
        line-height: 40rpx;
      }
      .commodity-desc{
        //margin-left: 4rpx;
        font-weight: 400;
        font-size: 28rpx;
        color: #333333;
        line-height: 40rpx;
      }
    }
    .prescription-message{
      margin: 20rpx 24rpx;
      border-radius: 16rpx;
      box-sizing: border-box;
      .closeRecipeInfo {
        background: #fff;
        height: 64rpx;
        border-radius: 16rpx;
        font-size: 24rpx;
        display: flex;
        justify-content: center;
        align-items: center;
      }
    }
  }
  .details-operation{
    z-index: 200;
    position: fixed;
    width: 100vw;
    bottom: 0;
    .details-button{
      position: fixed;
      left: 0;
      bottom: 0;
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
      grid-template-columns: 3fr 8fr;
      background: #fff;
      padding: 16rpx 24rpx;
      box-sizing: border-box;
      .left-button{
        text-align: center;
        ::v-deep button{
          width: 180rpx;
          height: 80rpx;
          font-size: 28rpx;
          background-color: #ECF5FF;
          color: #4DA4FF !important;
        }
      }
    }
  }
}
.empty-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100vh;
}
::v-deep .van-hairline--bottom:after{
  border-bottom-width: 0;
}
::v-deep .uploader-index--van-uploader__preview{
  width: 134rpx !important;
  height: 134rpx !important;
}
::v-deep .uploader-index--van-uploader__file{
  width: 134rpx !important;
  height: 134rpx !important;
}
::v-deep .uploader-index--van-uploader__preview-image{
  border-radius: 16rpx;
  width: 134rpx !important;
  height: 134rpx !important;
}
</style>