<template>
    <Navigation navBackgroundColor="#FFFFFF" @arrowLeftHander="arrowLeftHander">
        <template #center class="navTitle">收银台</template>
    </Navigation>
    <view class="cashierDesk" v-if="!isOrderNotExist" >
        <view class="hearder">
            <view class="hearderNum">
                <text class="totalMoneyIcon">￥</text> <text class="moneyNumber">{{ (money / 100).toFixed(2) }}</text>
            </view>
            <view class="hearderText">需付款</view>
            <!-- 支付方式是支付定金时 -->
            <view class="viewDetails" @click="payDetailShow = true" v-if="PayTypeEnum.EarnestPay == payType
                &&
                OrderFromType.T9Ecm != fromType">
                【查看详情】
            </view>
        </view>
        <view class="payStyle">
            <view class="payStyleTitle">支付方式</view>
            <view class="payStyleContent">
                <van-cell-group :border="false">
                    <van-cell title="在线支付" v-if="onlinePaymentDTO" :icon="OnlinePay" clickable
                        @click="payTypeChange(PayTypeEnum.OnlinePay)">
                        <van-radio use-icon-slot :value="payType" #right-icon>
                            <view :class="PayTypeEnum.OnlinePay == payType ? 'radioIconCheck' : 'radioIcon'"
                                slot="icon">
                            </view>
                        </van-radio>
                    </van-cell>
                    <van-cell title="在线支付" v-if="mixPointPaymentDTO && !isLiveStream" :icon="OnlinePay" clickable
                        @click="payTypeChange(PayTypeEnum.PointAndOnlinePay)">
                        <van-radio use-icon-slot :value="payType" #right-icon>
                            <view :class="PayTypeEnum.PointAndOnlinePay == payType ? 'radioIconCheck' : 'radioIcon'"
                                slot="icon"></view>
                        </van-radio>
                    </van-cell>
                    <van-cell title="物流代收" :icon="LogisticsPay" use-label-slot clickable
                        v-if="cashOnDeliveryDTO && !isLiveStream" @click="payTypeChange(PayTypeEnum.LogisticsPay)">
                        <van-radio use-icon-slot :value="payType" #right-icon>
                            <view :class="PayTypeEnum.LogisticsPay == payType ? 'radioIconCheck' : 'radioIcon'"
                                slot="icon">
                            </view>
                        </van-radio>
                        <template #label>
                            <view class="label">将由物流公司代收款项￥{{ (cashOnDeliveryDTO.cashOnDelivery / 100).toFixed(2) }}
                            </view>
                        </template>
                    </van-cell>
                    <van-cell title="支付定金" :icon="EarnestPay" use-label-slot clickable
                        v-if="downPaymentDTO && !isLiveStream" @click="payTypeChange(PayTypeEnum.EarnestPay)">
                        <van-radio use-icon-slot :value="payType" #right-icon>
                            <view :class="PayTypeEnum.EarnestPay == payType ? 'radioIconCheck' : 'radioIcon'"
                                slot="icon">
                            </view>
                        </van-radio>
                        <template #label>
                            <view class="label">可先支付￥{{ (downPaymentDTO.onlinePayment / 100).toFixed(2) }},余款￥{{
                                (downPaymentDTO.cashOnDelivery / 100).toFixed(2) }} 将由物流公司代收</view>
                        </template>
                    </van-cell>
                </van-cell-group>
            </view>
        </view>

        <!-- 提示弹窗 -->
        <van-popup :show="hintShow" round closeable close-icon="close" position="bottom" @close="hintShow = false">
            <view class="hintPopup">
                <view class="popupTitle">提示</view>
                <view class="hintText">
                    线上付款金额￥{{ (selectedPayDeatil.onlinePayPrice / 100).toFixed(2) }},余款￥{{
                        (selectedPayDeatil.cashOnDeliveryPrice / 100).toFixed(2) }}将由物流公司送货上门时收取。
                </view>
                <view class="button">
                    <van-button type="primary" @click="confirmPay" round block>我知道了</van-button>
                </view>
            </view>
        </van-popup>

        <!-- 付款详情弹窗 -->
        <van-popup :show="payDetailShow" round closeable close-icon="close" position="bottom"
            @close="payDetailShow = false">
            <view class="payDetailPopup">
                <view class="popupTitle">付款详情</view>
                <view class="payDetailBox">
                    <view class="goodsDetail">
                        <view class="goodsDetailItem" v-for="(item, index) in orderItemList" :key="index">
                            <view class="GoodsTitle"><text>商品{{ orderItemList.length > 1 ? index + 1 : '' }}:</text> {{
                                productStr(item) }}</view>
                            <view class="GoodsInfo">
                                <view class="GoodsInfoTitle">{{ item.isDownPayment == 1 ? '预支付定金' : '全款支付(不支持预支付定金)' }}
                                </view>
                                <view class="GoodsInfoTitleMoney">￥{{ (item.onlinePayment / 100).toFixed(2) }} </view>
                            </view>
                        </view>
                    </view>
                    <view class="freight" v-if="selectedPayDeatil.shippingFee">
                        <view class="freightTitle">运费</view>
                        <view class="freightMoney">￥{{ (selectedPayDeatil.shippingFee / 100).toFixed(2) }}</view>
                    </view>
                </view>

                <view class="button">
                    <van-button type="primary" @click="payDetailShow = false" round block>确认</van-button>
                </view>
            </view>
        </van-popup>

        <van-dialog title="提示" :message="tipContext" messageAlign="left" :showConfirmButton="false" use-slot
            :show="tipShow">
            <view class="dialog-contanier">
                <view class="context">
                    {{ tipContext }}
                </view>
                <view class="dialog-button">
                    <van-button type="primary" @click="dialogAffirm" round block>{{ dialogBtnText }}</van-button>
                </view>
            </view>
        </van-dialog>

        <!-- 支付受限，已达到消费上限 -->
        <ConsumeQuotaDialog
            v-model:show="showConsumeQuota"
            @contact="handleContactStaff"
        />

        <view class="footer">
            <van-button type="primary" @click="notarize" round block>确认</van-button>
        </view>
    </view>
    <view class="noOrderInfo" v-else >
        <view class="noOrderInfo-box">
            <view class="tips" >暂未查询到订单信息</view>
            <van-button type="primary" @click="retryFn" round block>点击重试</van-button>
        </view>
    </view>
