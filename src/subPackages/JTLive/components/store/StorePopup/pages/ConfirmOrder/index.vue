<!--
 * @module components/store/StorePopup/pages/ConfirmOrder
 * @description 确认订单组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间商品购买确认订单页面，提供完整的订单确认流程：
 * - 收货地址选择/填写（实体商品）
 * - 联系人信息填写（虚拟商品）
 * - 商品信息展示（含预售标识）
 * - 价格计算（商品金额+运费-优惠券）
 * - 积分支付（积分商品场景）
 * - 订单提交（会员订单/积分订单/代下单）
 *
 * @features
 * - 地址管理：默认地址展示、新增/选择地址跳转
 * - 联系人校验：虚拟商品需填写姓名/手机/微信昵称
 * - 优惠券选择：支持优惠券使用和自动推荐
 * - 商品数量调整：步进器修改数量并实时刷新金额
 * - 预售提示：预售商品显示预计发货时间
 * - 积分返还：订单完成后可获得积分提示
 * - 错误处理：配送不可达、请求幂等性处理
 *
 * @props
 * - pageParams: 订单参数（地址、商品列表、金额信息）
 * - courseId: 课程ID
 * - courseTplId: 课程模板ID
 * - courseTitle: 课程标题
 *
 * @emits
 * - closePopup: 关闭弹窗
 * - jumpBack: 返回上一页
 * - pushRouteStock: 页面历史栈操作
 * - changeParams: 页面参数变更
 * - update:curPage: 页面切换
 -->
