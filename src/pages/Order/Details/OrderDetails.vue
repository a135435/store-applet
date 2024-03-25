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
              <text class="title-text2" style="margin-left: 10rpx">{{ OrderData.customerAddressDTO.mobile }}</text>
            </van-row>
            <van-row gutter="16">
              <view class="desc-text2">
                {{siteStr(OrderData.customerAddressDTO)}}
              </view>
            </van-row>
          </van-col>
        </van-row>
      </view>
      <view v-if="showLogistics" class="logistics-message">
        <van-row gutter="10">
          <van-col span="12">
            <view class="title-text1">物流信息</view>
          </van-col>
          <van-col span="12">
            <view class="desc-text1" style="float: right" @click="showModelClick(1)">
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
              <text class="title-text2" style="color:#FF4D00">{{ step_status[OrderData.shipTracesDTO?.state || 0] }}</text>
              <text class="desc-text1" style="margin-left: 10rpx">{{ OrderData.shipTracesDTO?.acceptTime || ''}}</text>
            </view>
          </van-col>
        </van-row>
        <van-row>
            <view class="desc-text2" style="margin-left: 32rpx;width: 90%">
              {{OrderData.shipTracesDTO?.acceptStation || ''}}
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
          <van-col span="5">
            <van-image width="112rpx" fit="contain" height="112rpx" :src="item.path" />
          </van-col>
          <van-col span="19" >
            <van-row>
              <van-col span="18">
                <text v-show="item.isPres" class="ethicals">处方药</text>
                <text class="title-text2 no-break">{{item.frontName}}</text>
              </van-col>
              <van-col span="6" style="float: right">
                <text class="title-text2">￥{{ item.price / 100 }}</text>
              </van-col>
            </van-row>
            <van-row>
              <van-col span="18">
                <text class="desc-text2 no-break">{{item.specName}}</text>
              </van-col>
              <van-col span="6" style="float: right">
                <text class="desc-text2">X{{item.count}}</text>
              </van-col>
            </van-row>
          </van-col>
        </van-row>
        <van-row>
          <van-col span="24">
            <view v-if="OrderData.status == 1" class="title-text1" style="float: right">待付款￥{{OrderData.money / 100}}</view>
            <view v-else-if="OrderData.status == 5" class="title-text1" style="float: right">合计￥{{OrderData.money / 100}}</view>
            <view v-else class="title-text1" style="float: right">实付款￥{{OrderData.money / 100}}</view>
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
        <van-row v-if="OrderData.status==1">
          <van-col span="5">
            <view class="title-text2">创建时间</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{OrderData.createTime}}</view>
          </van-col>
        </van-row>
        <van-row v-if="OrderData.cancelTime">
          <van-col span="5">
            <view class="title-text2">取消时间</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{OrderData.cancelTime}}</view>
          </van-col>
        </van-row>
        <van-row v-if="OrderData.payTime">
          <van-col span="5">
            <view class="title-text2">下单时间</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{OrderData.payTime}}</view>
          </van-col>
        </van-row>
        <van-row v-if="OrderData.shipTime">
          <van-col span="5">
            <view class="title-text2">发货时间</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{OrderData.shipTime}}</view>
          </van-col>
        </van-row>
        <van-row v-if="OrderData.completeTime">
          <van-col span="5">
            <view class="title-text2">签收时间</view>
          </van-col>
          <van-col span="19">
            <view class="title-text3">{{OrderData.completeTime}}</view>
          </van-col>
        </van-row>
      </view>
      <view v-if="OrderData.presId" class="prescription-message">
        <view v-show="!PresShow" @click="showModelClick(0)">
          展开处方单信息
          <van-image width="28rpx" fit="contain" height="28rpx" src="../../../static/images/下拉@2x.png" />
        </view>
        <view v-show="PresShow" style="width: 100%">
          <preMessage :datailData = datailData></preMessage>
