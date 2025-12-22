<template>
  <view class="pres-wrapper">
    <view class="preMessage" >
      <view class="info" style="margin-top: 0">
        <view>
          <view class="title">
            <text>
              售后类型
            </text>
          </view>
          <van-radio-group :value="form.type" @change="radioChange('type',$event)">
            <van-cell-group :border="false">
              <van-cell 
                title="仅退款" 
                clickable  
                center 
                label="没收到货或与商家协商不用退货" 
                data-name="1" 
                @click="onRadioCellClick('type',$event)"
              >
                <van-radio slot="right-icon" name="1" />
              </van-cell>
              <van-cell 
                v-if="(order.status == '3' || order.status == '4') && order.attribute!=2" 
                title="退货退款" 
                center 
                label="已收到货，需要退货给商家才能退款" 
                data-name="2" 
                clickable 
                @click="onRadioCellClick('type',$event)"
              >
                <van-radio slot="right-icon" name="2" />
              </van-cell>
<!--              <van-cell title="仅取消订单" center label="没发货或与商家协商不用退货" data-name="3">-->
<!--                <van-radio slot="right-icon" name="3" />-->
<!--              </van-cell>-->
            </van-cell-group>
          </van-radio-group>
        </view>
      </view>
      <view class="info info-select">
        <van-cell title="退款金额" center :label="order.status == 2?'金额不可修改':`如退货，最多可退 ￥${order.money / 100}`" data-name="2">
          <van-field
              :border="false"
              precision="2"
              type="digit"
              class="moneyStr"
              custom-style="padding-right: 0 !important;"
              :value="form.refundAmount"
              @input="inputChange('refundAmount',$event)"
              @blur="form.refundAmount='￥'+(form.refundAmount.replace('￥','')?form.refundAmount.replace('￥',''):'0.00')"
              :error-message="!errors.refundAmount?'':'请输入正确的退款金额'"
              error-message-align="right"
              input-align="right"
              :readonly="order.status == 2"
              placeholder="请填写退款金额"
          />
        </van-cell>
      </view>
      <view class="info info-select">
        <van-cell-group :border="false">
          <van-field
              :border="false"
              :value="form.phone"
              @input="inputChange('phone',$event)"
              :error-message="!errors.mobile?'':'请输入正确的手机号码'"
              error-message-align="right"
              label="联系电话"
              input-align="right"
              placeholder="请填写"
          />
        </van-cell-group>
      </view>
      <view class="info info-lable">
        <view>
          <van-cell-group :border="false">
            <van-field :border="false" :value="form.causeName" input-align="right">
              <view slot="label" class="label">
                退款原因
              </view>
              <view slot="right-icon"><van-icon name="arrow" @click="showList.reason=true"/></view>
              <view slot="input" style="width: 100%">
                <input type="text" :value="form.causeName" disabled placeholder="请选择" @click="showList.reason=true">
              </view>
            </van-field>
<!--            custom-style="background-color: #F8F8F8;padding:20rpx"-->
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
        <view class="title" style="padding-bottom: 12rpx">
          <text>
            上传图片（{{ form.afterSaleImgVOList.length }}/9）
          </text>
        </view>
<!--        <van-uploader accept="media" :file-list="fileList" />-->
        <van-cell-group :border="false">
          <van-uploader accept="image" ref="img" :max-count="9" :file-list="form.afterSaleImgVOList" :multiple="true" @after-read="afterRead" @delete="imgDel"/>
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
  <van-action-sheet :show="showList.imgSheet" :zIndex="999"
                    @close="showList.imgSheet=false" cancel-text="取消"
                    @cancel="showList.imgSheet=false"
                    :root-portal="true"
                    @select="delImg"
                    :actions="[{name:'删除图片'}]"
  />
  <van-action-sheet :show="showList.reason" title="退款原因" :zIndex="999" @close="showList.reason=false">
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
import {uploadImg} from '@/services/api/upload';
import {getMyMobile, RefundAfterSale} from '@/services/api/Order'
import {redirectTo} from "@/routes/utils/navigateUtils";
import {RouteName} from "@/routes/enums/routeNameEnum";
import {useSubscribeMessage} from "@/hooks";
import {systemConfigEnum} from "@/enum/systemConfigEnum";
import ToastBanner from "@/components/ToastBanner/index.vue";
import { isNullOrUnDef, isNullStringOrNullOrUnDef } from "@/utils/isUtils";
const messageRef = ref({
  msg:'',
  show:false,
})
const {subscribeMessage} = useSubscribeMessage()
const {cause,CancelFrom,refundObj,refund_Status} = detail()
// 表单信息
const form = ref<any>(CancelFrom)
// 弹窗状态
const showList = ref<any>({
  reason:false,
  imgSheet:false
})
// 记录删除的图片下标
const imgIndex = ref<number>(0)
// 退款信息
const order = ref<any>(refundObj)
// 错误信息
const errors = ref({
  refundAmount:false,
  mobile:false,
})
const img = ref()
const delImg = () => {
  form.value.afterSaleImgVOList.splice(imgIndex.value, 1)
  img.value.data.lists.splice(imgIndex.value, 1)
  img.value.setData({lists:img.value.data.lists})
  if (img.value.data.lists.length<9){
    img.value.setData({showUpload:true})
  }
  showList.value.imgSheet = false
}
const onFinish = (item,index) => {
  showList.value.reason = false
  form.value.causeName = item
  form.value.reason = index + 1
  if (form.value.reason == 12){
    form.value.reason = 0
  }
}
const radioChange = (key: string | number, e: { detail: any; }) => {
  form.value[key] = e.detail
  form.value.refundAmount = '￥' + refund_Status(form.value.type,order.value)
}