<template>
    <JLoadingWrapper :show="isLoading" :retryTip="retryTip">
        <view class="confirmOrder">
            <view class="shopperInfo" v-if="goodsData[0]?.isVirtual == 1 && systemStore.getIsVirtualProductAddress">
                <view class="title">请完善订单信息</view>
                <van-cell-group :border="false">
                    <van-field :value="defaultAddress.name" :border="false" placeholder="请填写联系人姓名" input-align="right"
                        :maxlength="5" error-message-align="right" :error-message="(form_static && !defaultAddress.name) || (errors.name && defaultAddress.name)
                            ? ''
                            : '请输入正确的联系人姓名'
                            " @input="inputChange('name', $event)">
                        <template #label>
                            <text>
                                联系人<text class="requiredIcon">*</text>
                            </text>
                        </template>
                    </van-field>
                    <van-field :value="defaultAddress.mobile" :border="false" placeholder="请填写联系人手机号码" :maxlength="11"
                        input-align="right" error-message-align="right" :error-message="(form_static && !defaultAddress.mobile) || (errors.mobile && defaultAddress.mobile)
                            ? ''
                            : '请输入正确的手机号码'
                            " @input="inputChange('mobile', $event)">
                        <template #label>
                            <text>
                                手机号<text class="requiredIcon">*</text>
                            </text>
                        </template>
                    </van-field>
                    <van-field :value="defaultAddress.csWxNickname" :border="false" placeholder="请填写联系人微信昵称"
                        :maxlength="16" input-align="right" error-message-align="right" :error-message="(form_static && !defaultAddress.csWxNickname) || (errors.csWxNickname && defaultAddress.csWxNickname)
                            ? ''
                            : '请输入正确的微信昵称'
                            " @input="inputChange('csWxNickname', $event)">
                        <template #label>
                            <text>
                                微信昵称<text class="requiredIcon">*</text>
                            </text>
                        </template>
                    </van-field>
                </van-cell-group>
            </view>
            <view class="addAddress" v-if="goodsData[0]?.isVirtual != 1">
                <view v-if="!isDefaultAddress" class="addAddressBorder" @click="toAddAddressList"><van-icon
                        name="plus" />&nbsp;&nbsp;添加收货地址</view>
                <view v-if="isDefaultAddress" class="defaultAddress" @click="toAddAddressList">
                    <view class="img">
                        <image :src="addressIcon" mode="aspectFill"></image>
                    </view>
                    <view class="addressInfo">
                        <view class="peopleInfo">
                            <view class="peopleName">{{ defaultAddress.name }}</view>
                            <view class="mobile">{{ defaultAddress.mobile }}</view>
                        </view>
                        <view class="areaInfo">{{ defaultAddress.province + defaultAddress.cityName +
                            defaultAddress.area
                            +
                            defaultAddress.town + defaultAddress.address }}</view>
                    </view>
                    <view class="leftIcon"><van-icon name="arrow" /></view>
                </view>
            </view>

            <view class="goodsInfo">
                <view class="title">商品</view>
                <view class="goodsItem" v-for="(item, index) in goodsData" :key="index">
                    <view class="goodsImg">
                        <image :src="item.path" mode="aspectFill"></image>
												<view v-if="isPresale && isPresale == 1" class="goods-pre-sell-sign">
													<text style="color: white;font-size: 12px;line-height: 12px">预售</text>
												</view>
                    </view>
                    <view class="goodsItemInfo">
                        <view class="goodsName">{{ productStr(item) }}</view>
                        <view class="goodsSku" v-if="item.type == 3 || isIntegral">{{ item.specName }}</view>
                        <view class="priceAndNum">
                            <view class="goodsPrice-Integral goodsPrice" v-if="isIntegral">
                                <text class="integralNum">{{ item.exchangePoints }}<text class="integralText">积分</text>
                                </text>
                                <text class="addIcon" v-if="item.exchangePrice > 0">+</text>
                                <text class="priceNumber" v-if="item.exchangePrice > 0"> <text
                                        class="totalMoneyIconM">￥</text>{{
                                            (item.exchangePrice / 100).toFixed(2) }}</text>
                            </view>
                            <view class="goodsPrice" v-else>
                                <text class="totalMoneyIconS">￥</text>
                                <text class="priceNumber">{{ getPriceOractivity(item) }}</text>
                            </view>
                            <view class="goodsNumber">
                                <van-stepper :value="item.count" min="1" :disable-input="true" :max="item.upper"
                                    @change="goodsCountChange($event, item)" v-if="!isIntegral" />
                                <view v-else><van-icon name="cross" />{{ item.count }}</view>
                            </view>
                        </view>
                    </view>
                </view>
            </view>
            <view class="recipeInfo" v-if="!!presId">
                <view class="closeRecipeInfo" v-if="isShowrecipeInfo" @click="isShowrecipeInfo = false">
                    展开处方单信息<van-icon name="arrow-down" />
                </view>
                <view class="recipeInfoMessage" v-else>
                    <!-- <preMessage :datailData=datailData></preMessage> -->
                </view>
            </view>
            <view class="priceInfo">
                <view class="priceBox">
                    <view class="priceItem">
                        <view class="priceItemTitle cGray">商品金额</view>
                        <view class="priceItemMoney"><text class="totalMoneyIconS">￥</text><text class="moneyNumber">{{
                            (goodsAmount / 100).toFixed(2) }}</text></view>
                    </view>
                    <view class="priceItem" v-if="isIntegral">
                        <view class="priceItemTitle cGray">积分支付</view>
                        <view class="priceItemMoney"><text class="moneyNumber">{{ totalPoints }}积分</text></view>
                    </view>
                    <view class="priceItem" v-if="couponList?.length > 0" @click="showCouponUseDialog = true" >
                        <view class="priceItemTitle cGray">优惠券</view>
                        <view class="priceItemMoney" v-if="totalCouponPrice > 0" >-<text class="totalMoneyIconS">￥</text><text class="moneyNumber">{{
                            (totalCouponPrice / 100).toFixed(2) }}</text></view>
                        <view class="priceItemMoney" v-else>暂未使用优惠券</view>
                    </view>
                    <view class="priceItem" v-if="!(goodsData[0]?.isVirtual == 1)">
                        <view class="priceItemTitle cGray">快递费用</view>
                        <view class="priceItemMoney"><text class="totalMoneyIconS">￥</text><text class="moneyNumber">{{
                            (shippingFee / 100).toFixed(2) }}</text></view>
                    </view>
                </view>
                <view class="totalPrice cGray">
                    合计：<view class="priceItemMoney">
                        <text class="integralNum" v-if="totalPoints > 0">{{ totalPoints }}<text
                                class="integralText">积分</text></text>
                        <text class="addIcon" v-if="totalPoints > 0 && money > 0">+</text>
                        <text class="totalMoneyIconS" v-if="money > 0">￥</text>
                        <text class="moneyNumber" v-if="money > 0">{{ (money / 100).toFixed(2) }}</text>
                    </view>
                </view>
            </view>
            <view class="returnPoints" v-if="returnPoints > 0">
                订单完成后可获得{{ returnPoints }}积分
            </view>
            <!-- 商品订单提示（confirmOrderTipType: 1=系统预设 2=手动录入，默认优先，仅展示一条） -->
            <view class="goods-order-hint" v-if="orderTip">
                <text>提示：{{ orderTip }}</text>
            </view>
						<view v-if="isPresale && presaleDeliveryDate"  class="presell-hint">
							<text style="color: #FF8E1D;font-size: 14px">该订单包含预售商品, 预计{{presaleDeliveryDate.split(' ')?.[0]}}发货。</text>
						</view>
            <view class="footer">
                <view class="footerLeft">
                    <text class="totalText">需付款</text>
                    <view class="totalMoney"><text class="totalMoneyIcon">￥</text> <text class="moneyNumber">{{ (money /
                        100).toFixed(2) }}</text></view>
                </view>
                <view class="payBtn">
                    <van-button type="primary" round block @click="payFn">提交订单</van-button>
                </view>
            </view>
        </view>
    </JLoadingWrapper>
	<CouponUseDialog
		v-model:show="showCouponUseDialog"
		:goodsList="goodsData"
		:couponList="couponList"
		:bestCouponSignature="bestCouponSignature"
		:bestTipLocked="bestTipLocked"
		@confirm="couponConfirm"
	/>
	<ConsumeQuotaDialog
		v-model:show="showConsumeQuota"
		@contact="handleContactStaff"
	/>

    <!-- <UnableDeliver v-model:show="showUnableDeliver" :errList="errList" /> -->
