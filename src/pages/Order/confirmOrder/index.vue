<template>
	<view class="confirmOrder">
		<view class="shopperInfo" v-if="goodsData[0]?.isVirtual == 1">
			<view class="title">请完善订单信息</view>
			<van-cell-group :border="false">
				<van-field :value="defaultAddress.name" :border="false" placeholder="请填写联系人姓名" input-align="right"
					:maxlength="5" error-message-align="right" :error-message="(form_static && !defaultAddress.name) || (errors.name && defaultAddress.name)
						? ''
						: '请输入正确的联系人姓名'
						" @input="inputChange('name', $event)">
					<template #label>
						<span>
							联系人<span class="requiredIcon">*</span>
						</span>
					</template>
				</van-field>
				<van-field :value="defaultAddress.mobile" :border="false" placeholder="请填写联系人手机号码" input-align="right"
					:maxlength="11" error-message-align="right" :error-message="(form_static && !defaultAddress.mobile) || (errors.mobile && defaultAddress.mobile)
						? ''
						: '请输入正确的手机号码'
						" @input="inputChange('mobile', $event)">
					<template #label>
						<span>
							手机号<span class="requiredIcon">*</span>
						</span>
					</template>
				</van-field>
				<van-field :value="defaultAddress.csWxNickname" :border="false" placeholder="请填写联系人微信昵称"
					input-align="right" :maxlength="16" error-message-align="right" :error-message="(form_static && !defaultAddress.csWxNickname) || (errors.csWxNickname && defaultAddress.csWxNickname)
						? ''
						: '请输入正确的微信昵称'
						">
					<view slot="input" class="inputSlot">
						<input v-model="defaultAddress.csWxNickname" type="nickname" placeholder="请填写联系人微信昵称"
							@change="inputChange('csWxNickname', $event)" :maxlength="16" />
					</view>
					<template #label>
						<span>
							微信昵称<span class="requiredIcon">*</span>
						</span>
					</template>
				</van-field>

			</van-cell-group>
		</view>
		<view class="addAddress" v-else>
			<view v-if="!isDefaultAddress" class="addAddressBorder" @click="toAddAddressList"><van-icon
					name="plus" />&nbsp;&nbsp;添加收货地址</view>
			<view v-if="isDefaultAddress" class="defaultAddress" @click="toAddAddressList">
				<view class="img">
					<image :src=addressIcon mode="aspectFill" />
				</view>
				<view class="addressInfo">
					<view class="peopleInfo">
						<view class="peopleName">{{ defaultAddress.name }}</view>
						<view class="mobile">{{ defaultAddress.mobile }}</view>
					</view>
					<view class="areaInfo">{{ defaultAddress.province + defaultAddress.cityName + defaultAddress.area +
						defaultAddress.town + defaultAddress.address }}</view>
				</view>
				<view class="leftIcon"><van-icon name="arrow" /></view>
			</view>
		</view>
		<view class="goodsInfo">
			<view class="goodsInfoTitle">商品</view>
			<view class="goodsItem" v-for="( item, index ) in goodsData" :key="index">
				<view class="goodsImg">
					<image :src="item.path" mode="aspectFill" />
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
						<view class="goodsNumber"><van-icon name="cross" />{{ item.count }}</view>
					</view>
				</view>
			</view>
		</view>
		<view class="recipeInfo" v-if="!!presId">
			<view class="closeRecipeInfo" v-if="isShowrecipeInfo" @click="isShowrecipeInfo = false">
				展开处方单信息<van-icon name="arrow-down" />
			</view>
			<view class="recipeInfoMessage" v-else>
				<preMessage :datailData=datailData></preMessage>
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
	</view>
</template>

