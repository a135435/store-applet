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
                v-if="showOnlyRefundOption"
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
        <van-cell title="退款金额" center :label="refundAmountReadonlyLabel" data-name="2">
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
              :readonly="isRefundAmountReadonly"
              placeholder="请填写退款金额"
          />
        </van-cell>
      </view>
      <view class="info return-coupon-row" v-if="showReturnCouponRow">
        <van-cell
          title="退回优惠券"
          center
          is-link
          @click="onClickReturnCoupon"
        >
          <view class="return-coupon-value">
            <view class="return-coupon-name">{{ firstReturnCouponName }}</view>
            <view v-if="returnCouponCount > 1" class="return-coupon-count">等{{ returnCouponCount }}张</view>
          </view>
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
  <van-action-sheet :show="showList.reason" title="退款原因" :zIndex="999" @close="showList.reason=false">
    <view class="medical_history_box">
      <view v-for="(item,index) in cause" :key="index" class="box">
        <text @click="onFinish(item,index)">{{item}}</text>
        <van-divider/>
      </view>
    </view>
  </van-action-sheet>
  <ReturnCouponDialog
    v-model:show="showReturnCouponPopup"
    :coupon-list="orderCouponList"
    :goods-list="orderGoodsList"
  />
  <ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
  <van-action-sheet
    :show="showList.imgSheet"
    :zIndex="999"
    @close="showList.imgSheet=false"
    cancel-text="取消"
    @cancel="showList.imgSheet=false"
    :root-portal="true"
    @select="delImg"
    :actions="[{name:'删除图片'}]"
  />
</template>

<script setup lang="ts">
import {detail} from "@/subPackages/Order/hooks";
	import {computed, ref, watch} from "vue";
import {onLoad} from "@dcloudio/uni-app";
import {uploadImg} from '@/services/api/upload';
import {GetOrder, getMyMobile, RefundAfterSale} from '@/services/api/Order'
import {redirectTo} from "@/routes/utils/navigateUtils";
import {RouteName} from "@/routes/enums/routeNameEnum";
import {useSubscribeMessage} from "@/hooks";
import {systemConfigEnum} from "@/enum/systemConfigEnum";
import ToastBanner from "@/components/ToastBanner/index.vue";
import ReturnCouponDialog from "@/subPackages/Order/components/ReturnCouponDialog.vue";
import { isNullOrUnDef, isNullStringOrNullOrUnDef } from "@/utils/isUtils";
import {useSystemStoreWithoutSetup} from "@/stores/modules/system";

// 订单状态枚举
const OrderStatusEnum = {
  PENDING_PAYMENT: 1, // 待支付
  PENDING_SHIPMENT: 2, // 待发货
  PENDING_RECEIPT: 3, // 待收货
  COMPLETED: 4, // 已完成
  CANCELLED: 5 // 已取消
};

// 订单状态文本映射
const OrderStatusTextMap = {
  1: '待支付',
  2: '待发货',
  3: '待收货',
  4: '已完成',
  5: '已取消'
};

// Toast 提示组件状态
const messageRef = ref({
  msg:'',
  show:false,
})
const systemStore = useSystemStoreWithoutSetup();
const {subscribeMessage} = useSubscribeMessage()
const {cause,CancelFrom,refundObj,refund_Status} = detail()

// 计算是否显示仅退款选项
const showOnlyRefundOption = computed(() => {
  // 虚拟商品订单（attribute == 2）：无实物退货流程，固定使用"仅退款"
  if (order.value?.attribute == 2) {
    return true;
  }

  // 订单发货是否支持仅退款配置项为否时
  // 待收货、已完成的申请退款界面，不展示仅退款选项
  const isDeliveryRefundOnlyEnabled = systemStore.isDeliveryRefundOnlyEnabled;
  const orderStatus = order.value.status;
  const isPendingReceiptOrCompleted = orderStatus == '3' || orderStatus == '4';
  
  // 如果配置项为否，且订单状态为待收货或已完成，则不显示仅退款选项
  if (!isDeliveryRefundOnlyEnabled && isPendingReceiptOrCompleted) {
    return false;
  }
  
  // 其他情况显示仅退款选项
  return true;
});

// 申请退款表单
const form = ref<any>(CancelFrom)
	// 是否已由用户手动选择过“售后类型”（用于避免默认逻辑覆盖用户选择）
	const isTypeTouched = ref(false)