</template>
<script lang="ts" setup>
/* =========================================================================
 * 收银台页面（Pay）
 * 职责：根据 orderCode 拉取收银台信息，展示多种支付方式（在线/物流代收/定金/积分），
 *      调用对应支付接口拉起微信支付或物流代收，并处理支付错误（409 重试、50012 限额等）。
 * 业务场景：普通商城订单、问诊单、积分商品、代下单、直播间商品。
 * ========================================================================= */
import { ref, watch, onUnmounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
// 类型
import { PayTypeEnum, type OrderPayTypeDTO, type AppletOrderItemDTO } from './type'
// 支付相关 API（普通订单 / 问诊单）
import {
    ToCheckOut, WXPay, DeliveryPay, GetRequestNo,
    ToCheckOutPres, WXPayPres, GetRequestNoPres
} from '@/services/api/payment'
// 积分商品支付 API
import { ToCheckOut as ToCheckOutIntegral, WXPay as WXPayIntegral } from '@/services/api/integralStore'
// 代下单支付 API
import { placeOrderToCheckOut, placeOrderPay, placeOrderDeliveryPay } from '@/services/api/placeOrder'
// 路由
import { redirectTo, navigateBack } from '@/routes/utils/navigateUtils'
import { RouteName } from '@/routes/enums/routeNameEnum'
// 枚举
import { GoodsType, GoodsExistIntegralEnum, OrderFromType } from '@/enum/goodsTypeEnum'
import { NowOrderType } from '@/enum/storeNamesEnum'
// Store
import { systemStore } from '@/stores/modules/system'
// Hooks
import { UserPayment } from '@/hooks/payment'
import useLogin from '@/hooks/useLogin'
// 组件
import Navigation from '@/components/Navigation/index.vue'
import ConsumeQuotaDialog from '@/components/ConsumeQuotaDialog/index.vue'
// 静态资源
import EarnestPay from '@/static/images/pay/EarnestPay.png'
import OnlinePay from '@/static/images/pay/OnlinePay.png'
import LogisticsPay from '@/static/images/pay/LogisticsPay.png'

/* ------------------------------ Hooks 解构 ------------------------------ */
// paymentFn: 调起微信原生支付；fuiouPayFn: 调起富友半屏小程序支付
// showBackDialog: 直播间支付完成返回标记；inquiryIdRef/doctorIdRef: 问诊单上下文
const { paymentFn, fuiouPayFn, showBackDialog, inquiryIdRef, doctorIdRef } = UserPayment()
const { login } = useLogin()
// payMode: 支付渠道模式（2=富友）；fyPayMode: 富友支付方式（2=半屏小程序）
const { payMode, fyPayMode } = storeToRefs(systemStore())

/* ============================== 页面状态变量 ============================== */
// 路由参数
const orderCode = ref<string>('')           // 订单编号
const isIntegral = ref<boolean>(false)      // 是否积分商品
const placeOrder = ref<boolean>(false)      // 是否代下单
const isInquiryOrder = ref<boolean>(false)  // 是否问诊单
const fromType = ref(0)                     // 订单来源类型（用于 T9Ecm 判断）
const isLiveStream = ref(false)             // 是否直播间商品

// 支付方式 DTO（由收银台接口返回，决定哪些支付方式可选）
const onlinePaymentDTO = ref<OrderPayTypeDTO | null>(null)   // 在线支付
const cashOnDeliveryDTO = ref<OrderPayTypeDTO | null>(null)  // 物流代收
const downPaymentDTO = ref<OrderPayTypeDTO | null>(null)     // 支付定金
const mixPointPaymentDTO = ref<OrderPayTypeDTO | null>(null) // 积分混合支付

// 当前选中的支付方式相关数据
const payType = ref<PayTypeEnum>(PayTypeEnum.OnlinePay)  // 当前支付方式
const money = ref<number>(0.00)                          // 当前需付款金额（单位：分）
const orderItemList = ref<AppletOrderItemDTO[]>([])      // 当前支付方式对应的商品列表
const requestNo = ref<string>('')                         // 幂等请求单号（用于防重复提交）
// 选中支付方式的明细（用于物流代收/定金的提示弹窗展示）
const selectedPayDeatil = ref({
    onlinePayPrice: 0.00,       // 线上付款金额（分）
    cashOnDeliveryPrice: 0.00, // 物流代收金额（分）
    shippingFee: 0.00           // 运费（分）
})

// 收银台接口重试控制
const retryCount = ref<number>(1)      // 收银台接口重试次数（最多 3 次）
const retryTimer = ref<any>(null)      // 重试定时器引用
const isOrderNotExist = ref<boolean>(false) // 是否未查询到订单（控制空态视图）

// 支付错误重试控制
const reuseNum = ref<number>(0)  // 409 重复提交重试计数（最多 1 次）

// 非移动设备扫码支付提示弹窗
const tipShow = ref(false)       // 提示弹窗显隐
const tipShowNum = ref<number>(0) // 单次会话内提示次数（仅弹一次）
const tipContext = ref('检测到您当前支付环境为"非移动设备",将使用手机微信扫码支付,请不要关闭二维码弹窗,支付完成后需在手机点击"完成"按钮,否则将造成支付状态异常。')
const dialogBtnText = ref('我知道了')

// 其他弹窗显隐
const hintShow = ref(false)         // 物流代收/定金提示弹窗
const payDetailShow = ref(false)    // 付款详情弹窗（定金模式查看明细）
const showConsumeQuota = ref(false) // 消费上限不足弹窗（50012）

/* ============================== 页面初始化 ============================== */
onLoad((options) => {
    doctorIdRef.value = options.doctorId
    inquiryIdRef.value = options.inquiryId
    isInquiryOrder.value = options.isInquiryOrder == 1
    orderCode.value = options.orderCode
    isIntegral.value = options.isIntegral == 1
    fromType.value = options.fromType
    placeOrder.value = options.placeOrder == 1

    // 积分商品默认选中"积分+在线"支付方式
    if (options.isIntegral == 1) {
        payType.value = PayTypeEnum.PointAndOnlinePay
    }

    // 直播间场景需先登录再拉取收银台信息
    if (options.isLiveStream == 1) {
        isLiveStream.value = true
        login().then(() => {
            getCheckOut()
        })
    } else {
        getCheckOut()
    }
})

// 页面卸载时清理重试定时器，避免内存泄漏与回调在已销毁组件上执行
onUnmounted(() => {
    if (retryTimer.value) {
        clearTimeout(retryTimer.value)
        retryTimer.value = null
    }
})

/* ============================== 工具函数 ============================== */
/**
 * 拼接商品展示名称
 * - 无前台名：返回 productName
 * - OTC 药品：[前台名]商品名+规格名
 * - 其他：返回前台名
 */
const productStr = (item: any): string => {
    let ansName = ''
    if (!item.productFrontName) {
        ansName = item.productName
    } else {
        if (item.type === GoodsType.OTC_DRUG) {
            ansName = `[${item.productFrontName}]${item.productName}${item.specName}`
        } else {
            ansName = item.productFrontName
        }
    }
    return ansName
}

/** 顶部返回按钮 */
const arrowLeftHander = () => {
    navigateBack()
}

/* ============================== 收银台信息获取 ============================== */
/**
 * 根据 orderCode 获取收银台信息
 * - 根据订单类型（问诊/积分/代下单/普通）选择对应接口
 * - 已支付订单提示并跳转订单详情
 * - "不存在此订单" 最多重试 3 次，超过则展示空态
 */
const getCheckOut = () => {
    uni.showLoading({ title: '加载中', mask: true })

    // 按优先级选择接口：问诊单 > 积分商品 > 代下单 > 普通订单
    const api = isInquiryOrder.value
        ? ToCheckOutPres
        : isIntegral.value
            ? ToCheckOutIntegral
            : placeOrder.value
                ? placeOrderToCheckOut
                : ToCheckOut

    api({ orderCode: orderCode.value }).then((res) => {
        // 已支付订单：提示后跳转订单详情
        if (res.errMsg && res.errMsg.includes("已支付")) {
            uni.showToast({ title: res.errMsg, icon: 'none', mask: true, duration: 1500 })
            setTimeout(() => {
                redirectTo({
                    url: RouteName.OrderDetail,
                    props: {
                        orderCode: orderCode.value,
                        isIntegral: isIntegral.value ? GoodsExistIntegralEnum.Exist : GoodsExistIntegralEnum.NotExist,
                        placeOrder: placeOrder.value ? 1 : 0
                    }
                })
            }, 1500)
            wx.hideLoading({ noConflict: true })
            return
        }

        // 保存各支付方式 DTO
        onlinePaymentDTO.value = res?.onlinePaymentDTO
        cashOnDeliveryDTO.value = res?.cashOnDeliveryDTO
        downPaymentDTO.value = res?.downPaymentDTO
        mixPointPaymentDTO.value = res?.mixPointPaymentDTO

        // 根据是否积分商品初始化默认选中项
        if (isIntegral.value) {
            orderItemList.value = res?.mixPointPaymentDTO.orderItemList
            money.value = mixPointPaymentDTO.value.onlinePayment
            payType.value = PayTypeEnum.PointAndOnlinePay
        } else {
            // 按优先级（在线 > 物流代收 > 定金）选取默认支付方式
            orderItemList.value = onlinePaymentDTO.value
                ? onlinePaymentDTO.value.orderItemList
                : cashOnDeliveryDTO.value
                    ? cashOnDeliveryDTO.value.orderItemList
                    : downPaymentDTO.value.orderItemList
            money.value = onlinePaymentDTO.value
                ? onlinePaymentDTO.value.onlinePayment
                : cashOnDeliveryDTO.value
                    ? cashOnDeliveryDTO.value.onlinePayment
                    : downPaymentDTO.value.onlinePayment
            payType.value = onlinePaymentDTO.value
                ? PayTypeEnum.OnlinePay
                : cashOnDeliveryDTO.value
                    ? PayTypeEnum.LogisticsPay
                    : PayTypeEnum.EarnestPay
        }

        requestNo.value = res['request-no']
        isOrderNotExist.value = false
        wx.hideLoading({ noConflict: true })
    }).catch(err => {
        console.log(err)
        // 兼容 err 为字符串或对象两种形态
        const errMsg = typeof err === 'string' ? err : (err?.message || '')
        if (errMsg.includes("不存在此订单")) {
            // 订单未生成时按退避策略重试（1s/2s/3s），最多 3 次
            if (retryCount.value <= 3) {
                retryTimer.value = setTimeout(() => {
                    retryCount.value++
                    getCheckOut()
                }, (retryCount.value * 1000))
            } else {
                isOrderNotExist.value = true
                wx.hideLoading({ noConflict: true })
            }
        } else {
            wx.hideLoading({ noConflict: true })
            uni.showToast({ title: errMsg || '获取订单信息失败', icon: 'none' })
        }
    })
}

/** 空态视图"点击重试"按钮：重置重试计数并重新拉取 */
const retryFn = () => {
    retryCount.value = 1
    getCheckOut()
}

/* ============================== 支付方式切换 ============================== */
/**
 * 切换支付方式，同步更新金额、商品列表、明细
 * @param type 目标支付方式
 */
const payTypeChange = (type: PayTypeEnum) => {
    payType.value = type
    switch (type) {
        case PayTypeEnum.OnlinePay:
            if (!onlinePaymentDTO.value) return
            money.value = onlinePaymentDTO.value.onlinePayment
            orderItemList.value = onlinePaymentDTO.value.orderItemList
            break
        case PayTypeEnum.LogisticsPay:
            if (!cashOnDeliveryDTO.value) return
            money.value = cashOnDeliveryDTO.value.onlinePayment
            selectedPayDeatil.value.onlinePayPrice = cashOnDeliveryDTO.value.onlinePayment
            selectedPayDeatil.value.cashOnDeliveryPrice = cashOnDeliveryDTO.value.cashOnDelivery
            selectedPayDeatil.value.shippingFee = cashOnDeliveryDTO.value.shippingFee
            orderItemList.value = cashOnDeliveryDTO.value.orderItemList
            break
        case PayTypeEnum.EarnestPay:
            if (!downPaymentDTO.value) return
            money.value = downPaymentDTO.value.onlinePayment
            selectedPayDeatil.value.onlinePayPrice = downPaymentDTO.value.onlinePayment
            selectedPayDeatil.value.cashOnDeliveryPrice = downPaymentDTO.value.cashOnDelivery
            selectedPayDeatil.value.shippingFee = downPaymentDTO.value.shippingFee
            orderItemList.value = downPaymentDTO.value.orderItemList
            break
    }
}

/* ============================== 支付流程 ============================== */
/**
 * 确认支付入口（由"确认"按钮触发）
 * - 非物流代收：走微信支付（含非移动设备扫码提示）
 * - 物流代收：调用物流代收接口，成功后跳转订单详情
 */
const confirmPay = () => {
    hintShow.value = false

    if (payType.value != PayTypeEnum.LogisticsPay) {
        // 在线支付 / 定金 / 积分：走微信支付
        try {
            const res = wx.getDeviceInfo()
            // 非移动设备（PC/开发者工具）需扫码支付，首次进入给出提示
            if (res.platform !== 'android' && res.platform !== 'ios') {
                if (tipShowNum.value < 1) {
                    tipShow.value = true
                    tipShowNum.value++
                } else {
                    wxPayFn()
                }
            } else {
                wxPayFn()
            }
        } catch (error) {
            wxPayFn()
        }
    } else {
        // 物流代收：提交代收请求后直接跳转订单详情
        uni.showLoading({ mask: true })
        const deliveryPayApi = placeOrder.value ? placeOrderDeliveryPay : DeliveryPay
        deliveryPayApi(
            { orderCode: orderCode.value, origin: isLiveStream.value ? NowOrderType.LiveStreamOrder : NowOrderType.StoreOrder },
            requestNo.value
        ).then(() => {
            redirectTo({
                url: RouteName.OrderDetail,
                props: {
                    orderCode: orderCode.value,
                    placeOrder: placeOrder.value ? 1 : 0
                }
            })
        }).catch(err => {
            isTwo409(err)
        }).finally(() => {
            wx.hideLoading({ noConflict: true })
        })
    }
}

/** 扫码提示弹窗"我知道了/返回直播间"按钮回调 */
const dialogAffirm = () => {
    tipShow.value = false
    // 直播间支付完成：返回上一页；否则继续发起微信支付
    if (isLiveStream.value && showBackDialog.value) {
        navigateBack()
    } else {
        wxPayFn()
    }
}

/**
 * 发起微信支付
 * - 按订单类型（问诊/积分/代下单/普通）选择对应支付接口
 * - 根据 store 配置选择拉起方式：富友半屏小程序 / 微信原生 requestPayment
 * - 注意：finally 不关闭 loading，因 paymentFn 需保持 loading 至 requestPayment 回调
 */
const wxPayFn = () => {
    uni.showLoading({ mask: true })

    const params = {
        orderCode: orderCode.value,
        payType: payType.value,
        origin: isLiveStream.value ? NowOrderType.LiveStreamOrder : NowOrderType.StoreOrder,
        // 问诊单需附带问诊 id
        ...(isInquiryOrder.value ? { id: inquiryIdRef.value } : {})
    }

    // 按优先级选择支付接口：问诊单 > 积分商品 > 代下单 > 普通订单
    const payApi = isInquiryOrder.value
        ? WXPayPres
        : isIntegral.value
            ? WXPayIntegral
            : placeOrder.value
                ? placeOrderPay
                : WXPay
    const isIntegralRef = isIntegral.value ? GoodsExistIntegralEnum.Exist : GoodsExistIntegralEnum.NotExist

    payApi(params, requestNo.value).then((res) => {
        reuseNum.value = 0
        // 后台配置富友支付且支付方式为半屏支付时，打开富友小程序；否则走微信原生支付
        if (payMode.value == 2 && fyPayMode.value == 2) {
            fuiouPayFn(res.orderInfo, params.payType, isIntegralRef, placeOrder.value, isInquiryOrder.value)
        } else {
            paymentFn(res.response, res.orderCode, params.payType, isIntegralRef, placeOrder.value, isInquiryOrder.value)
        }
    }).catch(err => {
        isTwo409(err)
    }).finally(() => {
        // 走 paymentFn 时需保持 loading 直到 requestPayment 回调，故此处不关闭；
        // fuiouPayFn 内部已自行 hideLoading。catch 分支的 50012 已单独 hideLoading。
    })
}

/** 底部"确认"按钮：在线支付直接发起，其他方式先弹提示 */
const notarize = () => {
    if (payType.value !== PayTypeEnum.OnlinePay && payType.value !== PayTypeEnum.PointAndOnlinePay) {
        hintShow.value = true
        return
    }
    confirmPay()
}

/* ============================== 支付错误处理 ============================== */
/**
 * 统一支付错误处理
 * - 50012：会员消费上限不足，弹窗提示联系工作人员
 * - 409：请求单号重复，重新获取 requestNo 后重试一次
 * - 其他：toast 提示错误信息
 */
const isTwo409 = (err: any) => {
    // 会员消费上限额度不足，弹窗提示
    if (err?.data?.code === "50012") {
        uni.hideLoading()
        showConsumeQuota.value = true
        return
    }
    // 请求单号重复（409）：重试一次，仍失败则 toast
    if (err.data?.code === "409") {
        if (reuseNum.value < 1) {
            reuseNum.value++
            GetRequestNoFn()
        } else {
            uni.showToast({ title: err.data.message, icon: 'none' })
            reuseNum.value = 0
        }
    } else {
        const text = err || err.data?.message || '获取预支付信息失败'
        uni.showToast({ title: text, icon: 'none', mask: true })
    }
}

/** 重新获取幂等请求单号后继续支付 */
const GetRequestNoFn = () => {
    const api = isInquiryOrder.value ? GetRequestNoPres : GetRequestNo
    api().then((res) => {
        requestNo.value = res
        confirmPay()
    })
}

/* ============================== 消费上限弹窗 ============================== */
/** 联系工作人员按钮回调：关闭消费上限弹窗 */
const handleContactStaff = () => {
    showConsumeQuota.value = false
}

/* ============================== Watchers ============================== */
// 监听直播间支付完成标记，弹出"返回直播间"提示
watch(() => showBackDialog.value, (newV) => {
    if (newV) {
        tipContext.value = '支付完成,返回直播间'
        dialogBtnText.value = '返回直播间'
        tipShow.value = true
    }
})
</script>

<style lang="scss" scoped>
:deep(.navTitle) {
    font-size: 26rpx !important;
}

.cashierDesk {
    margin-top: 200rpx;
    width: 100%;
    height: 100%;
    background-color: #FFFFFF;
    padding: 24rpx;
    box-sizing: border-box;

    .hearder {
        text-align: center;
        padding: 32rpx;
        box-sizing: border-box;

        .hearderNum {
            .totalMoneyIcon {
                font-size: 28rpx;
            }

            .moneyNumber {
                font-size: 88rpx;
            }
        }

        .hearderText {
            color: #666666;
            font-size: 28rpx;
            margin: 16rpx 0rpx;
        }

        .viewDetails {
            color: var(--primary-color);
            font-size: 28rpx;
        }
    }

    .payStyle {
        .payStyleTitle {
            font-size: 32rpx;
            padding: 20rpx 20rpx 0rpx 25rpx;
            margin-bottom: 36rpx;
        }

        :deep(.payStyleContent) {
            .van-cell__title {
                margin-left: 24rpx;
                font-size: 28rpx;
                color: #333333;
            }

            .van-cell__label {
                font-size: 24rpx !important;
            }

            .van-icon--image {
                width: 40rpx;
                height: 40rpx;

            }

        }
    }

    .popupTitle {
        font-size: 32rpx;
        height: 80rpx;
        line-height: 80rpx;
        text-align: center;
        font-weight: 600;
    }

    .button {
        position: fixed;
        bottom: 0rpx;
        left: 0rpx;
        width: 100%;
        padding: 20rpx;
        box-sizing: border-box
    }

    // 提示弹窗
    .hintPopup {
        height: 432rpx;
        padding: 20rpx;
        box-sizing: border-box;

        .hintText {
            font-size: 32rpx;
            line-height: 56rpx;
            padding: 64rpx;
            height: calc(100% - 80rpx - 112rpx - 96rpx);
        }
    }

    .payDetailPopup {
        min-height: 656rpx;
        padding: 20rpx;
        padding-bottom: 80rpx;
        box-sizing: border-box;

        .payDetailBox {
            .goodsDetail {
                .goodsDetailItem {
                    padding: 32rpx 0rpx;
                    border-bottom: 1rpx solid #EEEEEE;

                    // 除去最后一个都加上边框
                    &:last-child {
                        border-bottom: none;
                    }

                    .GoodsTitle {
                        font-size: 28rpx;
                        font-weight: 500;
                        margin-bottom: 32rpx;
                    }

                    .GoodsInfo {
                        display: flex;
                        justify-content: space-between;

                        .GoodsInfoTitle {
                            font-size: 28rpx;
                            color: #666666;
                            font-weight: 400;

                        }

                        .GoodsInfoTitleMoney {
                            font-weight: 500;

                            font-size: 28rpx;
                            color: #666666;
                        }
                    }
                }

            }
        }

        .freight {
            display: flex;
            justify-content: space-between;
            padding: 32rpx 0rpx;
            border-top: 1rpx solid #EEEEEE;

            .freightTitle {
                font-size: 28rpx;
            }

            .freightMoney {
                font-size: 28rpx;
                color: #666666;
            }
        }
    }

    .footer {
        position: fixed;
        bottom: 0rpx;
        left: 0rpx;
        width: 100%;
        padding: 20rpx;
        box-sizing: border-box;
    }
}
.noOrderInfo{
    height: 100vh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    .noOrderInfo-box{
        width: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        .tips{
            font-size: 32rpx;
            color: #333333;
            margin-bottom: 40rpx;
        }
    }
}



// 单选按钮
.radioIconCheck {
    width: 24rpx;
    height: 24rpx;
    border-radius: 50%;
    background-color: #ffffff !important;
    /* 边框颜色 */
    border: 1px solid var(--primary-color);
    text-align: center;
    position: relative;

    &::before {
        /* 将对号去掉 */
        content: '';
        display: inline-block;
        /*实心圆圈的大小*/
        width: 15rpx;
        height: 15rpx;
        /*将圆角设置成50%才是一个圆*/
        border-radius: 50%;
        /*圆圈颜色*/
        background-color: var(--primary-color);
        // 水平垂直居中
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);

    }
}

.radioIcon {
    width: 24rpx;
    height: 24rpx;
    border-radius: 50%;
    background-color: #ffffff !important;
    /* 边框颜色 */
    border: 1px solid #8d8d8d;
}

.dialog-contanier {
    padding: 16rpx 32rpx 48rpx 32rpx;

    .context {
        font-size: 28rpx;
        line-height: 44rpx;
        color: #666666;
        margin-bottom: 32rpx;
        text-align: center;
    }

    .dialog-button {
        ::v-deep button {
            width: 100%;
        }
    }
}
</style>