</template>

<script setup lang="ts">
import { onMounted, reactive, ref, watch, computed } from "vue";
import useCommon from "@/hooks/useCommon";
import { AddressTypeEnum } from '@/enum/userTypeEnum'
import addressIcon from '@/static/images/cart/addressIcon.png';
import { CreateOrder, GetRequestNo, GetOrderAmount, QueryOrderPayment, CreatePointOrder,refreshOrder } from "@/services/api/S/confirmOrder";
import { sendOrderNotify } from "@/services/api/S/stream";
import { useLiveRoomPageContext } from "@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext";
import { getSoldOutStatus } from "@/subPackages/JTLive/services/api/product";
import { GetPresctiptDetail } from '@/services/api/S/confirmOrder';
import { GoodsType, PayTypeEnum, PayStatusEnum } from "./type";
import JLoadingWrapper from "@/components/JLoadingWrapper/index.vue"
import CouponUseDialog from "@/components/CouponUseDialog/index.vue"
import ConsumeQuotaDialog from "@/components/ConsumeQuotaDialog/index.vue"
import UnableDeliver from "@/subPackages/Order/components/UnableDeliver.vue"
import type { PageNums } from "../../types";
import { StorePageEnum, GoodsExistIntegralEnum, TipTypeEnum } from "@/enum/goodsTypeEnum";

import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
import { retryCountdownState } from "@/subPackages/JTLive/utils/retryCountdown";

import {
    retryOn429,
    RETRY_COUNTDOWN_SECONDS,
} from "@/subPackages/JTLive/utils/retryOn429";

const userStore = useUserStoreWithoutSetup();
const systemStore = useSystemStoreWithoutSetup();
const pageContext = useLiveRoomPageContext();

const isLoading = ref(false);

// 429 限流重试中（visible=true）时，把文案与剩余秒数传给 JLoadingWrapper 展示
const retryTip = computed<{ title: string; remainSeconds: number } | null>(() => {
	if (!retryCountdownState.visible) return null;
	return {
		title: retryCountdownState.title,
		remainSeconds: retryCountdownState.remainSeconds,
	}
});

const { jumpToUrl, redirectToUrl } = useCommon();
const showCouponUseDialog = ref<boolean>(false)

// 错误信息
const errors = reactive({
    name: true,
    mobile: true,
    csWxNickname: true
})
interface PageParams {
    placeOrder: string;				// 是否代下单
    isIntegral?: string;			// 是否积分商品
    orderInfo?: {
        orderInfo: any;					// 订单信息 包括地址信息
        customerAddressDTO: any			// 收货人信息
        cartItemDTOList: any				// 商品项
        money
        goodsAmount
        totalPoints
        shippingFee: number  			// 运费
        returnPoints: number 			// 返还积分
        presId,
        couponManageDTOList: any,    	// 优惠券
        totalCouponPrice: number,       // 优惠券总金额
        isPresale?: number
        presaleDeliveryDate?: string
    }
}

