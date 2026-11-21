<template>
  <view class="details-box" :style="{backgroundImage:order_completeType[OrderData.completeType].background_image || order_static[OrderData.status].background_image}">
    <van-nav-bar :customStyle="customStyle"
    >
      <view slot="title">
        <text style="font-size:32rpx;font-weight: 400;color: #000000">订单详情</text>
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
              <van-image class="center" width="76rpx" height="76rpx" :src="order_completeType[OrderData.completeType].images || order_static[OrderData.status].images || ''" />
            </van-col>
            <van-col span="18">
              <van-row gutter="16">
                <text class="status-title" 
                  v-if="OrderData.presStatus == PrescriptionStatus.Pending && OrderData.attribute == OrderGoodsAttribute.Prescription && OrderData.status == OrderStatusEnum.Unpaid"
                  @click="toViewPrescription(OrderData.presLink || '',{orderCode:OrderData.code,placeOrder:placeOrder == '1' ? 1 : 0,presId:OrderData.presId})" 
                  >请补充处方信息 <van-icon name="arrow" />
                </text>
                <text class="status-title" v-else>{{ order_completeType[OrderData.completeType].name || order_static[OrderData.status].name }}</text>
              </van-row>
              <van-row gutter="16">
                <view  v-if="OrderData.status == OrderStatusEnum.Unpaid">
                  <view v-if="OrderData.cancellationTime" class="time-item">
                    <van-count-down use-slot :time="OrderData.cancellationTime" @change="timeDataChange" @finish="timeFinish()">
                      <text v-if="OrderData.timeData.days">{{ OrderData.timeData.days }}天</text>
                      <text v-if="OrderData.timeData.hours">{{ OrderData.timeData.hours>10?OrderData.timeData.hours:'0'+OrderData.timeData.hours }}:</text>
                      <text>{{ OrderData.timeData.minutes>10?OrderData.timeData.minutes:'0'+OrderData.timeData.minutes}}:</text>
                      <text>{{ OrderData.timeData.seconds>10?OrderData.timeData.seconds:'0'+OrderData.timeData.seconds }}后订单自动取消</text>
                    </van-count-down>
                  </view>
                </view>
                <text v-else class="status-desc">
                  {{order_completeType[OrderData.completeType].desc || order_static[OrderData.status].desc }}
                </text>
              </van-row>
            </van-col>
          </van-row>
        </view>
        <view style="margin: 0rpx 24rpx;" v-if="isShowPrescriptionSteps(OrderData) && OrderData.presVersionType != 1">
          <prescriptionOrderSteps :status="OrderData.presStatus" />
        </view>
        <view v-if="OrderData.attribute!=2" class="details-site">
          <van-row gutter="20">
            <van-col span="3">
              <view>
                <van-image width="64rpx" fit="contain" height="64rpx" src="../../../static/images/order/Slice.png"/>
              </view>
            </van-col>
            <van-col span="20">
              <van-row gutter="16">
                <text class="site-people">{{ OrderData.customerAddressDTO.name }}</text>
                <text class="site-people" style="margin-left: 10rpx">{{ OrderData.customerAddressDTO.mobile }}</text>
              </van-row>
              <van-row gutter="16">
                <view class="site-desc">
                  {{siteStr(OrderData.customerAddressDTO)}}
                </view>
              </van-row>
            </van-col>
          </van-row>
        </view>
        <view v-if="showLogistics && OrderData.shipTracesDTO" class="logistics-message">
          <van-row gutter="10">
            <van-col span="12">
              <view class="logistics-title">物流信息</view>
            </van-col>
            <van-col span="12">
              <view class="logistics-right" style="float: right" @click="showModelClick(1)">
                详细信息
                <!--              <van-image width="28rpx" fit="contain" height="28rpx" src="../../../static/images/order/pull_down.png" />-->
                <van-icon name="arrow" />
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
              <view style="height: 40rpx;">
                <text class="logistics-status" style="color:#FF4D00">{{ step_status[OrderData.shipTracesDTO?.state || 0] }}</text>
                <text class="logistics-time" style="margin-left: 10rpx">{{ OrderData.shipTracesDTO?.acceptTime || ''}}</text>
              </view>
            </van-col>
          </van-row>
          <van-row>
            <view class="logistics-desc" style="margin-left: 32rpx;">
              {{OrderData.shipTracesDTO?.acceptStation || ''}}
              <!--              <text style="color: #FF4D00">1582314123413</text>-->
            </view>
          </van-row>
        </view>
        <view v-else-if="showLogistics" class="commodity-message">
          <van-row gutter="10" >
            <!-- <view class="commodity-title">发货信息</view> -->
             <van-col span="12">
              <view class="commodity-title">发货信息</view> 
            </van-col>
            <van-col span="12">
              <view class="logistics-right" style="float: right;color: #4BB0FF;font-size:26rpx;" @click="showModelClick(1)" v-if="getLogisticsChannels == 1" >
                查看物流轨迹
                <!--              <van-image width="28rpx" fit="contain" height="28rpx" src="../../../static/images/order/pull_down.png" />-->
                <van-icon name="arrow" />
              </view>
            </van-col>
          </van-row>
          <van-row style="margin-top: 10rpx">
            <van-col span="6">
              <view class="commodity-name">快递公司</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{ step.shipCompanyName }}</view>
            </van-col>
          </van-row>
          <van-row style="margin: 10rpx 0;">
            <van-col span="6">
              <view class="commodity-name">快递单号</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{ step.trackingNo }}<van-image style="margin: 0; padding: 0;height: auto;" fit="fill" width="28rpx" height="28rpx" src="../../../static/images/order/copy.png" @click="copy(step.trackingNo)"/>
              </view>
            </van-col>
          </van-row>
        </view>
        <OrderGoodsList :order="OrderData" :isIntegral="isIntegral" />
        <view class="commodity-message">
          <van-row>
            <view class="commodity-title">支付信息</view>
          </van-row>
          <van-row style="margin-top: 10rpx">
            <van-col span="7">
              <view class="commodity-name">商品总额</view>
            </van-col>
            <van-col span="17">
              <view v-if="isIntegral!=='1'" class="commodity-desc pay">￥{{((OrderData.goodsAmount || 0) / 100).toFixed(2)}}</view>
              <view v-else class="commodity-desc pay">{{(OrderData.totalPoints || 0) + (OrderData.onlinePayment?'积分+￥' + (OrderData.onlinePayment / 100).toFixed(2):'积分')}}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.attribute!=2">
            <van-col span="7">
              <view class="commodity-name">邮费</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">￥{{((OrderData.shippingFee || 0) / 100).toFixed(2)}}</view>
            </van-col>
          </van-row>
          <!-- 订单满减（同步参考提交 3675c11a；orderFullReductionRecord 非空即参与满减，apifox AppletOrderEntityDTO/OrderFullReductionRecordDTO，档位文案由 minAmount/theoreticalPrice 前端拼接） -->
          <van-row v-if="fullReductionRecord">
            <van-col span="7">
              <view class="commodity-name">订单满减<text class="fr-tier-tag">{{ fullReductionTierText }}</text></view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay fr-price">-￥{{((fullReductionRecord.fullReductionPrice || 0) / 100).toFixed(2)}}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.totalCouponPrice">
            <van-col span="7">
              <view class="commodity-name">优惠金额</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">￥{{((OrderData.totalCouponPrice || 0) / 100).toFixed(2)}}</view>
            </van-col>
          </van-row>
          <van-row>
            <van-col span="7">
              <view class="commodity-name">订单总金额</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">￥{{((OrderData.money || 0) / 100).toFixed(2)}}</view>
            </van-col>
          </van-row>
          <van-row>
            <van-col span="7">
              <view class="commodity-name">支付方式</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">{{Order_payType[OrderData.payType]}}</view>
            </van-col>
          </van-row>
          <van-row v-if="isIntegral=='1'">
            <van-col span="7">
              <view class="commodity-name">支付积分</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">{{OrderData.totalPoints}}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.onlinePayment">
            <van-col span="7">
              <view class="commodity-name">{{isIntegral=='1'?'支付现金':'在线支付金额'}}</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">￥{{((OrderData.onlinePayment || 0) / 100).toFixed(2)}}</view>
            </van-col>
          </van-row>
          <van-row v-if="(OrderData.payType == OrderPayTypeEnum.LogisticsCollection || OrderData.payType == OrderPayTypeEnum.PayTheDeposit) && isIntegral!='1'">
            <van-col span="7">
              <view class="commodity-name">物流代收金额</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">￥{{((OrderData.cashOnDelivery || 0) / 100).toFixed(2)}}</view>
            </van-col>
          </van-row>
          <van-row>
            <van-col span="7">
              <view class="commodity-name">支付状态</view>
            </van-col>
            <van-col span="17">
              <view class="commodity-desc pay">{{Order_payStatus[OrderData.payStatus]}}</view>
            </van-col>
          </van-row>
        </view>
        <view class="commodity-message">
          <van-row>
            <view class="commodity-title">订单信息</view>
          </van-row>
          <van-row style="margin-top: 10rpx">
            <van-col span="6">
              <view class="commodity-name">订单编号</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{ OrderData.code }}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.attribute == 2 && OrderData.customerAddressDTO?.name">
            <van-col span="6">
              <view class="commodity-name">联系人</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{ OrderData.customerAddressDTO.name}}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.attribute == 2 && OrderData.customerAddressDTO?.mobile">
            <van-col span="6">
              <view class="commodity-name">手机号码</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{ OrderData.customerAddressDTO.mobile }}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.attribute == 2 && OrderData.customerAddressDTO?.csWxNickname">
            <van-col span="6">
              <view class="commodity-name">微信昵称</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{ OrderData.customerAddressDTO.csWxNickname }}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.createTime">
            <van-col span="6">
              <view class="commodity-name">创建时间</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{OrderData.createTime}}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.cancelTime">
            <van-col span="6">
              <view class="commodity-name">取消时间</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{OrderData.cancelTime}}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.payTime && OrderData.attribute != 2">
            <van-col span="6">
              <view class="commodity-name">支付时间</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{OrderData.payTime}}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.shipTime && OrderData.attribute != 2">
            <van-col span="6">
              <view class="commodity-name">发货时间</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{OrderData.shipTime}}</view>
            </van-col>
          </van-row>
          <van-row v-if="OrderData.completeTime && OrderData.attribute != 2">
            <van-col span="6">
              <view class="commodity-name">签收时间</view>
            </van-col>
            <van-col span="18">
              <view class="commodity-desc pay">{{OrderData.completeTime}}</view>
            </van-col>
          </van-row>
        </view>