<!--          <view class="info">-->
<!--            <view class="info-title">处方信息</view>-->
<!--            <view v-if="datailData.status==9" class="cancelled font-size">-->
<!--              处方申请已取消，请添加客服咨询-->
<!--            </view>-->
<!--            <view v-if="datailData.status==0" class="pending font-size">-->
<!--              医生确认信息后将为你开处方单，请稍等...-->
<!--            </view>-->
<!--            <view v-if="datailData.status==1" >-->
<!--              <van-cell-group :border="false">-->
<!--                <van-field-->
<!--                    :border="false"-->
<!--                    rows="1"-->
<!--                    autosize-->
<!--                    label="医院名称"-->
<!--                    type="textarea"-->
<!--                    :value="datailData.platform || '-'"-->
<!--                    placeholder="医院名称"-->
<!--                    readonly-->
<!--                />-->
<!--                <van-field-->
<!--                    :border="false"-->
<!--                    :value="datailData.doctorName || '-'"-->
<!--                    label="医生姓名"-->
<!--                    placeholder="医生姓名"-->
<!--                    readonly-->
<!--                />-->
<!--                <van-field-->
<!--                    :border="false"-->
<!--                    :value="datailData.diagTime || '-'"-->
<!--                    label="开方时间"-->
<!--                    placeholder="开方时间"-->
<!--                    readonly-->
<!--                />-->
<!--                <van-field-->
<!--                    :border="false"-->
<!--                    :value="datailData.diagDesc || '-'"-->
<!--                    label="诊断说明"-->
<!--                    placeholder="诊断说明"-->
<!--                    readonly-->
<!--                />-->
<!--                <van-field-->
<!--                    :border="false"-->
<!--                    :value="datailData.comment || '-'"-->
<!--                    label="补充说明"-->
<!--                    placeholder="补充说明"-->
<!--                    readonly-->
<!--                />-->
<!--                <van-field-->
<!--                    v-if="datailData.presFile"-->
<!--                    :border="false"-->
<!--                    label="处方文件"-->
<!--                    readonly-->
<!--                >-->
<!--                </van-field>-->
<!--              </van-cell-group>-->
<!--              <van-image v-if="datailData.presFile"  width="170rpx" height="220rpx" :src='datailData.presFile'></van-image>-->
<!--            </view>-->
<!--          </view>-->
<!--          &lt;!&ndash; 用药人信息 &ndash;&gt;-->
<!--          <view class="info">-->
<!--            <view class="info-title">用药人信息</view>-->
<!--            <van-cell-group :border="false">-->
<!--              <van-field-->
<!--                  :border="false"-->
<!--                  :value="datailData.name || '-'"-->
<!--                  label="真实姓名"-->
<!--                  readonly-->
<!--              />-->
<!--              <van-field-->
<!--                  :border="false"-->
<!--                  :value="setRelation(datailData.relation)"-->
<!--                  label="与您关系"-->
<!--                  readonly-->
<!--              />-->
<!--              <van-field-->
<!--                  :border="false"-->
<!--                  :value="datailData.maskIdNo || '-'"-->
<!--                  label="身份证号码"-->
<!--                  readonly-->
<!--              />-->
<!--              <van-field-->
<!--                  :border="false"-->
<!--                  :value="datailData.gender || '-'"-->
<!--                  label="性别"-->
<!--                  readonly-->
<!--              />-->
<!--              <van-field-->
<!--                  :border="false"-->
<!--                  :value="datailData.maskMobile || '-'"-->
<!--                  label="手机号码"-->
<!--                  readonly-->
<!--              />-->
<!--              <van-field-->
<!--                  :border="false"-->
<!--                  :value="splitFun(setMedicalHi(datailData.isMedicalHi) + setAllergyHi(datailData.allergyHi) + setHomeMedicalHi(datailData.isHomeMedicalHi) + setIsLiver(datailData.isLiver) + setIsKidney(datailData.isKidney)) ||'-'"-->
<!--                  label="疾病史"-->
<!--                  readonly-->
<!--              />-->
<!--              <van-field-->
<!--                  :border="false"-->
<!--                  :value="setCurrent(datailData.currentPeriod) ||'-'"-->
<!--                  label="当前阶段"-->
<!--                  readonly-->
<!--              />-->