interface Props {
    pageParams: PageParams,
    courseId: string,
    courseTplId: string,
    courseTitle: string,
    curPage: StorePageEnum
}
const props = withDefaults(defineProps<Props>(), {
    pageParams: null,
    courseId: '',
    courseTplId: '',
    courseTitle: '',
    curPage: StorePageEnum.CONFIRMORDER
})
const emits = defineEmits<{
    'closePopup': [],
    'jumpBack': [],
    'pushRouteStock': [PageNums],
    'changeParams': [PageNums, any],
    'update:curPage': [any],
}>()
const courseInfo = computed(() => {
    return { courseId: props.courseId, title: props.courseTitle }
})
const form_static = ref<boolean>(true);
// 输入框校验
const validationRules = {
    mobile: /^1[3456789]\d{9}$/,
    name: /^[\u4E00-\u9FA5a-zA-Z\d]{1,18}$/,
};
const inputChange = (key: string | number, e: any) => {
	if (key == 'csWxNickname') {
		defaultAddress[key] = e.detail.value;
	} else {
		defaultAddress[key] = e.detail;

		// 存在空格再次赋值清空格触发视图更新
		if (e.detail.indexOf(" ") != -1) defaultAddress[key] = e.detail.replace(/\s+/g, "");
	}

	// 校验各信息是否有无
	if (validationRules[key]) {
		errors[key] = validationRules[key].test(defaultAddress[key]);
	}
};
// 商品名称拼接
const productStr = (item) => {
    let ansName = ''
    if (!item.productFrontName) {
        ansName = item.productName
    } else {
        if (item.type == GoodsType.OTC_DRUG) {
            ansName = `[${item.productFrontName}]${item.productName}${item.specName}`
        } else {
            ansName = item.productFrontName
        }
    }
    return ansName
}
// 计算价格或活动价格
const getPriceOractivity = (item) => {
    return item.priceType == 0 ? (item.price / 100).toFixed(2) : (item.activityPrice / 100).toFixed(2)
}

/**
 * 选择优惠券
 */
const couponConfirm = (cpnList: any[]) => {
    if (!bestTipLocked.value && buildCouponSignature(cpnList) !== bestCouponSignature.value) {
        bestTipLocked.value = true;
    }
    couponList.value = cpnList;
    handleRefreshOrder();
}

const timer = ref(null)
const goodsCountChange = ({ detail }, info) => {
    info.count = detail
    if (timer.value) clearTimeout(timer.value)
    timer.value = setTimeout(() => {
        isLoading.value = true
        handleRefreshOrder()
    }, 300)
}

const buildCouponSignature = (list: any[]) => {
	const selected = (list || []).filter((c) => c?.isSelector);
	const parts = selected.map((c) => String(c.customerCouponId ?? c.id ?? c.couponName ?? '')).sort();
	return parts.join('|');
}

// 默认地址
const defaultAddress = reactive({
    "name": "",
    "mobile": "",
    "companyId": "",
    "company": "",
    "provinceId": "",
    "province": "",
    "cityId": "",
    "cityName": "",
    "areaId": "",
    "area": "",
    "townId": "",
    "town": "",
    "address": "",
    "isDefault": 1,
    "id": "",
    "csWxNickname": ""
})
// 商品数据
const isShowrecipeInfo = ref<boolean>(true)
const goodsData = ref<any>([]) 		// 商品数据
const couponList = ref<any>([]) 		// 优惠券列表
const totalCouponPrice = ref<number>(0) 		// 优惠券使用列表
const bestCouponSignature = ref<string>('')
const bestTipLocked = ref<boolean>(false)
const money = ref<number>(0) 		// 订单总金额
const goodsAmount = ref<number>(0) 		// 商品总金额
const shippingFee = ref<number>(0) 		// 运费
const requestNo = ref<string>('')		// 请求单号
const isDefaultAddress = ref<boolean>(false)
const presId = ref<string>('')		// 处方id
const reuseNum = ref<number>(0) 	// 重复请求次数
const placeOrder = ref<string | null>(null)   // 是否代下单
const datailData = ref<any>({})
const isIntegral = ref<boolean>(false)		// 是否积分商品
const totalPoints = ref<number>(0)			// 总积分
const returnPoints = ref<number>(0)			// 返还积分
const cacheParameters = ref<PageParams>({} as PageParams)
const isPresale = ref<number>(0) // 是否有预售的商品
const presaleDeliveryDate = ref<string>(null) // 如果有预售的商品，则这个是预计发货时间