<!--        <view v-if="OrderData.presId && OrderData.attribute == OrderGoodsAttribute.Therapy" class="prescription-message">-->
<!--          <view v-if="!PresShow" class="closeRecipeInfo" @click="showModelClick(0)">-->
<!--            展开处方单信息-->
<!--            <van-image width="28rpx" fit="contain" height="28rpx" src="../../../static/images/order/pull_down.png" />-->
<!--          </view>-->
<!--          <preMessage v-else-if="PresShow" :datailData = datailData></preMessage>-->
<!--        </view>-->
      </view>
      <view class="details-operation" v-if="placeOrder!='1'" >
        <view v-if="OrderData.status === OrderStatusEnum.WaitForReceiving && OrderData.isDisplayConfirmReceiptButton" class="details-button1" style="grid-template-columns: 2fr 2fr 3fr;">
          <view v-show="afterSaleStatic(CustomerOperation.APPLY_FOR_REFUND) && isIntegral!='1'" class="left-button" :style="{gridColumn: afterSaleStatic(CustomerOperation.APPLY_FOR_CANCELLATION)?'':2}">
            <van-button round type="default" @click="jumpClick('RefundDetails',OrderData)">申请退款</van-button>
          </view>
          <view v-show="afterSaleStatic(CustomerOperation.APPLY_FOR_CANCELLATION)" class="left-button">
            <van-button round type="default" @click="jumpClick('CancelDetail',OrderData)">取消订单</van-button>
          </view>
          <view class="right-button" style="grid-column: 3">
            <van-button round type="primary" @click="buttonClick('请确认是否收到该货物')">确认收货</van-button>
          </view>
        </view>
        <view v-else-if="OrderData.status === OrderStatusEnum.Finished &&  afterSaleStatic(CustomerOperation.APPLY_FOR_REFUND) && ComparisonTime(OrderData.refundApplyDeadline)  && isIntegral!='1'" class="details-button1" style="grid-template-columns: 1fr 1fr 1fr;">
          <view class="left-button" style="grid-column: 3">
            <van-button round type="default" @click="jumpClick('RefundDetails',OrderData)">申请退款</van-button>
          </view>
        </view>
        <view v-else-if="OrderData.status === OrderStatusEnum.WaitDeliver" class="details-button1" style="grid-template-columns: 1fr 1fr 1fr;">
          <view v-show="afterSaleStatic(CustomerOperation.APPLY_FOR_REFUND) && afterSaleStatic(CustomerOperation.APPLY_FOR_CANCELLATION)  && isIntegral!='1'" class="left-button" style="grid-column: 2">
            <van-button round type="default" @click="jumpClick('RefundDetails',OrderData)">申请退款</van-button>
          </view>
          <view v-show="afterSaleStatic(CustomerOperation.APPLY_FOR_CANCELLATION) || (afterSaleStatic(CustomerOperation.APPLY_FOR_REFUND) && isIntegral!='1')" class="right-button" style="grid-column: 3">
            <van-button round type="primary" @click="afterSaleStatic(CustomerOperation.APPLY_FOR_REFUND) && isIntegral!='1'?jumpClick('RefundDetails',OrderData):jumpClick('CancelDetail',OrderData)">{{ afterSaleStatic(CustomerOperation.APPLY_FOR_REFUND) && isIntegral!='1'?'申请退款':'取消订单' }}</van-button>
          </view>
        </view>
        <view v-else-if="OrderData.status === OrderStatusEnum.Unpaid" class="details-button1">
          <view class="left-button">
            <van-button round type="default" @click="buttonClick('请确认是否取消该交易')">取消订单</van-button>
          </view>
          <view class="right-button" >
            <van-button round type="primary" 
              v-if="OrderData.presStatus == PrescriptionStatus.Pending && OrderData.attribute == OrderGoodsAttribute.Prescription && OrderData.presVersionType != 1"
              @click="toViewPrescription(OrderData.presLink || '',{orderCode:OrderData.code,placeOrder:0,presId:OrderData.presId})" >
              问诊开方
            </van-button>
            <van-button round type="primary" @click="buttonClick(null)" v-else>去支付</van-button>
          </view>
          
        </view>
      </view>
      <view v-else-if="OrderData.status == OrderStatusEnum.WaitForReceiving && OrderData.isDisplayConfirmReceiptButton" class="details-operation" >
        <view class="details-button1" style="grid-template-columns: 1fr 1fr 1fr;" >
          <view class="right-button" style="grid-column: 3">
            <van-button round type="primary" @click="buttonClick('请确认是否收到该货物')">确认收货</van-button>
          </view>
        </view>
      </view>
      <view v-else-if="OrderData.status == OrderStatusEnum.Unpaid" class="details-operation" >
        <view class="details-button1" style="grid-template-columns: 1fr 1fr 1fr;" >
          <view class="right-button" style="grid-column: 3">
            <van-button round type="primary" 
              v-if="OrderData.presStatus == PrescriptionStatus.Pending && OrderData.attribute == OrderGoodsAttribute.Prescription && OrderData.presVersionType != 1"
              @click="toViewPrescription(OrderData.presLink || '',{orderCode:OrderData.code,placeOrder:1,presId:OrderData.presId})" >
              问诊开方
            </van-button>
            <van-button round type="primary" v-else @click="placeOrderPay()">帮客户付款</van-button>
          </view>
        </view>
      </view>
    </view>
    <view v-else class="empty-box" >
      <van-empty style="margin: auto;" image="../../../static/images/order/access_denied.png" description="暂无查看权限"/>
    </view>
    <logistics v-model:show="showModal" :steps="step"/>
    <van-dialog id="van-dialog" />
    <TipModal v-model:show="showTip" :desc="desc" @onOk="OkClick(OrderData.status,btn_status)"/>
    <ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
  </view>
