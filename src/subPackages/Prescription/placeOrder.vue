<template>
  <view class="placeOrder-box">
    <Header title="开方结果"></Header>
    <Step static=3></Step>
    <view class="placeOrder-subject" :style="customStyle">
      <view class="char-box">
        <view class="head">
          <van-image
              round
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              :src="images"
          />
        </view>
        <view>
          <v-row>
            <view class="title-text2">{{name}}</view>
          </v-row>
          <v-row>
            <view class="desc-text3">{{platform}}</view>
          </v-row>
        </view>
      </view>
      <view class="chat-box left">
        <view class="chat">
          已提交处方申请
          <text class="text-src" @click="viewPres">查看</text>
        </view>
        <view class="head">
          <van-image
              round
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              :src="userImages || '../../../static/images/prescription/defaultAvatar.png'"
          />
        </view>
      </view>
      <view class="chat-box right">
        <view class="head">
          <van-image
              round
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              :src="images || '../../../static/images/prescription/doctor.png'"
          />
        </view>
        <view class="chat">
          医生确认信息后将为你开处方单，请稍等...
        </view>
      </view>
      <view class="chat-box right">
        <view class="head">
          <van-image
              round
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              :src="images || '../../../static/images/prescription/doctor.png'"
          />
        </view>
        <view class="chat">
          已为你开好处方单，请遵处方用药医嘱使用!
        </view>
      </view>
      <view class="chat-box right">
        <view class="head">
          <van-image
              round
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              :src="images || '../../../static/images/prescription/doctor.png'"
          />
        </view>
        <view class="chat-button-box">
          <van-image
              width="528rpx"
              height="236rpx"
              src="../../../static/images/prescription/dialogueBackground.png"
          />
          <view class="chat-button-text">
            <view class="text">已开处方单，请核对信息并下单购买</view>
            <view class="chat-button">
              <view class="left-button">
                <van-button round type="default" @click="viewPres">查看处方</van-button>
              </view>
              <view class="right-button">
                <van-button color="linear-gradient(90deg,#FF8B03 0%,#FF4E01 100%)" round type="default" @click="PostPres">下单购买</van-button>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
  <ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
</template>

<script setup lang="ts">
import Header from "@/subPackages/Prescription/components/Header.vue";
import Step from "@/subPackages/Prescription/components/Step.vue";
import {placeTherapyPresConfirmOrder} from '@/services/api/placeOrder';
import {TherapyPres} from "@/services/api/Order";
import {computed, ref} from "vue"
import userRectInfo from '@/hooks/useRectInfo'
import {onLoad} from "@dcloudio/uni-app";
import {PrescriptionGetRecord} from "@/services/api/prescription";
import {createCacheStorage} from "@/utils/cache/storage";
import {CacheConfig} from "@/utils/cache/config";
import {navigateTo, redirectTo} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
import ToastBanner from "@/components/ToastBanner/index.vue";
const messageRef = ref({
  msg:'',
  show:false,
})
const { getRectSizeInfo, rectInfo } = userRectInfo()
const customStyle = computed(() => {
  return {
    top: `${rectInfo.value.mTSize + 248 + rectInfo.value.mBSize}rpx`,
  }
})
const id = ref<number>(0)
// 是否代下单 1:是,
const placeOrderKey = ref<string>('')
const name = ref<string>('')
const platform = ref<string>('')
const orderCode = ref<string>('')
const orderJumpFlag = ref<number>(0)
const images = ref<string>('')
const userImages = ref<string>('')
// 跳转处方详情
const viewPres = ()=>{
  navigateTo({
    url: RouteName.PrescriptionDetail,
    props:{
      id:id.value,
      placeOrderKey:placeOrderKey.value
    }
  })
}
const PostPres = async() => {
  try{
    let res = null
    if(placeOrderKey.value == '1'){
      res = await placeTherapyPresConfirmOrder(id.value);
    }else {
      res= await TherapyPres(id.value);
    }
    const orderInfo = encodeURIComponent(JSON.stringify(res));
    // await redirectTo({
    //   url: RouteName.OrderConfirm,
    //   props:{
    //     orderInfo:orderInfo,
    //     placeOrder:placeOrderKey.value
    //   }
    // })
    if (orderJumpFlag.value === 1){
      // 跳转收银台
      await redirectTo({
        url: RouteName.Pay,
        props: {
          orderCode: orderCode.value,
          placeOrder: placeOrderKey.value,
        }
      })
    }else if (orderJumpFlag.value === 0){
      // 跳转订单确认
      await redirectTo({
        url: RouteName.OrderConfirm,
        props: {
          orderInfo: orderInfo,
          placeOrder:placeOrderKey.value
        }
      })
    }else if (orderJumpFlag.value === 2){
      // 订单详情页
      await redirectTo({
        url: RouteName.OrderDetail,
        props: {
          orderCode: orderCode.value,
          placeOrder: placeOrderKey.value,
        }
      })
    }
  }
  catch (e) {
    messageRef.value.msg = `处方单确认失败：${e}`
    messageRef.value.show = true
  }
}

