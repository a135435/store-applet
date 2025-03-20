<template>
  <view class="pres-wrapper">
    <view style="width: 100%" class="preMessage" >
      <view class="info">
        <view>
          <van-cell-group :border="false">
            <van-field :border="false" :value="form.shipCompanyName" input-align="right">
              <view slot="label" class="label">
                物流公司
              </view>
              <view slot="right-icon"><van-icon name="arrow" @click="show=true"/></view>
              <view slot="input" style="width: 100%">
                <input type="text" :value="form.shipCompanyName" disabled placeholder="请选择" @click="show=true">
              </view>
            </van-field>
            <van-divider/>
            <van-field
                :border="false"
                :value="form.trackingNo"
                @input="inputChange('trackingNo',$event)"
                error-message-align="right"
                label="物流单号"
                :maxlength="30"
                input-align="right"
                placeholder="请填写物流单号"
            />
          </van-cell-group>
        </view>
      </view>
    </view>
    <view class="buttonGroup">
      <view class="btnRight">
        <van-button @click="save()"
                    round type="primary">提交</van-button>
      </view>
    </view>
  </view>
  <van-action-sheet :show="show" title="物流公司" :zIndex="999" @close="show=false">
    <view class="medical_history_box">
      <view v-for="(item,index) in Company.map(e=>{
        return e.name
      })" :key="index" class="box">
        <text @click="onFinish(index)">{{item}}</text>
        <van-divider/>
      </view>
    </view>
  </van-action-sheet>
  <ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
</template>

<script setup lang="ts">
// import {detail} from "@/pages/Order/hooks";
import {ref} from "vue";
import {onLoad} from "@dcloudio/uni-app";
import {storeToRefs} from "pinia";
import {userInfoStore} from "@/stores/modules/user";
import {doAction, GetCompany, getMyMobile} from "@/services/api/Order";
import {redirectTo} from "@/routes/utils/navigateUtils";
import {RouteName} from "@/routes/enums/routeNameEnum";
import ToastBanner from "@/components/ToastBanner/index.vue";
const { info } = storeToRefs(userInfoStore())
const Company = ref([])
const messageRef = ref({
  msg:'',
  show:false,
})
// 表单信息
const form = ref<any>({
  recordNo:null,
  action:23,
  shipCompanyCode:'',
  shipCompanyName:'',
  trackingNo:''
})
// 原因列表状态
const show = ref<boolean>(false)
const onFinish = (index) => {
  show.value = false
  form.value.shipCompanyName = Company.value[index].name
  form.value.shipCompanyCode = Company.value[index].code
}
const errors = ref<boolean>(false)
// 输入框校验
const inputChange = (key: string | number, e: { detail: any; })=>{
  form.value[key] = e.detail?.value??e.detail
  // 校验各信息是否有无
}
const save = () => {
  console.log(form.value)
  if (!form.value.shipCompanyCode){
    uni.showToast({
      title: "请选择物流公司!",
      mask: true,
      icon: "none",
    });
    return;
  }else if (!form.value.trackingNo){
    uni.showToast({
      title: "请填写物流单号!",
      mask: true,
      icon: "none",
    });
    return
  }
  doAction({data:form.value}).then(e=>{
    redirectTo({
      url:RouteName.AfterSaleDetail,
      props:{
        orderCode:form.value.recordNo,
      }
    })
  }).catch(err=>{
    messageRef.value.msg = `物流信息提交失败：${err}`
    messageRef.value.show = true
  })
}
onLoad(e=>{
  form.value.recordNo = JSON.parse(decodeURIComponent(e.data)).recordNo
  GetCompany({
    pageVO:{
      current: 1,
      size: 100
    }
  }).then(e=>{
    Company.value = e.records
  }).catch(err=>{
    messageRef.value.msg = `获取物流公司失败：${err}`
    messageRef.value.show = true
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