/** 系统预设的确认订单提示语（confirmOrderTipType=1 时使用，产品预设文案） */
const DEFAULT_ORDER_TIP = '本产品为保健食品，不能替代药物，不能代替药物治疗疾病，如有问题找医生。'

/**
 * 确认订单提示语（只展示一条）
 * - confirmOrderTipType=0（未选择）或 null：不参与展示
 * - 任意商品配置了系统预设（confirmOrderTipType=1）：优先展示预设文案
 * - 否则取第一个手动录入（confirmOrderTipType=2）且提示语非空的提示
 * - 均无有效配置：不展示
 */
const orderTip = computed<string | null>(() => {
    // 过滤出配置了提示语类型的商品（0/null 均视为未选择）
    const tipItems = goodsData.value.filter((item: any) =>
        item.confirmOrderTipType === TipTypeEnum.Default || item.confirmOrderTipType === TipTypeEnum.Custom
    )
    if (tipItems.length === 0) return null
    // 系统预设优先
    if (tipItems.some((item: any) => item.confirmOrderTipType === TipTypeEnum.Default)) {
        return DEFAULT_ORDER_TIP
    }
    // 否则取第一个手动录入且提示语非空的提示（空字符串视为未录入）
    const customItem = tipItems.find((item: any) => item.confirmOrderTipType === TipTypeEnum.Custom && item.confirmOrderTip)
    return customItem ? customItem.confirmOrderTip : null
})
// 获取处方单详情
const GetPresctiptDetailFn = () => {
    if (!presId.value) return
    GetPresctiptDetail(presId.value).then((res) => {
        datailData.value = res
    })
}
watch(() => props.pageParams, (e) => {
    // 深copy
    cacheParameters.value = JSON.parse(JSON.stringify(e));
    const params = cacheParameters.value.orderInfo

    placeOrder.value = cacheParameters.value.placeOrder
    if (!!params.customerAddressDTO) {
        Object.assign(defaultAddress, params.customerAddressDTO);
        isDefaultAddress.value = true
    } else {
        isDefaultAddress.value = false
    }
    if (!defaultAddress.mobile && !userStore.userInfo.mobile?.includes("*")) defaultAddress.mobile = userStore.userInfo.mobile;
    if (!defaultAddress.csWxNickname) defaultAddress.csWxNickname = userStore.userInfo.name;
    isIntegral.value = cacheParameters.value.isIntegral == '1'
    goodsData.value = params.cartItemDTOList
    couponList.value = params.couponManageDTOList
	bestCouponSignature.value = buildCouponSignature(couponList.value)
	bestTipLocked.value = false
	totalCouponPrice.value = params.totalCouponPrice || 0
    money.value = params.money
    goodsAmount.value = params.goodsAmount
    totalPoints.value = params.totalPoints
    shippingFee.value = params.shippingFee
    returnPoints.value = params?.returnPoints
    requestNo.value = params['request-no']
    presId.value = !!params.presId && params.presId
		isPresale.value = params?.isPresale
		presaleDeliveryDate.value = params?.presaleDeliveryDate
    GetPresctiptDetailFn()
}, { immediate: true })