const getPres = (id) => {
  PrescriptionGetRecord(id).then(res=>{
    name.value = res.doctorName.slice(0,1) + '医生'
    platform.value = res.platform
    orderCode.value = res.orderCode
    orderJumpFlag.value = res.orderJumpFlag
    images.value = res.doctorImg
  }).catch (e=>{
    messageRef.value.msg = `获取医生信息失败：${e}`
    messageRef.value.show = true
  })
  const userInfoStorage = createCacheStorage(CacheConfig.UserInfo);
  userImages.value = userInfoStorage.get().img;
}
onLoad(async (e) => {
  id.value = e.id
  placeOrderKey.value = e.placeOrderKey
  getPres(e.id)
  //获取头部信息
  getRectSizeInfo()
})
</script>

<style scoped lang="scss">
@import '@/static/css/Order.css';
::v-deep .bar-index--van-nav-bar{
  background-color: transparent;
}
.placeOrder-box{
  width: 100vw;
  height: 100vh;
  z-index: -999;
  background-image: linear-gradient(to bottom, #D3E6FF, #F8F8F8);
  .placeOrder-subject{
    position: fixed;
    background: #F8F8F8;
    border-radius: 32rpx 32rpx 0 0;
    width: calc(100% - 24rpx - 24rpx);
    //width: calc(100vw - 48rpx);
    height: calc(100% - 208rpx - 120rpx);
    padding: 48rpx 24rpx 121rpx 24rpx;
    overflow: auto;
    z-index: 200;
    .chat-box{
      display: flex;
      justify-content: space-between;
      padding-top: 48rpx;
      .head-right{
        width: calc(20% - 48rpx);
      }
      .chat{
        padding: 20rpx 24rpx 18rpx 24rpx;
        font-weight: 400;
        font-size: 28rpx;
        color: #333333;
        line-height: 33rpx;
        text-align: left;
        background: #FFFFFF;
        border-radius: 8rpx 8rpx 8rpx 8rpx;
        .text-src{
          padding-left: 16rpx;
          color: #1677FF;
        }
      }
      .chat-button-box{
        width: 528rpx;
        height: 236rpx;
        position: relative;
        .chat-button-text{
          position: absolute;
          top: 0;
          margin: 52rpx 16rpx 16rpx 16rpx;
          width: 496rpx;
          height: 168rpx;
          background: #FFFFFF;
          box-shadow: 0 0 16rpx 4rpx #EFAB5A;
          border-radius: 8rpx 8rpx 8rpx 8rpx;
          .text{
            padding: 24rpx;
            font-weight: bold;
            font-size: 28rpx;
            color: #FF4D00;
            line-height: 40rpx;
            text-align: left;
            font-style: normal;
            text-transform: none;
          }
          .chat-button{
            display: grid;
            grid-template-columns: 4fr 4fr;
            background: #fff;
            margin-bottom: 28rpx;
            box-sizing: border-box;
            .left-button{
              ::v-deep button{
                width: 94%;
                height: 64rpx;
                font-size: 28rpx;
                background-color: #FFEDE5;
                color: #FF4D00 !important;
                border-width: 0;
              }
            }
            .right-button{
              ::v-deep button{
                width: 94%;
                height: 64rpx;
                font-size: 28rpx;
                color: #fff !important;
              }
            }
          }
        }
      }
    }
    .char-box{
      display: flex;
      align-items: center;
      //justify-content: space-between;
      padding: 24rpx;
      line-height: 33rpx;
      font-weight: bold;
      background: #FFFFFF;
    }
    .right{
      float: left;
      .chat{
        margin-right: 70rpx;
      }
    }
    .left{
      float: right;
      .chat{
        margin-left: 70rpx;
      }
    }
  }
}
</style>