<!--            </van-cell-group>-->
<!--          </view>-->
        </view>
      </view>
    </view>
    <view class="details-operation">
      <view v-if="OrderData.status === 3" class="details-button">
        <van-button color="linear-gradient(90deg,#FF8B03 0%,#FF4E01 100%)" round type="default" @click="buttonClick('请确认是否收到该货物')">确认收货</van-button>
      </view>
      <view v-else-if="OrderData.status === 1" class="details-button1">
        <view class="left-button">
          <van-button round type="default" @click="buttonClick('请确认是否取消该交易')">取消订单</van-button>
        </view>
        <view class="right-button">
          <van-button color="linear-gradient(90deg,#FF8B03 0%,#FF4E01 100%)" round type="default" @click="PostPayOrder">去支付</van-button>
        </view>
      </view>
  <!--    <view v-else-if="OrderData.status === ''" class="details-button">-->
  <!--      <van-button color="linear-gradient(90deg,#FF8B03 0%,#FF4E01 100%)" round type="default">确认收货</van-button>-->
  <!--    </view>-->
    </view>
    <logistics v-model:show="showModal" :steps="step"/>
    <van-dialog id="van-dialog" />
    <TipModal v-model:show="showTip" :desc="desc" type="1" @onOk="OkClick(OrderData.status)"/>
  </view>
