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
      <van-empty style="margin: auto;" image="../../../static/images/order/暂无权限.png" description="登录后查看">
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
        <view class="commodity-message">
          <van-row>
            <view class="commodity-title">{{afterSaleStatic[afterSale.state].causeStr}}</view>
          </van-row>
          <van-row>
            <view class="commodity-desc" style="padding: 0;margin: 0">商家已收到你退回的货物，正在办理退款中。</view>
          </van-row>
          <van-row>
            <view style="font-weight: 400;
                  font-size: 24rpx;
                  color: #999999;
                  line-height: 28rpx;">
              2024-12-02 15:02:04
            </view>
          </van-row>
        </view>
        <view v-if="afterSale.state==5" class="commodity-message">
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
        <view class="commodity-message">
          <van-row>
            <view class="commodity-title">商家退货信息</view>
          </van-row>
          <van-row>
            <van-col span="6">
              <view class="commodity-name">收件人</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc">{{ afterSale.code??'' }}</view>
            </van-col>
          </van-row>
          <van-row>
            <van-col span="6">
              <view class="commodity-name">联系电话</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc">{{ afterSale.code??'' }}</view>
            </van-col>
          </van-row>
          <van-row>
            <van-col span="6">
              <view class="commodity-name">收货地址</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc">{{ afterSale.code??'' }}</view>
            </van-col>
          </van-row>
          <van-row>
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
<!--              <van-image radius="16rpx" width="112rpx" fit="contain" height="112rpx" :src="item.productImgPath" />-->
            </van-col>
            <van-col span="19" >
              <van-row>
                <van-col span="18">
                  <!--                <text v-show="item.isPres" class="ethicals">处方药</text>-->
                  <text class="details-top-r no-break">{{item.productName}}</text>
                </van-col>
                <van-col span="6" style="float: right">
                  <text class="details-top-l">￥{{ item.price / 100 }}</text>
                </van-col>
              </van-row>
              <van-row>
                <!--              <van-col span="18">-->
                <!--                <text class="details-desc no-break">{{item.specName}}</text>-->
                <!--              </van-col>-->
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
              <view class="commodity-desc pay">{{reasonStr[afterSale.reason]}}</view>
            </van-col>
          </van-row>
          <van-row style="margin: 10rpx 0;">
            <van-col span="7">
              <view class="commodity-name">具体描述</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">{{afterSale.reasonDescription}}</view>
            </van-col>
          </van-row>
          <van-row style="margin: 10rpx 0;">
            <van-col span="7">
              <view class="commodity-name">相关图片</view>
            </van-col>
            <van-col span="17">
              <van-uploader custom-style="width:30%"  accept="media" :file-list="fileList" :deletable="false" :disabled="true" :show-upload="false"/>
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
              <view class="commodity-name">售后订单</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">{{afterSale.orderCode}}</view>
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
      <view class="details-operation" v-if="placeOrder!='1'" :style="btnStyle">
        <view class="details-button1" style="grid-template-columns: 1fr 1fr 1fr;">
          <view class="left-button" style="grid-column: 3">
            <van-button round type="default" @click="buttonClick('请确认是否删除售后单')">删除</van-button>
          </view>
        </view>
      </view>
    </view>
    <view v-else class="empty-box" >
      <van-empty style="margin: auto;" image="../../../static/images/order/暂无权限.png" description="暂无查看权限"/>
    </view>
    <logistics v-model:show="showModal" :steps="step"/>
    <van-dialog id="van-dialog" />
    <TipModal v-model:show="showTip" :desc="desc" @onOk="OkClick(afterSale.state,btn_status)"/>
  </view>
