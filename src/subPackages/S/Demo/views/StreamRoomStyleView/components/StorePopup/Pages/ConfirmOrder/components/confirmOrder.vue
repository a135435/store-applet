<template>
	<JLoadingWrapper :show="isLoading || isPendingStatus">
		<div class="confirmOrder">
			<div class="shopperInfo" v-if="goodsData[0]?.isVirtual == 1">
				<div class="title">请完善订单信息</div>
				<van-cell-group :border="false">
					<van-field v-model="defaultAddress.name" :border="false" placeholder="请填写联系人姓名" input-align="right"
						:maxlength="5" error-message-align="right" :error-message="(form_static && !defaultAddress.name) || (errors.name && defaultAddress.name)
							? ''
							: '请输入正确的联系人姓名'
							" @update:model-value="inputChange('name', $event)">
						<template #label>
							<span>
								联系人<span class="requiredIcon">*</span>
							</span>
						</template>
					</van-field>
					<van-field v-model="defaultAddress.mobile" :border="false" placeholder="请填写联系人手机号码" :maxlength="11"
						input-align="right" error-message-align="right" :error-message="(form_static && !defaultAddress.mobile) || (errors.mobile && defaultAddress.mobile)
							? ''
							: '请输入正确的手机号码'
							" @update:model-value="inputChange('mobile', $event)">
						<template #label>
							<span>
								手机号<span class="requiredIcon">*</span>
							</span>
						</template>
					</van-field>
					<van-field v-model="defaultAddress.csWxNickname" :border="false" placeholder="请填写联系人微信昵称"
						:maxlength="16" input-align="right" error-message-align="right" :error-message="(form_static && !defaultAddress.csWxNickname) || (errors.csWxNickname && defaultAddress.csWxNickname)
							? ''
							: '请输入正确的微信昵称'
							" @update:model-value="inputChange('csWxNickname', $event)">
						<template #label>
							<span>
								微信昵称<span class="requiredIcon">*</span>
							</span>
						</template>
					</van-field>

				</van-cell-group>
			</div>
			<div class="addAddress" v-else>
				<div v-if="!isDefaultAddress" class="addAddressBorder" @click="toAddAddressList"><van-icon
						name="plus" />&nbsp;&nbsp;添加收货地址</div>
				<div v-if="isDefaultAddress" class="defaultAddress" @click="toAddAddressList">
					<div class="img">
						<img :src=addressIcon />
					</div>
					<div class="addressInfo">
						<div class="peopleInfo">
							<div class="peopleName">{{ defaultAddress.name }}</div>
							<div class="mobile">{{ defaultAddress.mobile }}</div>
						</div>
						<div class="areaInfo">{{ defaultAddress.province + defaultAddress.cityName + defaultAddress.area
							+
							defaultAddress.town + defaultAddress.address }}</div>
					</div>
					<div class="leftIcon"><van-icon name="arrow" /></div>
				</div>
			</div>

			<div class="goodsInfo">
				<div class="title">商品</div>
				<div class="goodsItem" v-for="( item, index ) in goodsData" :key="index">
					<div class="goodsImg">
						<img :src="item.path" />
					</div>
					<div class="goodsItemInfo">
						<div class="goodsName">{{ productStr(item) }}</div>
						<div class="goodsSku" v-if="item.type == 3 || isIntegral">{{ item.specName }}</div>
						<div class="priceAndNum">
							<div class="goodsPrice-Integral goodsPrice" v-if="isIntegral">
								<span class="integralNum">{{ item.exchangePoints }}<span class="integralText">积分</span>
								</span>
								<span class="addIcon" v-if="item.exchangePrice > 0">+</span>
								<span class="priceNumber" v-if="item.exchangePrice > 0"> <span
										class="totalMoneyIconM">￥</span>{{
											(item.exchangePrice / 100).toFixed(2) }}</span>
							</div>
							<div class="goodsPrice" v-else>
								<span class="totalMoneyIconS">￥</span>
								<span class="priceNumber">{{ getPriceOractivity(item) }}</span>
							</div>
							<div class="goodsNumber">
								<van-stepper v-model="item.count" min="1" :disable-input="true"
									:max="item.upper" @change="goodsCountChange" v-if="!isIntegral" />
								<div v-else ><van-icon name="cross" />{{ item.count }}</div>
							</div>
						</div>
					</div>
				</div>
			</div>
			<div class="recipeInfo" v-if="!!presId">
				<div class="closeRecipeInfo" v-if="isShowrecipeInfo" @click="isShowrecipeInfo = false">
					展开处方单信息<van-icon name="arrow-down" />
				</div>
				<div class="recipeInfoMessage" v-else>
					<!-- <preMessage :datailData=datailData></preMessage> -->
				</div>
			</div>
			<div class="priceInfo">
				<div class="priceBox">
					<div class="priceItem">
						<div class="priceItemTitle cGray">商品金额</div>
						<div class="priceItemMoney"><span class="totalMoneyIconS">￥</span><span class="moneyNumber">{{
							(goodsAmount / 100).toFixed(2) }}</span></div>
					</div>
					<div class="priceItem" v-if="isIntegral">
						<div class="priceItemTitle cGray">积分支付</div>
						<div class="priceItemMoney"><span class="moneyNumber">{{ totalPoints }}积分</span></div>
					</div>
					<div class="priceItem" v-if="!(goodsData[0]?.isVirtual == 1)">
						<div class="priceItemTitle cGray">快递费用</div>
						<div class="priceItemMoney"><span class="totalMoneyIconS">￥</span><span class="moneyNumber">{{
							(shippingFee / 100).toFixed(2) }}</span></div>
					</div>
				</div>
				<div class="totalPrice cGray">
					合计：<div class="priceItemMoney">
						<span class="integralNum" v-if="totalPoints > 0">{{ totalPoints }}<span
								class="integralText">积分</span></span>
						<span class="addIcon" v-if="totalPoints > 0 && money > 0">+</span>
						<span class="totalMoneyIconS" v-if="money > 0">￥</span>
						<span class="moneyNumber" v-if="money > 0">{{ (money / 100).toFixed(2) }}</span>
					</div>
				</div>
			</div>
			<div class="returnPoints" v-if="returnPoints > 0">
				订单完成后可获得{{ returnPoints }}积分
			</div>
			<div class="footer">
				<div class="footerLeft">
					<span class="totalText">需付款</span>
					<div class="totalMoney"><span class="totalMoneyIcon">￥</span> <span class="moneyNumber">{{ (money /
						100).toFixed(2) }}</span></div>
				</div>
				<div class="payBtn">
					<van-button type="primary" round block @click="payFn" :disabled="isWXDesktopEnv()" >{{ !isWXDesktopEnv() ? '提交订单' : '请在手机端下单' }}</van-button>
				</div>
			</div>

			<van-dialog v-model:show="showDialog" teleport="body">
				<div class="dialogContainer">
					<div class="closeIcon" @click="backLast"> <van-icon name="close" size="20px" color="#999999" />
					</div>
					<div class="dialogText">下单成功，将打开收银台界面付款</div>
				</div>

				<template #footer>
					<div class="btnContainer">
						<wx-open-launch-weapp v-if="mallAppidRef && initJSSDKFlagRef" :appid="mallAppidRef"
							:env-version="memberCenterSystemSystemVarReactive.isOpenMallRelease ? 'release' : 'trial'"
							:path="'pages/Pay/index?isLiveStream=1&orderCode=' + orderCode"
							style="border-radius: 30px;width: 126px;border: 1px solid #FF4D00">
							<div is='vue:script' type="text/wxtag-template">
								<div style="height: 40px;line-height: 40px;text-align: center;color: #FF4D00">
									前往收银台
								</div>
							</div>
						</wx-open-launch-weapp>
						<div @click="getPayMentType" style="box-sizing: border-box;height: 40px;line-height: 40px;background: linear-gradient(90deg, #FF8A00 0%, #FF4D00 100%);border-radius: 20px;text-align: center;color: white;
							width: 126px;">
							我已支付
						</div>
					</div>
				</template>
			</van-dialog>
		</div>
	</JLoadingWrapper>
	<payStatusPopup 
		v-model:showStatusPopup="isInquireEnd" 
		v-if="isInquireEnd" :paystatus="payStatus" 
		:isVirtualOrder="goodsData[0]?.isVirtual == 1" 
		:orderCode="orderCode" 
		@closePopup="emits('closePopup')" 
		:isIntegral="isIntegral" 
	></payStatusPopup>
	
