<template>
  <view class="pres-wrapper">
    <view style="width: 100%" class="preMessage" >
      <view class="info">
        <view>
          <van-cell-group :border="false">
            <van-field :border="false" :value="form.causeName" input-align="right">
              <view slot="label" class="label">
                取消原因
              </view>
              <view slot="right-icon"><van-icon name="arrow" @click="show=true"/></view>
              <view slot="input" style="width: 100%">
                <input type="text" :value="form.causeName" disabled placeholder="请选择" @click="show=true">
              </view>
            </van-field>
            <van-field
                :border="false"
                type="textarea"
                :value="form.reasonDescription"
                @input="inputChange('reasonDescription',$event)"
                :maxlength="200"
                :autosize="{minHeight: 50}"
                :show-word-limit="true"
                placeholder="请描述具体原因"
            />
          </van-cell-group>
<!--          <van-image v-if="form.datailData.presFile" @click="showImage(datailData.presFile)" width="170rpx" height="220rpx" :src='props.datailData.presFile'></van-image>-->
        </view>
      </view>
      <view class="info">
        <van-cell-group :border="false">
          <van-field
              :border="false"
              :value="form.phone"
              @input="inputChange('phone',$event)"
              :error-message="errors?'请输入正确的手机号码':''"
              error-message-align="right"
              label="联系电话"
              input-align="right"
              placeholder="请填写"
          />
        </van-cell-group>
      </view>
    </view>
    <view class="buttonGroup">
      <view class="btnRight">
        <van-button @click="save()"
                    round type="primary">提交</van-button>
      </view>
    </view>
  </view>
  <van-action-sheet :show="show" title="取消原因" :zIndex="999" @close="show=false">
    <view class="medical_history_box">
      <view v-for="(item,index) in cause" :key="index" class="box">
        <text @click="onFinish(item,index)">{{item}}</text>
        <van-divider/>
      </view>
    </view>
  </van-action-sheet>
  <ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
</template>

<script setup lang="ts">
import {detail} from "@/subPackages/Order/hooks";
import {ref} from "vue";
import {onLoad} from "@dcloudio/uni-app";
import {storeToRefs} from "pinia";
import {userInfoStore} from "@/stores/modules/user";
import {CancelAfterSale, getMyMobile} from "@/services/api/Order";
import {navigateTo, redirectTo} from "@/routes/utils/navigateUtils";
import {RouteName} from "@/routes/enums/routeNameEnum";
import {useSubscribeMessage} from "@/hooks";
import {systemConfigEnum} from "@/enum/systemConfigEnum";
import ToastBanner from "@/components/ToastBanner/index.vue";
const {subscribeMessage} = useSubscribeMessage()
const { info } = storeToRefs(userInfoStore())
const {cause,CancelFrom} = detail()
const messageRef = ref({
  msg:'',
  show:false,
})
// 表单信息
const form = ref<any>(CancelFrom)
// 原因列表状态
const show = ref<boolean>(false)
// 订单编号
const code = ref<string>('')
const onFinish = (item,index) => {
  show.value = false
  form.value.causeName = item
  form.value.reason = index + 1
}
const errors = ref<boolean>(false)
// 输入框校验
const inputChange = (key: string | number, e: { detail: any; })=>{
  form.value[key] = e.detail?.value??e.detail
  // 校验各信息是否有无
  if (key == 'phone'){
    const phoneReg = /^1[3456789]\d{9}$/
    errors.value = !phoneReg.test(form.value[key]);
  }
}
const save = () => {
  if (form.value.reason == null){
    uni.showToast({
      title: "请选择取消原因!",
      mask: true,
      icon: "none",
    });
    return;
  }else if (!form.value.phone || errors.value){
    uni.showToast({
      title: "请填写正确的手机号码!",
      mask: true,
      icon: "none",
    });
    return
  }
  CancelAfterSale({
    // 3=仅取消订单
    data: {
      ...form.value,
      orderCode: code.value,
      type: 3,
      reason: Number(form.value.reason),
      refundAmount: Number(form.value.refundAmount) * 100
    }
  }).then(e=>{
    // 消息订阅注释
    subscribeMessage([{type:systemConfigEnum.afterSales,boundId:e}])
    redirectTo({
      url:RouteName.AfterSaleDetail,
      props:{
        orderCode:e,
        // placeOrder:props.placeOrder
      }
    })
  }).catch(err=>{
    messageRef.value.msg = `退款申请失败：${err}`
    messageRef.value.show = true
  })
}
onLoad(e=>{
  code.value = JSON.parse(decodeURIComponent(e.data)).code
  getMyMobile().then(e=>{
    form.value.phone = e
  })
})
</script>

<style scoped lang="scss">
.pres-wrapper{
  padding: 20rpx 20rpx 0 20rpx;
  box-sizing: border-box;
  height: 100vh;
  background-color: #F8F8F8;
  .preMessage{
    // 背景色透明
    background: transparent;
    overflow: auto;
    .info{
      padding: 20rpx ;
      border-radius: 20rpx;
      background-color: white;
      margin:20rpx 0;
      .label {
        line-height: 80rpx;
        .requiredIcon {
          color: #FF4D00;
        }
      }
      ::v-deep .van-cell__value{
        color: black;
        margin: auto;
      }
      ::v-deep .van-cell__title{
        color: black !important;
      }
      ::v-deep .van-cell{
        padding-left: 0 !important;
        font-size: 28rpx !important;
      }
      .info-title{
        font-weight: bold;
        font-size: 32rpx;
        color: #333333;
        line-height: 40rpx;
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
  .buttonGroup{
    position: fixed;
    bottom: 0;
    left: 0;
    width: 100vw;
    display: flex;
    background: #fff;
    padding: 10rpx 20rpx 20rpx 20rpx;
    box-sizing: border-box;
    z-index: 2;
    font-size: 28rpx;
    .btnRight{
      width: 80%;
      margin-left: 10%;
      ::v-deep button {
        width: 100%;
        color: #fff !important;
      }
    }
  }
}
.medical_history_box{
  width: 90%;
  padding: 0 5%;
  height: 50vh;
  overflow: auto;
  .box{
    width: 100%;
    height: 48rpx;
    margin: 48rpx 0;
    text-align: center;
    color: #333333 ;
  }
}
::v-deep .field-index--van-field__body--textarea{
  background-color: #F8F8F8;
  padding:20rpx
}
</style>