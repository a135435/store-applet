import { ref, computed,watch } from "vue";
import type { Ref } from "vue";
import { storeToRefs } from "pinia";
import type { CartAddParams } from "@/services/api/product";
import { PrescriptionToEdit } from "@/services/api/prescription";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { userInfoStore } from "@/stores/modules/user";
import { filterSkuMin } from "@/utils/commonUtils";
import { useCommon } from "@/hooks";
import { placeNonPresConfirmOrder } from "@/services/api/placeOrder";
import {
	cartAdd,
	cartPreOrderAdd,
	cartCountPrice,
} from "@/services/api/product";
import { NonPres } from "@/services/api/Order";
interface DataSku {
	count: number;
	specId: string;
}
export interface OptionAdd {
	productId: string;
	specId: string;
	isPres: 0 | 1;
	count: number;
}

export type BtnType = "cart" | "shop";

export default function (goodsInfo: Ref<any>,placeOrder:Ref<any>) {
	const { token, info: userInfo } = storeToRefs(userInfoStore())
	const { jumpToUrl } = useCommon()
	const cartNum = ref<number>(1);
	const curStatus = ref<BtnType>("cart");
	const normalMaxSize = ref<number>(99);
	const curSku = ref<string>('')
	//当前规格的可用库存
	const availStocks = computed<number>(() => {
		const skuList: any[] = goodsInfo.value?.appletProductSpecDTOList || [];
		const stock = skuList.find((item) => item.id == curSku.value)?.availStocks || 0;
		if (!goodsInfo.value.appletProductSpecDTOList) {
			return goodsInfo.value.availStocks || 0;
		}
		return stock
	});
	//加入购物车上限
	const cartMax = computed<any>(() => {
		let result = normalMaxSize;
		if (goodsInfo.value.appletProductSpecDTOList) {
			result = goodsInfo.value.appletProductSpecDTOList.length
				? goodsInfo.value.appletProductSpecDTOList[0]?.upper
				: normalMaxSize;
		} else {
			result = goodsInfo.value.upper;
		}
		return result;
	});
	const addCart = async (callback: (info?: OptionAdd) => void) => {
		try {
			uni.showLoading({
				title: "添加中...",
				mask: true,
			});
			const params = {
				productId: goodsInfo.value.id,
				isPres: goodsInfo.value.isPres,
				count: cartNum.value,
				specId: curSku.value,
			};
			await cartAdd(params);
			uni.hideLoading();
			uni.showToast({
				title: "加入购物车成功!",
				icon: "none",
				mask: true,
			});
			callback && callback(params);
		} catch (e) {
			uni.hideLoading();
			uni.showToast({
				title: `添加失败：${e}`,
				icon: "none",
				mask: true,
			});
		}
	};
	//非处方下单
	const notPresOrder = async (info: any) => {
		const params = {
			data: {
				cartItemVOList: [{ id: info.id }],
				payType: 1,
				money: info.money,
			},
		};
		const api = placeOrder.value == '1'?placeNonPresConfirmOrder:NonPres
		const res = await api(params);
		return res;
	};
	//统计价格
	const changeCartData = async (list: Array<DataSku>) => {
		const params = {
			data: list,
		};
		const res = await cartCountPrice(params);
		return res;
	};
	//查看处方
	const presOrderToEdit = async (info: any) => {
		const params = {
			data: {
				cartItemVOList: [{ id: info.id }],
				payType: 1,
				money: info.money,
			},
		};
		const res = await PrescriptionToEdit(params);
		return res;
	};
	//立即购买添加购物车
	const handleCartPreOrderAdd = async (callback?: () => void) => {
		try {
			uni.showLoading({ title: "", mask: true });
			const params: CartAddParams = {
				productId: goodsInfo.value.id,
				isPres: goodsInfo.value.isPres,
				count: cartNum.value,
				specId: curSku.value,
			};
			const res = await cartPreOrderAdd(params);
			//添加成功进入购物车处方和非处方流程
			//获取价格
			const countPrice = await changeCartData([
				{ count: res.count, specId: res.specId },
			]);
			let orderInfo;
			let baseUrl = RouteName.OrderConfirm;
			if (res.isPres === 1) {
				const presRes = await presOrderToEdit({
					...res,
					money: Number(countPrice),
				});
				orderInfo = presRes;
				baseUrl = RouteName.Prescription;
			} else {
				//进入结算流程
				const notPresRes = await notPresOrder({
					...res,
					money: Number(countPrice),
				});
				orderInfo = notPresRes;
			}
			uni.hideLoading();
			const routeProps = {
				orderInfo: encodeURIComponent(JSON.stringify(orderInfo)),
				type:goodsInfo.value.type,
				placeOrder:placeOrder.value
			}
			if (res.isPres === 1 && placeOrder.value!='1' && !userInfo.value.isAuth) {
				uni.showToast({
					title: '您的个人信息还没有认证！',
					mask: true,
					icon: 'none'
				})
				setTimeout(() => {
					jumpToUrl('UserVerify',{
						orderInfo:routeProps.orderInfo,
						type:routeProps.type,
					})
				},1500)
				return
			}
			callback && callback()
			navigateTo({
				url: baseUrl,
				props:routeProps,
			});
		} catch (error) {
			uni.hideLoading();
			uni.showToast({
				title: `${error}`,
				icon: "none",
				duration: 2000,
			});
		}
	};
	const handleSave = (type: BtnType, callback?: (info?: OptionAdd) => void) => {
		if (!token.value) {
			jumpToUrl("Login");
			return;
		}
		curStatus.value = type;
		if (!curSku.value) {
			uni.showToast({
				title: "规格不存在！",
				mask: true,
				icon: "none",
			});
			return;
		}
		if (goodsInfo.value.price <= 0) {
			uni.showToast({
				title: `商品价格为0，无法${curStatus.value === "cart" ? "加入购物车" : "下单或开处方"
					}！`,
				mask: true,
				icon: "none",
			});
			return;
		}
		if (!availStocks.value || cartNum.value > availStocks.value) {
			uni.showToast({
				title: "库存不足!",
				mask: true,
				icon: "none",
			});
			return;
		}
		switch (curStatus.value) {
			case "cart":
				addCart(callback);
				break;
			case 'shop':
				handleCartPreOrderAdd(callback)
				break;
			default:
				break;
		}
	};
	//初始化sku数据
	watch(()=>goodsInfo.value,()=>{
		let result = "";
		if(curSku.value){
			return
		}
		if (goodsInfo.value.appletProductSpecDTOList) {
			const skuList: any[] = goodsInfo.value?.appletProductSpecDTOList || [];
	        result = filterSkuMin(skuList).id
		} else {
			result = goodsInfo.value.specId;
			}
		curSku.value = result;
	},{
		deep:true
	})
	return {
		addCart,
		handleCartPreOrderAdd,
		handleSave,
		curSku,
		cartNum,
		cartMax,
		availStocks,
	};
}