<script lang="ts" setup>
import { reactive, ref } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import addressIcon from '@/static/images/user/addressIcon.png';
import { AddressTypeEnum } from "@/enum/userTypeEnum";
import { isEmpty, isUnDef } from "@/utils/isUtils";
import { CreateOrder, GetRequestNo } from "@/services/api/payment";
import { placeCreateOrder } from "@/services/api/placeOrder"
import preMessage from "@/pages/Order/components/preMessage.vue"
import { GetPresctiptDetail } from '@/services/api/prescription';
import { navigateTo, redirectTo } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';
import { GoodsType } from "@/enum/goodsTypeEnum";
import { useSubscribeMessage } from "@/hooks";
import { systemConfigEnum } from "@/enum/systemConfigEnum"
const { subscribeMessage } = useSubscribeMessage()
import { IntegralCreateOrder } from "@/services/api/integralStore"
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import cartLogo from "@/static/images/cart/logo.png";
const form_static = ref<boolean>(true);
// 输入框校验
const validationRules = {
	mobile: /^1[3456789]\d{9}$/,
	name: /^[\u4E00-\u9FA5a-zA-Z\d]{1,18}$/,
};
const inputChange = (key: string | number, e: { detail: any }) => {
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
// 错误信息
const errors = {
	name: true,
	mobile: true,
	csWxNickname: true
};

onLoad((e) => {

	const params = JSON.parse(decodeURIComponent(e.orderInfo))
	// console.log(params, 'params+++' ,e);
	placeOrder.value = e.placeOrder;

	if (!!params.customerAddressDTO) {
		Object.assign(defaultAddress, params.customerAddressDTO)
		isDefaultAddress.value = true
	} else {
		isDefaultAddress.value = false
	}

	isIntegral.value = e.isIntegral == '1'
	goodsData.value = params.cartItemDTOList
	money.value = params.money
	goodsAmount.value = params.goodsAmount
	totalPoints.value = params.totalPoints
	shippingFee.value = params.shippingFee
	returnPoints.value = params?.returnPoints
	requestNo.value = params['request-no']
	presId.value = !!params.presId && params.presId
	GetPresctiptDetailFn()
	uni.$on('getAddress', (data) => {
		const addressInfo = data
		delete addressInfo.createTime
		delete addressInfo.updateTime
		Object.assign(defaultAddress, addressInfo)
		isDefaultAddress.value = true
	})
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
// 计算商品总数
// const goodsTotalFn = () => {
// 	return goodsData.value.reduce((total, item) => {
// 		return total + item.count
// 	}, 0)
// }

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
	"csWxNickname": '',
	"type": 0				// 1:虚拟订单 2:非虚拟订单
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
// 获取处方单详情
const GetPresctiptDetailFn = () => {
	if (!presId.value) return
	GetPresctiptDetail(presId.value).then((res) => {
		datailData.value = res
	})
}

const payFn = async () => {

	if (goodsData.value[0]?.isVirtual == 1) {
		if (!defaultAddress.name || !defaultAddress.csWxNickname || !defaultAddress.mobile) {
			form_static.value = false;
			await uni.showToast({ title: `请完善订单信息`, mask: true, icon: "none", });
			return;
		}
		if (!errors.csWxNickname || !errors.mobile || !errors.name) {
			await uni.showToast({ title: `请输入正确的基本信息`, mask: true, icon: "none", });
			return;
		}
	} else {
		if (!isDefaultAddress.value) {
			uni.showToast({ title: '请设置收货地址', icon: 'none' })
			return
		}
	}
	const createOrderData = {
		cartItemVOList: goodsData.value,
		customerAddressVO: defaultAddress,
		money: money.value,
		payType: 1,
		...(presId.value ? { presId: presId.value } : {})
	}
	reuseNum.value = 0
	uni.showLoading({ mask: true })
	// 判断是否是代下单
	if (placeOrder.value == '1') {
		createPlaceOrder(createOrderData)
	} else {
		if (isIntegral.value) {
			integralGoodsOrder({
				pointSpecId: goodsData.value[0].pointSpecId,
				...createOrderData
			})
		} else {
			memberCreateOrder(createOrderData)
		}
	}

}

// 会员创建订单
const memberCreateOrder = (createOrderData) => {
	CreateOrder(createOrderData, requestNo.value).then((res) => {
		if (goodsData.value[0]?.isVirtual == 1) {
			redirectTo({
				url: RouteName.Pay,
				props: { orderCode: res }
			})
			return
		}
		subscribeMessage([{ type: systemConfigEnum.orderShipping, boundId: res }]).finally(() => {
			uni.hideLoading()
			// 跳转到收银台页面	
			redirectTo({
				url: RouteName.Pay,
				props: { orderCode: res }
			})
		})
		// 支付
		// paymentFn(res.response, res.orderCode)
	}).catch((err) => { isTwo409(err) })
}
// 代下单创建订单
const createPlaceOrder = (createOrderData) => {
	placeCreateOrder(createOrderData, requestNo.value).then(res => {
		uni.hideLoading()
		redirectTo({
			url: RouteName.OrderAgentResult,
			props: { orderCode: res, }
		})
	}).catch(err => {
		isTwo409(err)
	})
}
// 积分商品订单
const integralGoodsOrder = (createOrderData) => {
	IntegralCreateOrder(createOrderData, requestNo.value).then(res => {
		subscribeMessage([{ type: systemConfigEnum.orderShipping, boundId: res.code }]).finally(() => {
			uni.hideLoading()
			redirectTo({
				url: res.payType == 4 ? RouteName.OrderDetail : RouteName.Pay,
				props: {
					orderCode: res.code,
					isIntegral: GoodsExistIntegralEnum.Exist
				}
			})
		})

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
		const text = err || err.data?.message || '获取预支付信息失败'
		uni.showToast({ title: text, icon: 'none' })
	}
}

// 重新获取请求单号
const GetRequestNoFn = () => {
	GetRequestNo().then((res) => {
		requestNo.value = res
		payFn()
	})
}

// 跳转到地址列表页面
const toAddAddressList = () => {
	if (isDefaultAddress.value) {
		navigateTo({
			url: RouteName.UserAddress,
			props: {
				type: AddressTypeEnum.orderAdd,
				placeOrder: placeOrder.value
			}
		})
	} else {
		navigateTo({
			url: RouteName.UserAddressEdit,
			props: {
				type: AddressTypeEnum.orderAdd,
				placeOrder: placeOrder.value
			}
		})
	}

}

</script>

<style>
page {
	background: #F8F8F8;
}
</style>
<style lang="scss">
.confirmOrder {
	padding: 24rpx;
	padding-bottom: 140rpx;
	box-sizing: border-box;

	@mixin boxGeneral() {
		border-radius: 8px;
		background-color: #fff;
		margin-bottom: 10px;
		box-sizing: border-box;
		padding: 12px;

		.title {
			font-size: 16px;
			font-weight: 600;
			margin-bottom: 10px;
		}
	}

	.shopperInfo {
		@include boxGeneral();

		.inputSlot {
			width: 100%;
		}

		:deep(.van-cell) {
			padding: 10px 0px;
		}

		.requiredIcon {
			color: red;
		}
	}

	.addAddress {
		@include boxGeneral();

		.addAddressBorder {
			height: 120rpx;
			// 虚线
			border-radius: 10rpx;
			border: 1rpx dashed var(--primary-color);
			display: flex;
			justify-content: center;
			align-items: center;
			width: 100%;
			color: var(--primary-color);
		}

		.defaultAddress {
			display: grid;
			grid-template-columns: 100rpx 1fr 32rpx;
			align-items: center;

			.img {
				width: 100rpx;
				height: 100rpx;

				image {
					width: 100%;
					height: 100%;
				}
			}

			.addressInfo {
				flex: 1;
				margin-left: 20rpx;

				.peopleInfo {
					font-size: 30rpx;
					display: flex;
					align-items: center;

					.peopleName {
						max-width: 300rpx;
						// 禁止换行溢出隐藏
						white-space: nowrap;
						overflow: hidden;
						text-overflow: ellipsis;
					}

					.mobile {
						margin-left: 20rpx;
					}
				}

				.areaInfo {
					word-break: break-all;
					font-size: 26rpx;
					color: #666666;
					margin-top: 10rpx;
					overflow: hidden;
					text-overflow: ellipsis;
					display: -webkit-box;
					-webkit-line-clamp: 2;
					-webkit-box-orient: vertical;

				}
			}

			.leftIcon {
				width: 32rpx;
				height: 32rpx;

				image {
					width: 100%;
					height: 100%;
				}
			}
		}
	}

	.goodsInfo {
		@include boxGeneral();
		margin-bottom: 20rpx;

		.goodsInfoTitle {
			font-size: 32rpx;
			font-weight: 600;
			margin-bottom: 20rpx;
		}

		.goodsItem {
			display: flex;
			justify-content: space-between;
			padding: 20rpx 0;

			.goodsImg {
				width: 128rpx;
				height: 128rpx;
				flex-shrink: 0;

				image {
					width: 100%;
					height: 100%;
				}
			}

			.goodsItemInfo {
				min-height: 128rpx !important;
				flex: 1;
				display: flex;
				flex-direction: column;
				justify-content: space-between;
				margin-left: 20rpx;

				.goodsName {
					font-size: 26rpx;
					color: #000;
					font-weight: 500;
					word-break: break-all;
					// 文本最多两行溢出显示省略号
					display: -webkit-box;
					-webkit-line-clamp: 2;
					-webkit-box-orient: vertical;
					overflow: hidden;

				}

				.goodsSku {
					font-size: 24rpx;
					color: #999999;
				}

				.priceAndNum {
					display: flex;
					justify-content: space-between;
					margin-top: 12rpx;
				}

				.goodsPrice {
					color: var(--primary-color);

					.priceNumber {
						font-size: 36rpx;
					}
				}

				.goodsPrice-Integral {
					.integralNum {
						font-size: 36rpx;
					}

					.integralText {
						font-size: 28rpx;
					}
				}

				.goodsNumber {
					font-size: 32rpx;
					color: #666666;
				}
			}


		}

		// 除去最后一个都加上border
		.goodsItem:not(:last-child) {
			border-bottom: 1rpx solid #E5E5E5;
		}
	}

	.recipeInfo {
		border-radius: 16rpx;
		box-sizing: border-box;
		margin-bottom: 20rpx;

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

	.priceInfo {
		background: #fff;
		padding: 16rpx 24rpx;
		border-radius: 16rpx;
		box-sizing: border-box;
		margin-bottom: 20rpx;

		.priceBox {
			border-bottom: 1px solid #EEEEEE;

			.priceItem {
				display: flex;
				justify-content: space-between;
				align-items: center;
				padding: 16rpx 0;

				.priceItemTitle {
					font-size: 28rpx;
				}

				.priceItemMoney {
					color: var(--primary-color);

					.moneyNumber {
						font-size: 28rpx;
					}
				}
			}
		}

		.totalPrice {
			display: flex;
			justify-content: flex-end;
			align-items: flex-end;
			padding: 16rpx 0;

			.priceItemMoney {
				color: var(--primary-color);
			}

			.totalPriceTitle {
				font-size: 28rpx;
			}

			.moneyNumber {
				font-size: 36rpx;
				color: var(--primary-color);
			}

		}

	}

	.returnPoints {
		background: #fff;
		padding: 24rpx;
		border-radius: 16rpx;
		color: #666666;
		font-size: 28rpx;
	}

	.footer {
		position: fixed;
		padding: 20rpx 20rpx 60rpx 20rpx;
		box-sizing: border-box;
		left: 0;
		bottom: 0;
		width: 100%;
		height: 140rpx;
		background: #fff;
		z-index: 999;
		display: flex;
		align-items: center;
		justify-content: space-between;

		.footerLeft {
			display: flex;
			align-items: center;
		}

		.totalText {
			margin-left: 20rpx;
			height: 30rpx;
			font-size: 26rpx;
			color: #666666;
		}

		.totalMoney {

			.moneyNumber {
				color: var(--primary-color);
				font-weight: 500;
				font-size: 52rpx;
			}
		}

		.payBtn {
			// 占满flex剩余空间
			flex: 1;
			height: 80rpx;
			margin-left: 20rpx;
		}
	}

	.integralNum {
		font-size: 36rpx;
	}

	.integralText {
		font-size: 28rpx;
	}

	// ￥符号
	.totalMoneyIcon {
		color: var(--primary-color);
		font-size: 24rpx;
	}

	// ￥符号小
	.totalMoneyIconS {
		color: var(--primary-color);
		font-size: 20rpx;
	}

	.totalMoneyIconM {
		color: var(--primary-color);
		font-size: 28rpx;
	}

	// c-gray
	.cGray {
		color: #666666;
	}

}
</style>