const payFn = async () => {
    if (goodsData.value[0]?.isVirtual == 1  ) {
        if (systemStore.getIsVirtualProductAddress) {
            if (!defaultAddress.name || !defaultAddress.csWxNickname || !defaultAddress.mobile) {
                form_static.value = false;
                uni.showToast({
                    title: '请完善订单信息',
                    icon: 'none',
                })
                return;
            }
            if (!errors.csWxNickname || !errors.mobile || !errors.name) {
                uni.showToast({
                    title: '请输入正确的基本信息',
                    icon: 'none',
                })
                return;
            }
        }
    } else {
        if (!isDefaultAddress.value) {
            uni.showToast({
                title: '请设置收货地址',
                icon: 'none',
            })
            return
        }
    }
    // 普通商品下单前校验售罄/下架（积分商品不校验，走原流程）
    if (!isIntegral.value) {
        const firstGoods = goodsData.value[0]
        const productId = firstGoods?.productId || firstGoods?.id
        if (productId && props.courseTplId) {
            const buyable = await ensureGoodsBuyable(String(productId))
            if (!buyable) return
        }
    }
    const createOrderData = {
        cartItemVOList: goodsData.value,
        customerAddressVO: defaultAddress,
        money: money.value,
        payType: 2,
        ...(presId.value ? { presId: presId.value } : {}),
        sgCourseEntityVO: courseInfo.value,
        couponManageDTOList: couponList.value,
        // presVersionType:0
    }
    reuseNum.value = 0
    isLoading.value = true
    // 判断是否是代下单
    if (placeOrder.value == '1') {
        createPlaceOrder(createOrderData)
    } else {
        if (isIntegral.value) {
            integralGoodsOrder({
                pointSpecId: goodsData.value[0].pointSpecId,
                ...createOrderData,

            })
        } else {
            memberCreateOrder(createOrderData)
        }
    }
}

/**
 * 下单前请求 getSoldOutStatus 校验商品售罄/下架状态。
 * - 下架/售罄：toast 提示并回写全局状态（列表/详情/推荐），拦截下单。
 * - 接口异常：兜底不阻塞，允许继续走原下单流程。
 * @returns true 表示允许继续下单；false 表示应拦截。
 */
const ensureGoodsBuyable = async (productId: string): Promise<boolean> => {
    // isLoading.value = true
    uni.showLoading()
    try {
        const { isSoldOut, status } = await getSoldOutStatus({ courseId: props.courseTplId, productId })
        if (Number(status) === 0) {
            uni.showToast({ title: '商品已下架', icon: 'none' })
            pageContext.applyOrderGoodsStatus?.(productId, { isSoldOut, status })
            return false
        }
        if (Number(isSoldOut) === 0) {
            uni.showToast({ title: '商品已售罄', icon: 'none' })
            pageContext.applyOrderGoodsStatus?.(productId, { isSoldOut, status })
            return false
        }
        return true
    } catch {
        // 校验失败兜底不阻塞，走原下单流程
        return true
    } finally {
        // isLoading.value = false
        uni.hideLoading()
    }
}

const showDialog = ref<boolean>(false);
const orderCode = ref('')
// 支付页会根据 isLiveStream 区分直播订单与普通商城订单，缺失时不会生成直播订单记录。
const liveStreamRouteParams = {
    isLiveStream: 1,
}

/** 推送下单通知到直播间 */
function notifyOrderToLiveRoom() {
    const imGroupId = pageContext.liveCourseDetailReactive?.imGroupId
    if (!imGroupId) return
    const firstGoods = goodsData.value?.[0]
    let params = {
        amount: money.value,  // 分
        groupId: String(imGroupId),
        productId: firstGoods?.productId || firstGoods?.id || '',
        productImg: firstGoods?.path || '',
        productName: firstGoods?.productName || firstGoods?.productFrontName || '',
    }
    console.log('推送下单通知到直播间2 notifyOrderToLiveRoom', params)
    sendOrderNotify({
        data: params,
    }).catch(() => { /* 通知推送失败不影响下单主流程 */ })
}

function closePopupAndJumpToUrl(type: 'Pay' | 'OrderDetail', params: Record<string, any>) {
    emits('closePopup')
    jumpToUrl(type, params)
}
// 会员创建订单（429 限流自动重试，等待期展示倒计时遮罩）
const memberCreateOrder = async (createOrderData) => {
    try {
        const res = await retryOn429(() => CreateOrder(createOrderData, requestNo.value), {
            countdownSeconds: RETRY_COUNTDOWN_SECONDS,
        })
        notifyOrderToLiveRoom()
        // 跳转到收银台前先收起直播间下单半屏，避免支付完成返回直播间后仍然展开
        closePopupAndJumpToUrl('Pay', { orderCode: res, ...liveStreamRouteParams })
        isLoading.value = false
    } catch (err) {
        isTwo409(err)
        isLoading.value = false
    } finally {
        isLoading.value = false
    }
}
// 代下单创建订单
const createPlaceOrder = (createOrderData) => { }
// 积分商品订单
const integralGoodsOrder = (createOrderData) => {
    CreatePointOrder(createOrderData, requestNo.value).then(res => {
        notifyOrderToLiveRoom()
        const url = res.payType == 4 ? 'OrderDetail' : 'Pay'
        closePopupAndJumpToUrl(url, { orderCode: res.code, isIntegral: GoodsExistIntegralEnum.Exist, ...liveStreamRouteParams })
        isLoading.value = false
    }).catch(err => {
        isTwo409(err)
        isLoading.value = false
    })
}