</template>
<script setup lang="ts">
import logistics from "@/pages/Order/components/Logistics.vue";
import preMessage from "@/pages/Order/components/preMessage.vue"
import {order,UserPayment} from '../hooks'
import {CancelOrder, ConfirmSign, GetOrder, PayOrder, TracesList} from '@/services/api/Order'
import {reactive, ref} from "vue"
import {onLoad, onShow, onUnload} from "@dcloudio/uni-app";
import {type GetDetailSumResponse, GetPresctiptDetail} from '@/services/api/prescription';
import TipModal from "@/pages/Order/components/Tip.vue";
const { paymentFn } = UserPayment()
const id = ref('')
const {order_static} = order()
const OrderData = ref({})
const list = {
  id:'',
  platform:'',
  doctorName:'', //医生姓名
  diagTime:'', //开处方时间
  diagDesc:'', //诊断说明
  comment:'', //补充说明
  presFile:'', //处方文件
  name:'', //真实姓名
  gender:'', //性别
  relation:'', //与您关系：1=本人、2=子女、3=父母、4=配偶、5=其他
  maskIdNo:'', //身份证号
  maskMobile:'', //手机号
  isMedicalHi:0, //是否有病史：0=无，1=有
  allergyHi:0, //是否过敏史：0=无，1=有
  isHomeMedicalHi:0, //是否家族病史：0=无，1=有
  isLiver:0, //肝功能：0=无，1=有
  isKidney:0, //肾功能：0=无，1=有
  currentPeriod:1, //当前阶段：1=无、2=备孕、3=妊娠、4=哺乳
  status:0, //处方状态：0=未开方、1=已开方、2=已下单、9=已取消
  doctorId:'', //医生id
  presProductList:[{
    productId: '',
    productName: '',
    productPath: '',
    specName: '',
    count: 0,
    rpCount: 0,
    options:[{
      option:''
    }]
  }] //处方相关病症
}
const datailData = ref<GetDetailSumResponse>({...list})
const showModal = ref<boolean>(false)
const PresShow = ref(false)
const showLogistics = ref(false)
const step_status = [
  '暂无轨迹信息',
  '已揽收',
  '在途中',
  '签收',
  '问题件',
  '转寄',
  '清关'
]
// 定时器
const time = ref()
//提示弹窗
const showTip = ref(false)
//弹窗内容
const desc = ref('')
//物流信息
const step = ref({})
// 获取订单详情
const GetOrderParticulars = (id)=>{
  uni.showLoading({
    title: "加载中...",
    mask: true,
  });
  GetOrder({orderCode: id}).then(res=>{
    OrderData.value=res
    if(OrderData.value.status === 3){
      showLogistics.value = true
      let data = {
        orderCode:id,
        trackingNo:OrderData.value.trackingNo,
        shipCompanyCode:OrderData.value.shipCompanyCode,
      }
      GetTracesList(data)
      time.value = setInterval(async ()=>{
        GetTracesList(data)
      },3000)
    }
    if (OrderData.value.presId){
      getDetail()
    }
  }).catch(err=>{
    uni.showToast({
      title: `获取详情失败：${err}`,
      icon: "error",
      mask: true
    });
    setTimeout(function () {
      uni.navigateBack()
    },3000)
  }).finally(()=>{
    uni.hideLoading();
  })
  async function getDetail(){
    try {
      datailData.value = await GetPresctiptDetail(OrderData.value.presId)
    }
    catch(e){
      uni.showToast({
        title: `获取处方详情失败：${e}`,
        icon: "error",
        mask: true
      });
    }
  }
}
const GetTracesList = (data) => {
  TracesList({
    data
  }).then(res=>{
    step.value.list = res
    step.value.trackingNo = OrderData.value.trackingNo
    step.value.shipCompanyName = OrderData.value.shipCompanyName
    OrderData.value.shipTracesDTO = res[0]
  }).catch(err=>{
    uni.showToast({
      title: `物流查询失败：${err}`,
      icon: "none",
      mask: true
    });
    clearInterval(time.value)
  })
}
// 按钮组事件
const buttonClick = (s) => {
  desc.value = s
  showTip.value = true
}
// 弹窗点击事件
const OkClick = (e) => {
  console.log(e)
  switch (e) {
    case 1:
      PostCancelOrder()
      break
    case 3:
      PostConfirmSign()
      break
  }
}
// 取消订单
const PostCancelOrder = ()=>{
  uni.showLoading({
    title: "正在取消订单...",
    mask: true,
  });
  CancelOrder({data:OrderData.value.code},OrderData.value.requestNo).then(res=>{
    uni.redirectTo({
      url:`../Details/OrderDetails?orderCode=${id.value}`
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
// 支付订单
const PostPayOrder = ()=>{
  PayOrder({data:OrderData.value.code},OrderData.value.requestNo).then(res=>{
    paymentFn(res.response,res.orderCode)
  })
}
// 确认收货
const PostConfirmSign = ()=>{
  uni.showLoading({
    title: "正在确认收货...",
    mask: true,
  });
  ConfirmSign(OrderData.value.code,OrderData.value.requestNo).then(res=>{
    uni.redirectTo({
      url:`../Details/OrderDetails?orderCode=${id.value}`
    })
  }).catch (e=>{
    uni.showToast({
      title: `收货出差：${e}`,
      mask: true,
      icon: "none",
    });
  }).finally(()=>{
    uni.hideLoading();
  })
}

// 物流详情弹窗
const showModelClick = (num) =>{
  if (num){
    showModal.value = true
    if (step.value?.list.length<1){
      uni.showToast({
        title: `暂无物流信息`,
        mask: true,
        icon: "none",
      });
    }
  }else {
    PresShow.value = true
  }
}
// 收货地址拼接
const siteStr = (e) =>{
  return e.province + ' ' + e.cityName + ' ' + e.area + ' ' + e.town + ' ' + e.address
}
// 返回订单列表
const jumpBack = () => {
  uni.navigateBack()
}
onLoad((e) => {
  id.value = e.orderCode
  GetOrderParticulars(e.orderCode)
})
onShow(()=>{
  wx.showLoading({
    title: '加载中',
  })
  setTimeout(function () {
    wx.hideLoading()
  }, 2000)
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
  .info{
    background-color: white;
    margin-top:18rpx ;
    ::v-deep .van-cell__value{
      color: black;
    }
    ::v-deep .van-cell__title{
      color: black !important;
    }
    ::v-deep .van-cell{
      padding-left: 0 !important;
      font-size: 28rpx !important;
    }
    .info-title{
      font-size: 32rpx;
      font-weight: bold;
    }
    .cancelled{
      background-color: #FFEDEC;
      color: #EB5350;
    }
    .pending{
      background-color: #FFEEE4;
      color: #FF4D00;
    }
    .font-size{
      padding: 20rpx;
      margin-top: 20rpx;
      border-radius: 10rpx;
      font-weight: 600;
      font-size: 30rpx;
    }
  }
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