const onRadioCellClick = (key: string | number, event:any) => {
  const {name:radioVal} = event?.currentTarget?.dataset;
  if(!isNullStringOrNullOrUnDef(radioVal)){
    form.value[key] = radioVal
    form.value.refundAmount = '￥' + refund_Status(form.value.type,order.value)
  }
}
// 输入框校验
const inputChange = (key: string | number, e: { detail: any; })=>{
  // 校验各信息是否有无
  if (key == 'phone'){
    form.value[key] = e.detail?.value??e.detail
    const phoneReg = /^1[3456789]\d{9}$/
    errors.value.mobile = !phoneReg.test(form.value[key]);
  }else if (key == 'refundAmount'){
    form.value[key] = e.detail?.value??e.detail.replace('￥','')
    let refundAmountReg = /^[0-9]+(.[0-9]{1,2})?$/
    errors.value.refundAmount = !refundAmountReg.test(form.value[key]);
  }else {
    form.value[key] = e.detail?.value??e.detail
  }
}
const imgDel = (event) => {
  imgIndex.value = event.detail.index
  showList.value.imgSheet = true
}
const afterRead = async (event) => {
  const { file } = event.detail;
  for (const e of file) {
    const src = await uploadImg({
      filePath: e.url
    }) as string
    form.value.afterSaleImgVOList.push({
      img:'',
      path:src
    })
    img.value.data.lists.push({
      url:e.url,
      isImage: true,
      isVideo: false,
      deletable: true
    })
    img.value.setData({lists:img.value.data.lists})
  }
  if (img.value.data.lists.length>=9){
    img.value.setData({showUpload:false})
  }
}
const save = () => {
  if (form.value.reason == null){
    uni.showToast({
      title: "请选择退款原因!",
      mask: true,
      icon: "none",
    });
    return;
  }else if (form.value.phone == '' || errors.value.mobile){
    uni.showToast({
      title: "请填写正确的手机号码!",
      mask: true,
      icon: "none",
    });
    return
  }else if (form.value.refundAmount.replace('￥','')== ''  || errors.value.refundAmount){
    uni.showToast({
      title: "请填写正确的退款金额!",
      mask: true,
      icon: "none",
    });
    return
  }else if ((Number(form.value.refundAmount.replace('￥','')) * 100).toFixed(0) > order.value.money){
    uni.showToast({
      title: "退款金额不能大于订单总金额!",
      mask: true,
      icon: "none",
    });
    return
  }
  uni.showToast({
    title: "退款中，请稍等!",
    mask: true,
    icon: "none",
  });
  RefundAfterSale({
    data: {
      ...form.value,
      orderCode: order.value.code,
      type: Number(form.value.type),
      reason: Number(form.value.reason),
      refundAmount: Number(((form.value.refundAmount.replace('￥', '')) * 100).toFixed(2)),
      refund:order.value.status == 3 || order.value.status == 4 ? 1 : 0
    }
  }).then(e=>{
    // 消息订阅注释
    let mesList = [
      {
        type:systemConfigEnum.refundSuccessful,
        boundId:e
      },{
        type:systemConfigEnum.refundFailure,
        boundId:e
      }
    ]
    if (Number(form.value.type) == 1){
      mesList.push({
        type:systemConfigEnum.afterSales,
        boundId:e
      })
    }else {
      mesList.push({
        type:systemConfigEnum.orderReturn,
        boundId:e
      })
    }
    subscribeMessage(mesList)
    redirectTo({
      url:RouteName.AfterSaleDetail,
      props:{
        orderCode:e,
      }
    })
  }).catch(err=>{
    messageRef.value.msg = `退款申请失败：${err}`
    messageRef.value.show = true
  })
}

onLoad(e=>{
  order.value = JSON.parse(decodeURIComponent(e.data));
  console.log(order,'order');
  
  getMyMobile().then(e=>{
    form.value.phone = e
  })
  form.value.refundAmount = '￥' + refund_Status(form.value.type,order.value)
})
</script>

<style scoped lang="scss">
.pres-wrapper{
  width: 100vw;
  height: 100vh;
  z-index: -999;
  background-color: #F8F8F8;
  .preMessage{
    // 背景色透明
    background: transparent;
    position: fixed;
    overflow: auto;
    height: calc(100% - 120rpx);
    width: calc(100% - 40rpx);;
    padding: 20rpx 20rpx 120rpx 20rpx;
    .info{
      padding: 24rpx ;
      border-radius: 24rpx;
      background-color: white;
      margin:24rpx 0;
      .label {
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
    .info-select{
      ::v-deep .van-cell{
        padding: 0 !important;
      }
    }
    .info-lable{
      ::v-deep .van-cell{
        padding: 0 !important;
        margin-bottom: 10px;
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
::v-deep .field-index--van-field__body--textarea{
  background-color: #F8F8F8;
  padding:20rpx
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
.moneyStr{
  ::v-deep input{
    color: #4DA4FF !important;
  }
}
::v-deep .uploader-index--van-uploader__preview{
  width: 144rpx !important;
  height: 144rpx !important;
}
::v-deep .uploader-index--van-uploader__file{
  width: 144rpx !important;
  height: 144rpx !important;
}
::v-deep .uploader-index--van-uploader__preview-image{
  border-radius: 16rpx;
  width: 144rpx !important;
  height: 144rpx !important;
}
</style>