</template>

<script lang="ts" setup>
import { onMounted, reactive, ref, watch } from "vue";
import addressIcon from '@/assets/image/examPromote/addressIcon.png';
import { CreateOrder, GetRequestNo, GetOrderAmount, QueryOrderPayment , CreatePointOrder } from "@/services/api/confirmOrder";
import { GetPresctiptDetail } from '@/services/api/confirmOrder';
import { GoodsType , PayTypeEnum , PayStatusEnum } from "../type";
import { getMallAppId } from "@/services/api/points";
import { useMemberCenterSystemVar } from "@/views/MemberCenter/hooks/useMemberCenterSystemVar";
const { memberCenterSystemSystemVarReactive } = useMemberCenterSystemVar();
import { createCacheStorage } from "@/utils/cache/storageCache";
import { CacheConfig } from "@/utils/cache/config";
import { wxSdkInit } from "@/utils/wxSDKUtils";
import { isIOSEnv } from "@/utils/isUtils";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
import { getJSSDKConfig } from "@/services/api/account";
import JLoadingWrapper from "@/components/JLoadingWrapper/index.vue"
import { useRoute } from "vue-router";
const route = useRoute();
import { isWXDesktopEnv } from '@/utils/envUtils';
import { useMessages } from "@/hooks/useMessage";
const message = useMessages()
const systemStore = useSystemStoreWithoutSetup();
const isLoading = ref(false);
import { useUserStoreWithoutSetup } from "@/stores/modules/user";
const userStore = useUserStoreWithoutSetup();
import type { PageNums } from "../../../types";
import { StorePageEnum, GoodsTypeEnum } from "@/enums/storeGoods";
import {AddressTypeEnum } from "../../AddressList/type";
import UserPayment from "../hooks/payment"
import payStatusPopup from "../../../components/payStatusPopup.vue"
import { getRedirectUrl , parseUrlParams } from "@/utils/http/urlUtils";
import { RoleTypeEnum } from '@/enums/role';
const emits = defineEmits<{
	'closePopup': [],
	'jumpBack': [],
	'pushRouteStock': [PageNums],
	'changeParams': [PageNums, any],
	'update:curPage': [any],
}>()
const {paymentFn,getPayStatusFn,WXPayFn,WXPayIntegralFn,payStatus,isPendingStatus , isInquireEnd , reuseNum , showStatusPopup , showPayFailPopup } = UserPayment(emits);