const showUnableDeliver = ref(false)
const showConsumeQuota = ref(false)  // 消费上限弹窗
const errList = ref<string[]>([])
// 错误处理：配送不可达、请求幂等性冲突、其他错误
const isTwo409 = (err) => {
    console.log('isTwo409', err)
    let errorCode = err.data?.code +''
    let errorMessage = err.data?.message || err.data?.msg || err.errMsg || errorCode
    if(typeof err === 'string'){
        errorMessage = err
    }
    
    if (errorCode === "50012") {
        // 会员消费上限额度不足，弹窗提示
        isLoading.value = false
        showConsumeQuota.value = true
        return
    }
    if (errorCode === "50011") {
        // 配送不可达错误
        uni.showToast({
            title: errorMessage,
            icon: 'none'
        })
        errList.value = err.data.data
        showUnableDeliver.value = true
    } else if (errorCode === "409" || err === "该请求已重复提交") {
        // 幂等性冲突，重试一次
        if (reuseNum.value < 1) {
            reuseNum.value++
            GetRequestNoFn()
        } else {
            uni.showToast({ errorMessage, icon: 'none' })
            reuseNum.value = 0
        }
    } if (errorCode === "429") {
        // 当前下单人数较多，请稍后重试
        uni.showToast({
            title: errorMessage || '当前下单人数较多，请稍后重试',
            icon: 'none'
        })
       
    }else {
        // 其他错误
        const text = `获取预支付信息失败:${errorMessage}`
        uni.showToast({ title: text, icon: 'none' })
    }
}

// 重新获取请求单号
const GetRequestNoFn = () => {
    GetRequestNo().then((res) => {
        requestNo.value = res
        payFn()
    }).catch((err) => {
        uni.showToast({
            title: `获取幂等性id失败${err}`,
            icon: 'none',
        })
    })
}
const handleRefreshOrder = async () => {
    try {
        const params:any = {
            data:{
                customerAddressVO:defaultAddress,
                cartItemVOList:goodsData.value,
                couponManageDTOList:couponList.value
            }
        }
        const res = await refreshOrder(params)
        goodsData.value = res.cartItemDTOList;
        Object.assign(cacheParameters.value.orderInfo, res)
        money.value = res.money;
        returnPoints.value = res.returnPoints;
        goodsAmount.value = res.goodsAmount;
        shippingFee.value = res.shippingFee;
        couponList.value = res.couponManageDTOList || [];
        totalCouponPrice.value = res.totalCouponPrice;
    } catch (error) {
        uni.showToast({
            title: error,
            icon: 'none'
        })
    } finally {
        isLoading.value = false
    }
}
// 跳转到地址列表页面
const toAddAddressList = () => {
    emits('pushRouteStock', StorePageEnum.CONFIRMORDER);
    if (isDefaultAddress.value) {
        emits('changeParams', StorePageEnum.ADDRESSLIST, { type: AddressTypeEnum.orderAdd, confirmParams: cacheParameters.value });
        emits('update:curPage', StorePageEnum.ADDRESSLIST);
    } else {
        emits('changeParams', StorePageEnum.EDITADDRESS, { type: AddressTypeEnum.orderAdd, confirmParams: cacheParameters.value });
        emits('update:curPage', StorePageEnum.EDITADDRESS);
    }
}

/** 联系工作人员（关闭弹窗） */
const handleContactStaff = () => {
    showConsumeQuota.value = false
}
watch(() => defaultAddress.id, (newVal) => {
    if(newVal){
        handleRefreshOrder()
    }
},{
    immediate: true
})
</script>
<style scoped lang="scss">
@import "./css/confirmOrder.scss";
</style>
