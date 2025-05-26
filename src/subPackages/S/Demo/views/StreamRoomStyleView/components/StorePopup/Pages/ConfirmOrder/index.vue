<template>
    <JLoadingWrapper :show="isLoading">
        <view class="confirmOrder">
            <view class="shopperInfo" v-if="goodsData[0]?.isVirtual == 1">
                <view class="title">请完善订单信息</view>
                <van-cell-group :border="false">
                    <van-field v-model="defaultAddress.name" :border="false" placeholder="请填写联系人姓名" input-align="right"
                        :maxlength="5" error-message-align="right" :error-message="(form_static && !defaultAddress.name) || (errors.name && defaultAddress.name)
                            ? ''
                            : '请输入正确的联系人姓名'
                            " @update:model-value="inputChange('name', $event)">
                        <template #label>
                            <text>
                                联系人<text class="requiredIcon">*</text>
                            </text>
                        </template>
                    </van-field>
                    <van-field v-model="defaultAddress.mobile" :border="false" placeholder="请填写联系人手机号码" :maxlength="11"
                        input-align="right" error-message-align="right" :error-message="(form_static && !defaultAddress.mobile) || (errors.mobile && defaultAddress.mobile)
                            ? ''
                            : '请输入正确的手机号码'
                            " @update:model-value="inputChange('mobile', $event)">
                        <template #label>
                            <text>
                                手机号<text class="requiredIcon">*</text>
                            </text>
                        </template>
                    </van-field>
                    <van-field v-model="defaultAddress.csWxNickname" :border="false" placeholder="请填写联系人微信昵称"
                        :maxlength="16" input-align="right" error-message-align="right" :error-message="(form_static && !defaultAddress.csWxNickname) || (errors.csWxNickname && defaultAddress.csWxNickname)
                            ? ''
                            : '请输入正确的微信昵称'
                            " @update:model-value="inputChange('csWxNickname', $event)">
                        <template #label>
                            <text>
                                微信昵称<text class="requiredIcon">*</text>
                            </text>
                        </template>
                    </van-field>
                </van-cell-group>
            </view>
            <view class="addAddress" v-else>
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
                                <van-stepper v-model="item.count" min="1" :disable-input="true" :max="item.upper"
                                    @change="goodsCountChange" v-if="!isIntegral" />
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

            <!-- <van-dialog v-model:show="showDialog" teleport="body">
				<view class="dialogContainer">
					<view class="closeIcon" @click="backLast"> <van-icon name="close" size="20px" color="#999999" />
					</view>
					<view class="dialogText">下单成功，将打开收银台界面付款</view>
				</view>

				<template #footer>
					<view class="btnContainer">
						<wx-open-launch-weapp v-if="mallAppidRef && initJSSDKFlagRef" :appid="mallAppidRef"
							:env-version="memberCenterSystemSystemVarReactive.isOpenMallRelease ? 'release' : 'trial'"
							:path="'pages/Pay/index?isLiveStream=1&orderCode=' + orderCode"
							style="border-radius: 30px;width: 126px;border: 1px solid #FF4D00">
							<view is='vue:script' type="text/wxtag-template">
								<view style="height: 40px;line-height: 40px;text-align: center;color: #FF4D00">
									前往收银台
								</view>
							</view>
						</wx-open-launch-weapp>
						<view @click="getPayMentType" style="box-sizing: border-box;height: 40px;line-height: 40px;background: linear-gradient(90deg, #FF8A00 0%, #FF4D00 100%);border-radius: 20px;text-align: center;color: white;
							width: 126px;">
							我已支付
						</view>
					</view>
				</template>
			</van-dialog> -->
        </view>
    </JLoadingWrapper>
    <!-- <confirmOrder :pageParams="pageParams" :courseInfo="{courseId,title:courseTitle}" @changeParams="" ></confirmOrder> -->
</template>