const initialTimestamp = ref(new Date().valueOf())
const form_static = ref<boolean>(true);
// 输入框校验
const validationRules = {
	mobile: /^1[3456789]\d{9}$/,
	name: /^[\u4E00-\u9FA5a-zA-Z\d]{1,18}$/,
};
const inputChange = (key: string | number, e:string) => {
	defaultAddress[key] = e;
	// 存在空格再次赋值清空格触发视图更新
	if (defaultAddress[key].indexOf(" ") != -1)
		defaultAddress[key] = defaultAddress[key].replace(/\s+/g, "");
	// 校验各信息是否有无
	if (validationRules[key]) {
		errors[key] = validationRules[key].test(defaultAddress[key]);
	}
};
// 错误信息
const errors = reactive({
	name: true,
	mobile: true,
	csWxNickname: true
})
onMounted(() => {
	getSDKParmas();
})
async function initJSSDK() {
	const _url = isIOSEnv() ? systemStore.entryUrl : `${window.location.origin}${route.fullPath}`
	try {
		const { signature, nonceStr, timestamp } = await getJSSDKConfig(_url)
		try {
			const stateCache = createCacheStorage(CacheConfig.State);
			const _stateInfo = stateCache.get();
			const JSSDK_Config_params = {
				debug: false,
				appId: _stateInfo.appId,
				timestamp, // 必填，生成签名的时间戳
				nonceStr, // 必填，生成签名的随机串
				signature,// 必填，签名
				jsApiList: [],
				openTagList: ['wx-open-launch-weapp']
			}
			try {
				try {
					await wxSdkInit(JSSDK_Config_params)
					return true
				}
				catch (err) {
					console.log('Init WeChat JSSDK error:', err);
					return false
				}
			}
			catch (err) {
				console.log('Init WeChat JSSDK error:', err);
				return false
			}
		}
		catch (err) {
			console.log('getJSSDKConfig:', err);
		}
	}
	catch (e) {

	}
}