</template>
<script setup lang="ts">
import logistics from "@/subPackages/Order/components/Logistics.vue";
import preMessage from "@/subPackages/Order/components/preMessage.vue"
import {order} from '../hooks'
import {CustomerOperation, OrderPayTypeEnum, OrderStatusEnum} from '../hooks/showConfigEum'
import {
  CancelOrder,
  ConfirmSign,
  GetOrder,
  GetRequestNo,
  GetOrderDetail,
  TracesList,
  GetOrderDetailFromWxConfirm
} from '@/services/api/Order'
import {computed, ref} from "vue"
import {placeOrderDetail, redirectToOrderDetail} from '@/services/api/placeOrder'
import { onLoad, onShow} from "@dcloudio/uni-app";
import {type GetDetailSumResponse, GetPresctiptDetail} from '@/services/api/prescription';
import TipModal from "@/subPackages/Order/components/Tip.vue";
import userRectInfo from "@/hooks/useRectInfo"
import {navigateBack, navigateTo, redirectTo,switchTab} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
import {useCommon} from "@/hooks";
import {storeToRefs} from "pinia";
import {userInfoStore} from "@/stores/modules/user";
import {systemStore} from "@/stores/modules/system";
import ToastBanner from "@/components/ToastBanner/index.vue";;
import { routesMap } from '@/routes/maps';
import { onShareAppMessage } from '@dcloudio/uni-app'
import prescriptionOrderSteps from "@/subPackages/Order/components/prescriptionOrderSteps.vue";
import { PrescriptionStatus,OrderGoodsAttribute } from "@/enum/orderTypesEnum";
import  useConfirmOrder  from "@/subPackages/Order/hooks/useConfirmOrder";
const { toViewPrescription } = useConfirmOrder()
import { usePrescriptionOrderSteps } from "@/subPackages/Order/hooks/usePrescriptionOrderSteps";
import chineseMedicineCard from "../components/ChineseMedicineCard.vue"
import OrderGoodsList from "../components/OrderGoodsList.vue"
import { PrescriptionDrugType } from "@/enum/prescriptionsEnum";
import uselogisticsPlugin from "@/subPackages/Order/hooks/uselogisticsPlugin";
const { getOrderLogistics } = uselogisticsPlugin()
const { isShowPrescriptionSteps } = usePrescriptionOrderSteps();
const { jumpToUrl } = useCommon()
const { getRectSizeInfo, rectInfo } = userRectInfo()
const id = ref<string>('')
const {order_static,order_completeType,Order_Data,Order_payType,Order_payStatus,Order_Time,jumpClick,productStr,ComparisonTime} = order()
const OrderData = ref(Order_Data);
// ==================== 订单满减（2026-11-21 同步参考提交 3675c11a，apifox AppletOrderEntityDTO.orderFullReductionRecord） ====================
/** 订单满减使用明细（后端快照，null=未参与满减，apifox OrderFullReductionRecordDTO） */
const fullReductionRecord = computed<any>(() => (OrderData.value as any)?.orderFullReductionRecord || null);
/** 满减档位文案：接口无 fullReductionDesc 文案字段，前端按档位快照拼接"满{下限}减{理论优惠}元"（分转元去尾零） */
const fullReductionTierText = computed(() => {
  const rec = fullReductionRecord.value;
  if (!rec) return '';
  const fmt = (fen: number) => String(parseFloat((Number(fen || 0) / 100).toFixed(2)));
  return `满${fmt(rec.minAmount)}减${fmt(rec.theoreticalPrice)}元`;
});
const messageRef = ref({
  msg:'',
  show:false,
})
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
const PresShow = ref<boolean>(false)
const showLogistics = ref<boolean>(false)
const step_status = [
  '暂无轨迹信息',
  '已揽收',
  '在途中',
  '签收',
  '问题件',
  '转寄',
  '清关'
]
const afterSaleStatic = (val) => {
  let list = OrderData.value.action
  return list?list.includes(val):false
}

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
// 是否第一次进入页面 1:是,
const Load = ref<boolean>(true)
// 是否代下单 1:是,
const placeOrder = ref<string>('0')
// 是否积分订单 1:是,
const isIntegral = ref<string>('0')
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
const userStore = userInfoStore();
const { token } = storeToRefs(userStore)
const { getLogisticsChannels } = storeToRefs(systemStore())
// 是否微信跳转
const confirmSign = ref(false)
// 是否由 App 拉起进行确认收货（小程序端自动调用 openBusinessFn）
const fromAppConfirmSign = ref(false)
// App 传入的 wxPayNo（用于拉起微信确认收货组件）
const appWxPayNo = ref('')
// 备份小程序原 token（确认收货后恢复，避免污染小程序登录态）
let originalToken: string | null = null
// 防止 onShow 重复触发自动确认收货
let appConfirmSignTriggered = false
const confirmData = ref({
  transactionId:'',
  merchantId:'',
  merchantTradeNo:'',
})
//物流信息
const step = ref({
  list:[],
  trackingNo:'',
  shipCompanyName:''
})
// App 拉起确认收货后返回 App（恢复小程序原 token，避免污染登录态）
const backToAppAfterConfirm = (status: string) => {
  if (originalToken !== null) {
    userStore.setToken(originalToken)
    originalToken = null
  }
  wx.navigateBackMiniProgram({
    extraData: { from: 'app-confirm-sign', status, orderCode: OrderData.value.code },
    fail: () => uni.showToast({ title: '请手动返回App', icon: 'none' }),
  })
}
const timeDataChange = (e) => {
  OrderData.value.timeData = e.detail
}
const timeFinish = () => {
  GetRequestNo().then((requestNo) => {
    CancelOrder({data:OrderData.value.code},requestNo).then(res=>{
      redirectTo({
        url:RouteName.OrderDetail,
        props:{
          orderCode:id.value,
          placeOrder:placeOrder.value,
          isIntegral:isIntegral.value,
          shareOrder:shareOrder.value,
          // confirmSign:confirmSign.value,
        }
      })
    })
  })
}
// 获取订单详情
const GetOrderParticulars = (id:string,token?:string)=>{
  uni.showLoading({
    title: "加载中...",
    mask: true,
  });
  let api
  if (placeOrder.value == '1'){
    api = placeOrderDetail
  }else if (isIntegral.value == '1'){
    api = GetOrderDetail
  }else {
    api = GetOrder
  }
  api({orderCode: id},placeOrder.value == '1'?token:null).then(res=>{
    OrderData.value= res
    if (OrderData.value.status == OrderStatusEnum.Unpaid){
      OrderData.value.cancellationTime = Order_Time(OrderData.value.createTime,OrderData.value.cancellationDeadline)
      OrderData.value.timeData = {
        days:0,
        hours:0,
        minutes:0,
        seconds:0
      }
    }
    if(OrderData.value.status === OrderStatusEnum.WaitForReceiving && OrderData.value.attribute != 2){
      showLogistics.value = true
      let data = {
        orderCode:id,
        trackingNo:OrderData.value.trackingNo,
        shipCompanyCode:OrderData.value.shipCompanyCode,
      }
      GetTracesList(data)
    }
    // App 拉起确认收货：订单加载完成后自动调用 openBusinessFn（仅触发一次）
    if (fromAppConfirmSign.value && appWxPayNo.value && !appConfirmSignTriggered) {
      appConfirmSignTriggered = true
      openBusinessFn(appWxPayNo.value)
    }
    // if (OrderData.value.presId){
    //   getDetail()
    // }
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
// async function getDetail(){
//   if (OrderData.value.attribute == OrderGoodsAttribute.Therapy) {
//     try {
//       datailData.value = await GetPresctiptDetail(OrderData.value.presId)
//     }
//     catch(e){
//       messageRef.value.msg = `获取处方详情失败：${e}`
//       messageRef.value.show = true
//     }
//   }
//
// }
// 获取订单详情(微信跳转)
const GetOrderConfirmDetails = () => {
  uni.showLoading({
    title: "加载中...",
    mask: true,
  });
  GetOrderDetailFromWxConfirm(confirmData.value).then(res=>{
    OrderData.value= res
    if (OrderData.value.status == OrderStatusEnum.Unpaid){
      OrderData.value.cancellationTime = Order_Time(OrderData.value.createTime,OrderData.value.cancellationDeadline)
      OrderData.value.timeData = {
        days:0,
        hours:0,
        minutes:0,
        seconds:0
      }
    }
    if(OrderData.value.status === OrderStatusEnum.WaitForReceiving && OrderData.value.attribute != 2){
      showLogistics.value = true
      let data = {
        orderCode:id,
        trackingNo:OrderData.value.trackingNo,
        shipCompanyCode:OrderData.value.shipCompanyCode,
      }
      GetTracesList(data)
    }
    // if (OrderData.value.presId){
    //   getDetail()
    // }
  }).catch(err=>{
    messageRef.value.msg = `获取详情失败：transactionId:${confirmData.value.transactionId}merchantId:${confirmData.value.merchantId}merchantTradeNo:${confirmData.value.merchantTradeNo}`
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
// 查询物流轨迹
const GetTracesList = (data:any) => {
  step.value.trackingNo = OrderData.value.trackingNo
  step.value.shipCompanyName = OrderData.value.shipCompanyName
  TracesList({
    data
  }).then(res=>{
    if (res.length>1){
      step.value.list = res
      OrderData.value.shipTracesDTO = res[0]
    }else{
      OrderData.value.shipTracesDTO = null
      // messageRef.value.show = true
    }
  }).catch(err=>{
    // messageRef.value.msg = `物流查询失败：${err}`
    OrderData.value.shipTracesDTO = null
    // messageRef.value.show = true
  })
}

// 代下单付款
const placeOrderPay = () => {
  redirectTo({
    url:RouteName.Pay,
    props:{
      orderCode:id.value,
      placeOrder:1
    }
  })
}

// 按钮组事件
const buttonClick = (s:string) => {
  btn_status.value = true
  if(!s){
    PostPayOrder()
  }else if (s == '请确认是否收到该货物' && OrderData.value.isShippingInfoPushWx){
    openBusinessFn(OrderData.value.wxPayNo)
  } else {
    desc.value = s
    showTip.value = true
  }
}
// 弹窗点击事件
const OkClick = (e:number,btn:boolean) => {
  switch (e) {
    case 1:
      if (btn){
        PostCancelOrder()
      }else {
        PostPayOrder()
      }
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
  GetRequestNo().then((requestNo) => {
    CancelOrder({data:OrderData.value.code},requestNo).then(res=>{
      redirectTo({
        url:RouteName.OrderDetail,
        props:{
          orderCode:id.value,
          placeOrder:placeOrder.value,
          isIntegral:isIntegral.value,
          shareOrder:shareOrder.value,
          // confirmSign:confirmSign.value,
        }
      })
    }).catch (e=>{
      messageRef.value.msg = `取消失败：${e}`
      messageRef.value.show = true
    }).finally(()=>{
      uni.hideLoading();
    })
  })
}
// 支付订单
const PostPayOrder = ()=>{
  redirectTo({
    url:RouteName.Pay,
    props:{
      orderCode:OrderData.value.code,
      isIntegral:isIntegral.value||'0',
      fromType:OrderData.value.fromType
    }
  })
}
// 确认收货
const PostConfirmSign = ()=>{
  uni.showLoading({
    title: "正在确认收货...",
    mask: true,
  });
  GetRequestNo().then((requestNo) => {
    ConfirmSign(OrderData.value.code,requestNo).then(res=>{
      // App 拉起确认收货成功：返回 App 并恢复小程序原 token
      if (fromAppConfirmSign.value) {
        backToAppAfterConfirm('success')
      } else {
        redirectTo({
          url:RouteName.OrderDetail,
          props:{
            orderCode:OrderData.value.code,
            placeOrder:placeOrder.value,
            isIntegral:isIntegral.value,
            shareOrder:shareOrder.value,
            // confirmSign:confirmSign.value,
          }
        })
      }
    }).catch (e=>{
      messageRef.value.msg = `确认收货失败：${e}`
      messageRef.value.show = true
    }).finally(()=>{
      uni.hideLoading();
    })
  })
}
// 物流详情弹窗
const showModelClick = (num:number) =>{
  if (getLogisticsChannels.value == 1) {
     getOrderLogistics(OrderData.value.code,`${routesMap[RouteName.OrderDetail].path}?orderCode=${OrderData.value.code}&placeOrder=${placeOrder.value}&isIntegral=${isIntegral.value}&shareOrder=${shareOrder.value ? shareOrder.value : ''}`)
     return
  }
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
// 返回订单列表
const jumpBack = () => {
  let pages = getCurrentPages();
  if(pages[pages.length - 2]){
    //如果有上一页，就返回上一页
    if(pages[pages.length - 2].route== routesMap[RouteName.OrderAgentResult].path ){
      navigateBack({delta:2})
    }else{
      navigateBack()
    }
  }else{
    switchTab({
      url: RouteName.User
    })
  }
}
function OrderInit() {
  if (confirmSign.value){
    GetOrderConfirmDetails()
  }else if (shareOrder.value){
    redirectToOrderDetail(shareOrder.value).then(res=>{
      id.value = res.orderCode
      GetOrderParticulars(res.orderCode,res.token)
    }).catch(e=>{
      if (e == "分享订单的对象和当前用户不一致"){
        uni.showToast({
          title: `当前用户暂无权限查看该订单！`,
          mask: true,
          icon: "none",
        });
        union.value = false
      }else {
        messageRef.value.msg = `获取订单信息失败：${e}`
        messageRef.value.show = true
      }
    })
  }else{
    GetOrderParticulars(id.value)
  }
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
          PostConfirmSign()
        } else if (e.extraData.status === 'fail') {
          // 用户确认收货失败
          uni.hideLoading()
          if (fromAppConfirmSign.value) {
            backToAppAfterConfirm('fail')
          } else {
            uni.showToast({
              title: "确认收货人的是否一致",
              duration: 3000,
              icon: "none",
            });
          }
        } else if (e.extraData.status === 'cancel') {
          // 用户取消
          uni.hideLoading()
          if (fromAppConfirmSign.value) {
            backToAppAfterConfirm('cancel')
          } else {
            console.log('需要确定用户状态为待发货')
          }
        }
      },
      fail: e => {
        uni.hideLoading()
        if (fromAppConfirmSign.value) {
          backToAppAfterConfirm('fail')
        }
      },
      complete: e => {
      }
    });
  } else {
    //引导用户升级微信版本
    uni.hideLoading()
    if (fromAppConfirmSign.value) {
      backToAppAfterConfirm('unsupported')
    } else {
      uni.showToast({
        title: "请升级微信版本",
        duration: 3000,
        icon: "none",
      });
    }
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
/** 设置页面的分享信息 */
onShareAppMessage(()=>{
  let pages = getCurrentPages();
  let currentPage = pages[pages.length - 1];
  return {
    title:'订单详情',
    path: currentPage.$page.fullPath,
  }
})
onLoad(e => {
  getRectSizeInfo()
  placeOrder.value = e.placeOrder || '0'
  isIntegral.value = e.isIntegral || '0'
  shareOrder.value = e?.shareOrder || ''
  confirmSign.value = e.confirmSign === 'true'
  id.value = e.merchant_trade_no?e.merchant_trade_no:e.orderCode
  // App 拉起确认收货：携带 orderCode/token/wxPayNo/autoConfirmSign
  fromAppConfirmSign.value = e.autoConfirmSign === '1'
  appWxPayNo.value = e.wxPayNo || ''
  if (fromAppConfirmSign.value && e.token) {
    // 备份小程序原 token，借用 App token 完成确认收货（参考 app-pay 模式）
    originalToken = token.value
    if (e.token !== token.value) {
      userStore.setToken(e.token)
    }
  }
  if (confirmSign.value){
    confirmData.value = {
      transactionId:e.transaction_id ||'',
      merchantId:e.merchant_id || '',
      merchantTradeNo:e.merchant_trade_no ||'',
    }
  }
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
      line-height: 40rpx;
    }
    .time-item {
      display: inline-flex;
      margin-right: 8rpx;
      line-height: 40rpx;
      text{
        font-weight: 500;
        font-size: 24rpx;
        color: #333333;
        line-height: 40rpx;
      }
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
    .commodity-message{
      background-color: #FFFFFF;
      border-radius: 20rpx;
      padding: 16rpx 24rpx;
      margin: 20rpx 24rpx;
      view{
        margin: 10rpx 0;
        padding: 12rpx 0;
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
        margin-left: 4rpx;
        font-weight: 400;
        font-size: 28rpx;
        color: #333333;
        line-height: 40rpx;
      }
      // 订单满减行：档位标签（描边式，与参考提交 3675c11a 一致）
      .commodity-name{
        .fr-tier-tag{
          margin-left: 12rpx;
          padding: 0 10rpx;
          font-size: 20rpx;
          line-height: 28rpx;
          color: #F53F3F;
          background: #FEF1F1;
          border: 1rpx solid rgba(245, 63, 63, 0.4);
          border-radius: 6rpx;
          box-sizing: border-box;
          white-space: nowrap;
        }
      }
      .fr-price{
        color: #F53F3F;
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
      background: #fff;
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
</style>