</template>
<script setup lang="ts">
import logistics from "@/pages/Order/components/Logistics.vue";
import {order} from '../hooks'
import {CancelOrder, ConfirmSign, GetOrder, TracesList} from '@/services/api/Order'
import {computed, ref} from "vue"
import {onHide, onLoad, onShow, onUnload} from "@dcloudio/uni-app";
import TipModal from "@/pages/Order/components/Tip.vue";
import userRectInfo from "@/hooks/useRectInfo"
import {navigateBack, navigateTo, redirectTo} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
import {useCommon} from "@/hooks";
import {storeToRefs} from "pinia";
import {detail} from "@/pages/Order/hooks";
import {userInfoStore} from "@/stores/modules/user";
const {afterSaleStatic,AfterSaleRecordDTO,typeStr,reasonStr} = detail()
const {Order_Time,jumpClick} = order()
const { jumpToUrl } = useCommon()
const { getRectSizeInfo, rectInfo } = userRectInfo()
const id = ref<string>('')
const afterSale = ref(AfterSaleRecordDTO);
const showModal = ref<boolean>(false)
const PresShow = ref<boolean>(false)
const step_status = [
  '暂无轨迹信息',
  '已揽收',
  '在途中',
  '签收',
  '问题件',
  '转寄',
  '清关'
]
const customStyle = computed(() => {
  return `
  background-color: transparent;
  z-index: 200;
  position: fixed;
  width: 100vw;
  padding-top: ${rectInfo.value.mTSize}px;
  top: -20rpx`
})
const btnStyle = computed(() => {
  return {
    paddingBottom: `${rectInfo.value.mBSize}px`,
  }
})
const fileList = ref<any>([
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片1',
  },
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片2',
  },
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片2',
  },
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片2',
  },
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片2',
  },
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片2',
  },
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片2',
  },
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片2',
  },
  {
    url: 'https://img.yzcdn.cn/vant/leaf.jpg',
    name: '图片2',
  },
])
// 是否第一次进入页面 1:是,
const Load = ref<boolean>(true)
// 是否代下单 1:是,
const placeOrder = ref<string>('0')
// 定时器
const time = ref<any>()
//提示弹窗
const showTip = ref<boolean>(false)
//弹窗内容
const desc = ref<string>('')
//代下单链接跳转key值
const shareOrder = ref<string>('')
//按钮
const btn_status = ref<boolean>(true)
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
const timeDataChange = (e) => {
  afterSale.value.timeData = e.detail
}
const timeFinish = () => {
  CancelOrder({data:afterSale.value.code},afterSale.value['request-no']).then(res=>{
    redirectTo({
      url:RouteName.OrderDetail,
      props:{
        orderCode:id.value
      }
    })
  })
}
// 获取订单详情
// const GetOrderParticulars = (id:string,token?:string)=>{
//   uni.showLoading({
//     title: "加载中...",
//     mask: true,
//   });
//   if (placeOrder.value == '1'){
//     placeOrderDetail({orderCode: id},token).then(res=>{
//       afterSale.value= {afterSale,...res}
//       if (afterSale.value.status == 1){
//         afterSale.value.cancellationTime = Order_Time(afterSale.value.createTime,afterSale.value.cancellationTime)
//         afterSale.value.timeData = {
//           days:0,
//           hours:0,
//           minutes:0,
//           seconds:0
//         }
//       }
//       if(afterSale.value.status === 3){
//         showLogistics.value = true
//         let data = {
//           orderCode:id,
//           trackingNo:afterSale.value.trackingNo,
//           shipCompanyCode:afterSale.value.shipCompanyCode,
//         }
//         GetTracesList(data)
//         time.value = setInterval(async ()=>{
//           GetTracesList(data)
//         },3000)
//       }
//       if (afterSale.value.presId){
//         getDetail()
//       }
//     }).catch(err=>{
//       uni.showToast({
//         title: `获取详情失败：${err}`,
//         icon: "error",
//         mask: true
//       });
//       if(err != '令牌无效'){
//         setTimeout(function () {
//           navigateBack()
//         },3000)
//       }
//     }).finally(()=>{
//       uni.hideLoading();
//     })
//   }else {
//     GetOrder({orderCode: id}).then(res=>{
//       afterSale.value= {afterSale,...res}
//       if (afterSale.value.status == 1){
//         afterSale.value.cancellationTime = Order_Time(afterSale.value.createTime,afterSale.value.cancellationTime)
//         afterSale.value.timeData = {
//           days:0,
//           hours:0,
//           minutes:0,
//           seconds:0
//         }
//       }
//       if(afterSale.value.status === 3){
//         showLogistics.value = true
//         let data = {
//           orderCode:id,
//           trackingNo:afterSale.value.trackingNo,
//           shipCompanyCode:afterSale.value.shipCompanyCode,
//         }
//         GetTracesList(data)
//         time.value = setInterval(async ()=>{
//           GetTracesList(data)
//         },3000)
//       }
//       if (afterSale.value.presId){
//         getDetail()
//       }
//     }).catch(err=>{
//       uni.showToast({
//         title: `获取详情失败：${err}`,
//         icon: "error",
//         mask: true
//       });
//       if(err != '令牌无效'){
//         setTimeout(function () {
//           navigateBack()
//         },3000)
//       }
//     }).finally(()=>{
//       uni.hideLoading();
//     })
//   }
// }
// const GetTracesList = (data:any) => {
//   TracesList({
//     data
//   }).then(res=>{
//     step.value.list = res
//     step.value.trackingNo = afterSale.value.trackingNo
//     step.value.shipCompanyName = afterSale.value.shipCompanyName
//     afterSale.value.shipTracesDTO = res[0]
//   }).catch(err=>{
//     uni.showToast({
//       title: `物流查询失败：${err}`,
//       icon: "none",
//       mask: true
//     });
//     clearInterval(time.value)
//   })
// }
// 按钮组事件
const buttonClick = (s:string) => {
  btn_status.value = true
  desc.value = s
  showTip.value = true
}
// 弹窗点击事件
const OkClick = (e:number,btn:boolean) => {
  console.log(e)
}
// 取消订单
const PostCancelOrder = ()=>{
  uni.showLoading({
    title: "正在取消订单...",
    mask: true,
  });
  CancelOrder({data:afterSale.value.code},afterSale.value['request-no']).then(res=>{
    redirectTo({
      url:RouteName.OrderDetail,
      props:{
        orderCode:id.value
      }
    })
  }).catch (e=>{
    uni.showToast({
      title: `取消失败：${e}`,
      mask: true,
      icon: "none",
    });
  }).finally(()=>{
    uni.hideLoading();
  })
}