const mallAppidRef = ref('');
const initJSSDKFlagRef = ref(false)
const getSDKParmas = async () => {
	mallAppidRef.value = await getMallAppId()
	initialTimestamp.value = new Date().valueOf();
	initJSSDKFlagRef.value = await initJSSDK()

}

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
		}
	}

interface Props {
	inheritAttrs:boolean,
	pageParams:PageParams,
	
	courseInfo?:{
		courseId:string,
    	title:string
	}
}

const getPayMentType = () => {
	isLoading.value = true
	QueryOrderPayment({ orderCode: orderCode.value, payType: 1 }).then((res) => {
		if (res.state == "SUCCESS") {
			showDialog.value = false
			emits('closePopup')
		} else {
			message.createMessageError('未支付，请先支付')
		}
	}).catch((err) => {
		console.log(err);
	}).finally(() => {
		isLoading.value = false
	})

}
const backLast = () => {
	emits('jumpBack')
}

const props = withDefaults(defineProps<Props>(), {
    inheritAttrs: false
})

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

const timer = ref(null)
const goodsCountChange = (value: string, detail: { name: string }) => {

	if (timer.value) clearTimeout(timer.value)
	timer.value = setTimeout(() => {
		isLoading.value = true
		GetOrderAmount({ cartItemVOList: goodsData.value }).then(res => {
			if (res.errMsg) {
				message.createMessageError(res.errMsg)
			}
			goodsData.value = res.cartItemDTOList;
			Object.assign(cacheParameters.value.orderInfo,res)
			money.value = res.money;
			returnPoints.value = res.returnPoints;
			goodsAmount.value = res.goodsAmount;
			shippingFee.value = res.shippingFee;
		}).catch(err => {
			message.createMessageError(err)
		}).finally(() => {
			isLoading.value = false
		})
	}, 300)
}

watch(()=>isInquireEnd.value,(newV)=>{
	// if (newV) emits('closePopup')
})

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
const goodsData = ref<any>([])		// 商品数据
const money = ref<number>(0)		// 订单总金额
const goodsAmount = ref<number>(0)		// 商品总金额
const shippingFee = ref<number>(0)		// 运费
const requestNo = ref<string>('')		// 请求单号
const isDefaultAddress = ref<boolean>(false)
const presId = ref<string>('')		// 处方id
// const reuseNum = ref<number>(0) 	// 重复请求次数
const placeOrder = ref<string | null>(null)   // 是否代下单
const datailData = ref<any>({})
const isIntegral = ref<boolean>(false)		// 是否积分商品
const totalPoints = ref<number>(0)			// 总积分
const returnPoints = ref<number>(0)			// 返还积分
const cacheParameters = ref<PageParams>({} as PageParams)
// 获取处方单详情
const GetPresctiptDetailFn = () => {
	if (!presId.value) return
	GetPresctiptDetail(presId.value).then((res) => {
		datailData.value = res
	})
}
watch(() => props.pageParams, (e) => {
	// const params = JSON.parse(decodeURIComponent(e.orderInfo))
	// 深copy
	cacheParameters.value = JSON.parse(JSON.stringify(e));
	const params = cacheParameters.value.orderInfo
	// console.log(cacheParameters.value,'+++++++++++++++++++++');
	
	placeOrder.value = cacheParameters.value.placeOrder
	if (!!params.customerAddressDTO) {
		Object.assign(defaultAddress, params.customerAddressDTO)
		isDefaultAddress.value = true
	} else {
		isDefaultAddress.value = false
	}
	if (!defaultAddress.mobile && !userStore.userInfo.mobile?.includes("*") ) defaultAddress.mobile = userStore.userInfo.mobile;
	if (!defaultAddress.csWxNickname) defaultAddress.csWxNickname = userStore.userInfo.name;
	isIntegral.value = cacheParameters.value.isIntegral == '1'
	goodsData.value = params.cartItemDTOList
	money.value = params.money
	goodsAmount.value = params.goodsAmount
	totalPoints.value = params.totalPoints
	shippingFee.value = params.shippingFee
	returnPoints.value = params?.returnPoints
	requestNo.value = params['request-no']
	presId.value = !!params.presId && params.presId
	GetPresctiptDetailFn()
}, { immediate: true })