// 页面内 actionSheet/弹层状态
const showList = ref<any>({
  reason:false,
  imgSheet:false
})
// 删除图片时记录当前下标
const imgIndex = ref<number>(0)
// 从上一页带入的订单简要信息（用于计算默认退款金额等）
const order = ref<any>(refundObj)
const isAllocationOrder = computed(() => Number(order.value?.allocationState) === 1)
const isRefundAmountReadonly = computed(() => order.value?.status == 2 || isAllocationOrder.value)
const refundAmountReadonlyLabel = computed(() => {
  if (isRefundAmountReadonly.value || isAllocationOrder.value) return '金额不可修改'
  return `如退货，最多可退 ￥${order.value.money / 100}`
})

	// 退货退款选项是否可展示（与模板 v-if 保持一致）
	const canShowReturnRefund = computed(() => {
	  return (order.value?.status == '3' || order.value?.status == '4') && order.value?.attribute != 2
	})

	// 根据退款选项显示状态设置默认 type 值
	// 注意：showOnlyRefundOption 依赖 systemStore 配置与 order 状态，可能在 onLoad 或配置加载后才就绪
	const updateOrderTypeByOptions = () => {
	  // order 尚未注入（onLoad 之前）时不做默认赋值，避免先错后改导致闪动/错误
	  if (isNullStringOrNullOrUnDef(order.value?.status)) return

	  const visibleTypes: string[] = []
	  if (showOnlyRefundOption.value) visibleTypes.push('1')
	  if (canShowReturnRefund.value) visibleTypes.push('2')

	  const currentType = isNullStringOrNullOrUnDef(form.value?.type) ? '' : String(form.value.type)
	  const isCurrentVisible = currentType ? visibleTypes.includes(currentType) : false

	  // 用户已手动选择，且当前选择仍可见：不覆盖
	  if (isTypeTouched.value && isCurrentVisible) return

	  // 默认优先选“仅退款(1)”，否则选“退货退款(2)”
	  const nextType = visibleTypes[0]
	  if (!nextType) {
	    form.value.type = undefined
	    return
	  }
	  if (form.value.type !== nextType) {
	    form.value.type = nextType
	    // 默认类型变化时，同步刷新系统计算的退款金额
	    setRefundAmountBySystem(refund_Status(form.value.type, order.value))
	  }
	}

	// 监听选项可见性变化：配置/订单状态变化后重算默认 type（不覆盖用户已选择且仍有效的值）
	watch([showOnlyRefundOption, canShowReturnRefund], () => {
	  updateOrderTypeByOptions()
	}, { immediate: true })


// 表单校验状态
const errors = ref({
  refundAmount:false,
  mobile:false,
})
const img = ref()

// 删除已上传图片
const delImg = () => {
  form.value.afterSaleImgVOList.splice(imgIndex.value, 1)
  img.value.data.lists.splice(imgIndex.value, 1)
  img.value.setData({lists:img.value.data.lists})
  if (img.value.data.lists.length<9){
    img.value.setData({showUpload:true})
  }
  showList.value.imgSheet = false
}

// 选择退款原因
const onFinish = (item,index) => {
  showList.value.reason = false
  form.value.causeName = item
  form.value.reason = index + 1
  if (form.value.reason == 12){
    form.value.reason = 0
  }
}

// 切换售后类型（van-radio-group change）
const radioChange = (key: string | number, e: { detail: any; }) => {
	  if (key === 'type') isTypeTouched.value = true
  form.value[key] = e.detail
  setRefundAmountBySystem(refund_Status(form.value.type,order.value))
}

// 点击 cell 触发切换售后类型（兼容 van-cell 点击）
const onRadioCellClick = (key: string | number, event:any) => {
  const {name:radioVal} = event?.currentTarget?.dataset;
  if(!isNullStringOrNullOrUnDef(radioVal)){
	    if (key === 'type') isTypeTouched.value = true
    form.value[key] = radioVal
    setRefundAmountBySystem(refund_Status(form.value.type,order.value))
  }
}

// 输入框赋值 + 校验
const inputChange = (key: string | number, e: { detail: any; })=>{
  // 校验各信息是否有无
  if (key == 'phone'){
    form.value[key] = e.detail?.value??e.detail
    const phoneReg = /^1[3456789]\d{9}$/
    errors.value.mobile = !phoneReg.test(form.value[key]);
  }else if (key == 'refundAmount'){
    if (isRefundAmountReadonly.value) return
    form.value[key] = e.detail?.value??e.detail.replace('￥','')
    let refundAmountReg = /^[0-9]+(.[0-9]{1,2})?$/
    errors.value.refundAmount = !refundAmountReg.test(form.value[key]);
  }else {
    form.value[key] = e.detail?.value??e.detail
  }
}

// 触发“删除图片” actionSheet
const imgDel = (event) => {
  imgIndex.value = event.detail.index
  showList.value.imgSheet = true
}

// 上传图片后处理：逐个上传并同步 van-uploader 内部列表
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