// 物流详情弹窗
const showModelClick = (num:number) =>{
  if (num){
    if (step.value?.list.length<1){
      uni.showToast({
        title: `暂无物流信息`,
        mask: true,
        icon: "none",
      });
    }else {
      showModal.value = true
    }
  }else {
    PresShow.value = true
  }
}
// 收货地址拼接
const siteStr = (e:any) =>{
  return e.province + ' ' + e.cityName + ' ' + e.area + ' ' + e.town + ' ' + e.address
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
  let res = {
    "id": "1800405199161143298",
    "createTime": "2024-06-11 13:50:24",
    "updateTime": "2024-06-11 13:55:24",
    "code": "1800405197518417921",
    "payType": 1,
    "customerId": "1772431294001852418",
    "customerName": "曹定旺",
    "addrId": "1800405199085383681",
    "money": 1,
    "goodsAmount": 1,
    "payedMoney": 0,
    "onlinePayment": 0,
    "cashOnDelivery": 0,
    "shippingFee": 0,
    "status": 5,
    "isDeleted": 0,
    "payStatus": 0,
    "completeType": 0,
    "fromType": 1,
    "thirdGroupMgrId": "1796448641783828481",
    "thirdGroupMgrName": "Yolo",
    "thirdCourseId": "1796734487347597316",
    "thirdCourseName": "测试1分钟视频",
    "cancelTime": "2024-06-11 13:55:24",
    "createBy": "1772431294001852418",
    "customerAddressDTO": {
      "id": "1800405199085383681",
      "createTime": "2024-06-11 13:50:24",
      "updateTime": "2024-06-11 13:50:24",
      "name": "六六六",
      "mobile": "198****7352",
      "company": "",
      "provinceId": "440000",
      "province": "广东省",
      "cityId": "440100",
      "cityName": "广州市",
      "areaId": "440111",
      "area": "白云区",
      "townId": "440111",
      "town": "白云湖街道",
      "address": "青蛙仔细擦撒打发手动阀手动阀支持v日期华盛顿法国中部v有人通用",
      "customerId": "1772431294001852418",
      "isDefault": 0,
      "isSnapshot": 1,
      "createBy": "1772431294001852418"
    },
    "orderItemDTOList": [
      {
        "id": "1800405199433904130",
        "createTime": "2024-06-11 13:50:24",
        "updateTime": "2024-06-11 13:50:24",
        "orderId": "1800405199161143298",
        "productId": "1798902633865687042",
        "productImgPath": "https://sg-test-oss.jiuwei.cloud/store/image/20240607/d4e2477e5911ba961230e8cd140d1651.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20240611%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20240611T084530Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=c45225606462f7036992203977a9672886a6194c8a89187238e5480a74251186",
        "productName": "[复方锌布颗粒剂]感冒发烧10*6",
        "specId": "1798902633891377154",
        "specName": "10*6",
        "type": 1,
        "upper": 2,
        "isPres": 0,
        "price": 1,
        "count": 1,
        "payType": 0,
        "downPayment": 1000,
        "onlinePayment": 0,
        "cashOnDelivery": 0,
        "isCashOnDelivery": 0,
        "isDownPayment": 1,
        "version": "1799322149485162497"
      }
    ]
  }
  afterSale.value= {...afterSale.value,...res}
  // if (shareOrder.value){
  //   redirectToOrderDetail(shareOrder.value).then(res=>{
  //     id.value = res.orderCode
  //     GetOrderParticulars(res.orderCode,res.token)
  //   }).catch(e=>{
  //     if (e == "分享订单的对象和当前用户不一致"){
  //       uni.showToast({
  //         title: `当前用户暂无权限查看该订单！`,
  //         mask: true,
  //         icon: "none",
  //       });
  //       union.value = false
  //     }else {
  //       uni.showToast({
  //         title: `获取订单信息失败：${e}`,
  //         mask: true,
  //         icon: "none",
  //       });
  //     }
  //   })
  // }else{
  //   GetOrderParticulars(id.value)
  // }
}
onLoad(e => {
  wx.showLoading({
    title: '加载中',
  })
  setTimeout(function () {
    wx.hideLoading()
  }, 2000)
  getRectSizeInfo()
  placeOrder.value = e.placeOrder
  shareOrder.value = e.shareOrder
  id.value = e.orderCode
  OrderInit()
})
onShow(e=>{
  if (token.value && !Load.value){
    OrderInit()
  }
  Load.value = false
})
onHide( ()=>{
  // 页面卸载时清除定时器
  clearInterval(time.value)
})
onUnload( ()=>{
  // 页面卸载时清除定时器
  clearInterval(time.value)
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
        font-size: 20rpx;
        color: #333333;
        line-height: 23rpx;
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
        ::v-deep button{
          width: 94%;
          margin-left: 3%;
          height: 80rpx;
          font-size: 28rpx;
          background-color: #ECF5FF;
          color: #4DA4FF !important;
        }
      }
      .right-button{
        ::v-deep button{
          width: 94%;
          margin-left: 3%;
          height: 80rpx;
          font-size: 28rpx;
          color: #fff !important;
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