<script setup lang="ts">
import { onMounted, reactive, ref, watch, computed } from "vue";
import useCommon from "@/hooks/useCommon";
import { AddressTypeEnum } from '@/enum/userTypeEnum'
import addressIcon from '@/static/images/cart/addressIcon.png';
import { CreateOrder, GetRequestNo, GetOrderAmount, QueryOrderPayment, CreatePointOrder } from "@/services/api/S/confirmOrder";
import { GetPresctiptDetail } from '@/services/api/S/confirmOrder';
import { GoodsType, PayTypeEnum, PayStatusEnum } from "./type";
import JLoadingWrapper from "@/subPackages/S/components/JLoadingWrapper/index.vue"
const isLoading = ref(false);
import { useUserStoreWithoutSetup } from "@/stores/S/user";
const userStore = useUserStoreWithoutSetup();
import type { PageNums } from "../../types";
import { StorePageEnum, GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
// import UserPayment from "../hooks/payment"
// const { paymentFn, getPayStatusFn, WXPayFn, WXPayIntegralFn, payStatus, isPendingStatus, isInquireEnd, reuseNum, showStatusPopup, showPayFailPopup } = UserPayment(emits);
const { jumpToUrl, redirectToUrl } = useCommon()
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
const inputChange = (key: string | number, e: string) => {
    defaultAddress[key] = e;
    // 存在空格再次赋值清空格触发视图更新
    if (defaultAddress[key].indexOf(" ") != -1)
        defaultAddress[key] = defaultAddress[key].replace(/\s+/g, "");
    // 校验各信息是否有无
    if (validationRules[key]) {
        errors[key] = validationRules[key].test(defaultAddress[key]);
    }
};
const getPayMentType = () => {
    isLoading.value = true
    QueryOrderPayment({ orderCode: orderCode.value, payType: 1 }).then((res) => {
        if (res.state == "SUCCESS") {
            showDialog.value = false
            emits('closePopup')
        } else {
            uni.showToast({
                title: '未支付，请先支付',
                icon: 'none'
            })
        }
    }).catch((err) => {
        console.log(err);
    }).finally(() => {
        isLoading.value = false
    })

}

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
                uni.showToast({
                    title: res.errMsg,
                    icon: 'none'
                })
            }
            goodsData.value = res.cartItemDTOList;
            Object.assign(cacheParameters.value.orderInfo, res)
            money.value = res.money;
            returnPoints.value = res.returnPoints;
            goodsAmount.value = res.goodsAmount;
            shippingFee.value = res.shippingFee;
        }).catch(err => {
            uni.showToast({
                title: err,
                icon: 'none'
            })
        }).finally(() => {
            isLoading.value = false
        })
    }, 300)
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
const goodsData = ref<any>([])		// 商品数据
const money = ref<number>(0)		// 订单总金额
const goodsAmount = ref<number>(0)		// 商品总金额
const shippingFee = ref<number>(0)		// 运费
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
        Object.assign(defaultAddress, params.customerAddressDTO)
        isDefaultAddress.value = true
    } else {
        isDefaultAddress.value = false
    }
    if (!defaultAddress.mobile && !userStore.userInfo.mobile?.includes("*")) defaultAddress.mobile = userStore.userInfo.mobile;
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
    } else {
        if (!isDefaultAddress.value) {
            uni.showToast({
                title: '请设置收货地址',
                icon: 'none',
            })
            return
        }
    }
    const createOrderData = {
        cartItemVOList: goodsData.value,
        customerAddressVO: defaultAddress,
        money: money.value,
        payType: 2,
        ...(presId.value ? { presId: presId.value } : {}),
        sgCourseEntityVO: courseInfo.value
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
        // 跳转到收银台页面	
        redirectToUrl('Pay', { orderCode: res })
        uni.hideLoading()
    }).catch((err) => { isTwo409(err) })
}
// 代下单创建订单
const createPlaceOrder = (createOrderData) => { }
// 积分商品订单
const integralGoodsOrder = (createOrderData) => {
    CreatePointOrder(createOrderData, requestNo.value).then(res => {
        const url = res.payType == 4 ? 'OrderDetail' : 'Pay'
        redirectToUrl(url, { orderCode: res.code, isIntegral: GoodsExistIntegralEnum.Exist })
        uni.hideLoading()

    }).catch(err => {
        isTwo409(err)
    })
}

// 重复两次才报错
const isTwo409 = (err) => {
    // 重复两次就提示错误
    if (err.data?.code === "409") {
        if (reuseNum.value < 1) {
            reuseNum.value++
            GetRequestNoFn()
        } else {
            uni.showToast({ title: err.data.message, icon: 'none' })
            reuseNum.value = 0
        }
    } else {
        const text = `获取预支付信息失败:${err}`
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

// 跳转到地址列表页面
const toAddAddressList = () => {
    console.log('toAddAddressList');
    emits('pushRouteStock', StorePageEnum.CONFIRMORDER);
    if (isDefaultAddress.value) {
        console.log(1);
        emits('changeParams', StorePageEnum.ADDRESSLIST, { type: AddressTypeEnum.orderAdd, confirmParams: cacheParameters.value });
        emits('update:curPage', StorePageEnum.ADDRESSLIST);
    } else {
        console.log(2);
        emits('changeParams', StorePageEnum.EDITADDRESS, { type: AddressTypeEnum.orderAdd, confirmParams: cacheParameters.value });
        emits('update:curPage', StorePageEnum.EDITADDRESS);
    }
}

</script>
<style scoped lang="scss">
@import "./css/confirmOrder.scss";
</style>