// 提交退款申请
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
  const systemRefundAmount = Number(refund_Status(form.value.type, order.value) || 0)
  const submitRefundAmount = isAllocationOrder.value ? systemRefundAmount : Number(form.value.refundAmount.replace('￥', ''))
  RefundAfterSale({
    data: {
      ...form.value,
      orderCode: order.value.code,
      type: Number(form.value.type),
      reason: Number(form.value.reason),
      // 是否部分退款：只要用户改过退款金额就传 1，否则传 0
      isPartRefund: isAllocationOrder.value ? 0 : (isRefundAmountChanged.value ? 1 : 0),
      refundAmount: Number((submitRefundAmount * 100).toFixed(2)),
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

// 页面入参携带订单简要数据，初始化默认值并拉取订单详情（用于优惠券/商品列表展示）
onLoad(e=>{
  order.value = {
    ...refundObj,
    ...JSON.parse(decodeURIComponent(e.data))
  };
  console.log(order,'order');
  
  getMyMobile().then(e=>{
    form.value.phone = e
  })
  setRefundAmountBySystem(refund_Status(form.value.type,order.value))
  fetchOrderCoupons()
})

type CouponRecord = Record<string, any>
type GoodsRecord = Record<string, any>

// 订单中使用过的优惠券列表（来自订单详情接口 couponManageDTOList）
const orderCouponList = ref<CouponRecord[]>([])
// 订单商品列表（来自订单详情接口 orderItemDTOList，用于券下方商品信息展示）
const orderGoodsList = ref<GoodsRecord[]>([])
// “退回优惠券”弹窗开关
const showReturnCouponPopup = ref<boolean>(false)
// 系统计算出的“原始退款金额”（用于判断用户是否手动修改过）
const originalRefundAmount = ref<number | null>(null)

// 统一将金额转为 number(保留 2 位)：用于对比“是否改过金额”
function normalizeMoney(input: any) {
  const s = String(input ?? '').replace('￥', '').trim()
  if (!s) return null
  const n = Number(s)
  if (Number.isNaN(n)) return null
  return Number(n.toFixed(2))
}

// 系统回填退款金额：同时刷新 originalRefundAmount，保证“未手动修改”的基准正确
function setRefundAmountBySystem(amount: any) {
  const normalized = normalizeMoney(amount)
  originalRefundAmount.value = normalized
  form.value.refundAmount = '￥' + String(amount ?? '0.00')
}

// 判断用户是否修改过退款金额（空/非法也算“已修改”）
const isRefundAmountChanged = computed(() => {
  if (originalRefundAmount.value === null) return false
  const current = normalizeMoney(form.value?.refundAmount)
  if (current === null) return true
  return current !== originalRefundAmount.value
})

// 是否展示“退回优惠券”：必须有券，且退款金额未被用户修改
const showReturnCouponRow = computed(() => {
  return orderCouponList.value.length > 0 && !isRefundAmountChanged.value
})

// “退回优惠券”右侧文案：第一张优惠券名称（单行）
const firstReturnCouponName = computed(() => {
  const list = orderCouponList.value
  if (!list.length) return ''
  return String(list[0]?.couponName || '优惠券')
})

// “退回优惠券”数量（用于展示“等N张”）
const returnCouponCount = computed(() => orderCouponList.value.length)

// 打开“退回优惠券”弹窗
function onClickReturnCoupon() {
  showReturnCouponPopup.value = true
}

// 拉取订单详情：用于获取 couponManageDTOList / orderItemDTOList
async function fetchOrderCoupons() {
  try {
    if (!order.value?.code) return
    const res: any = await GetOrder({ orderCode: order.value.code })
    if (!isNullOrUnDef(res?.allocationState)) {
      order.value.allocationState = res.allocationState
      if (Number(res.allocationState) === 1) {
        setRefundAmountBySystem(refund_Status(form.value.type, order.value))
        errors.value.refundAmount = false
      }
    }
    orderCouponList.value = Array.isArray(res?.couponManageDTOList) ? res.couponManageDTOList : []
    orderGoodsList.value = Array.isArray(res?.orderItemDTOList) ? res.orderItemDTOList : []
  } catch (e) {
    orderCouponList.value = []
    orderGoodsList.value = []
  }
}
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
    .return-coupon-row {
      ::v-deep .van-cell__value {
        margin: 0;
      }
      .return-coupon-value {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
      }
      .return-coupon-name {
        max-width: 100rpx;
        font-size: 26rpx;
        line-height: 34rpx;
        color: #333;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .return-coupon-count {
        margin-top: 6rpx;
        font-size: 22rpx;
        line-height: 30rpx;
        color: #999;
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