const payFn = () => {
	if (goodsData.value[0]?.isVirtual == 1) {
		if (!defaultAddress.name || !defaultAddress.csWxNickname || !defaultAddress.mobile) {
			form_static.value = false;
			message.createMessageError(`请完善订单信息`)
			return;
		}
		if (!errors.csWxNickname || !errors.mobile || !errors.name) {
			message.createMessageError(`请输入正确的基本信息`)
			return;
		}
	} else {
		if (!isDefaultAddress.value) {
			message.createMessageError(`请设置收货地址`)

			return
		}
	}
	const createOrderData = {
		cartItemVOList: goodsData.value,
		customerAddressVO: defaultAddress,
		money: money.value,
		payType: 2,
		...(presId.value ? { presId: presId.value } : {}),
		sgCourseEntityVO:props.courseInfo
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

const showDialog = ref<boolean>(false);
const orderCode = ref('')
// 会员创建订单
const memberCreateOrder = (createOrderData) => {
	CreateOrder(createOrderData, requestNo.value).then((res) => {
		orderCode.value = res?.value || res
		// showDialog.value = true;
		isLoading.value = false;
		const backUrl = `${location.origin}${route.fullPath}&isFuyou=1&orderCode=${res?.value || res}&isVirtualOrder=${goodsData.value[0]?.isVirtual}`
		WXPayFn(orderCode.value ,res['request-no'],backUrl)
	}).catch((err) => {
		console.log(err,'ERERER');
		
		isTwo409(err)
	})
}
// 代下单创建订单
const createPlaceOrder = (createOrderData) => { }
// 积分商品订单
const integralGoodsOrder = (createOrderData) => {
	CreatePointOrder(createOrderData, requestNo.value).then(res=>{
		orderCode.value = res.code
		isLoading.value = false;

		if (res.payType == PayTypeEnum.PointPay) {
			showStatusPopup(res.code ,PayStatusEnum.SUCCESS)
		}else{
			const backUrl = `${location.origin}${route.fullPath}&isFuyou=1&orderCode=${res?.value || res}&isVirtualOrder=${goodsData.value[0]?.isVirtual}`
			WXPayIntegralFn(orderCode.value,res['request-no'],backUrl)
		}
	}).catch(err=>{
		console.log(err,'err');
		isTwo409(err)
		
	})
}

// 重复两次才报错
const isTwo409 = (err) => {
	// 重复两次就提示错误
	if (err?.includes('无幂等性') || err?.includes('已重复提交')) {
		if (reuseNum.value < 1) {
			reuseNum.value = reuseNum.value + 1
			GetRequestNoFn()
		} else {
			reuseNum.value = 0;
			message.createMessageError(`${err}`)
			isLoading.value = false
		}
	} else {
		const text = err || '获取预支付信息失败'
		// message.createMessageError(`${text}`)
		showPayFailPopup(text)
		isLoading.value = false
	}
}

// 重新获取请求单号
const GetRequestNoFn = () => {
	GetRequestNo().then((res) => {
		requestNo.value = res
		payFn()
	}).catch((err) => {
		message.createMessageError(`获取幂等性id失败${err}`)
	})
}

// 跳转到地址列表页面
const toAddAddressList = () => {
    emits('pushRouteStock', StorePageEnum.CONFIRMORDER);
	if (isDefaultAddress.value) {
		emits('changeParams', StorePageEnum.ADDRESSLIST , {type:AddressTypeEnum.orderAdd , confirmParams:cacheParameters.value});
    	emits('update:curPage', StorePageEnum.ADDRESSLIST);
	}else{
		emits('changeParams', StorePageEnum.EDITADDRESS , {type:AddressTypeEnum.orderAdd , confirmParams:cacheParameters.value});
    	emits('update:curPage', StorePageEnum.EDITADDRESS);
	}
}

</script>

<style>
page {
	background: #F8F8F8;
}
</style>
<style scoped lang="less">
@import "../css/confirmOrder.less";
</style>
