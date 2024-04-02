import { ref } from "vue";
import type { Ref } from "vue";
import { NonPres } from "@/services/api/Order";
import type { CartAddParams } from "@/services/api/product";
import { PrescriptionToEdit } from "@/services/api/prescription";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
import {
	cartAdd,
	cartCountCartNumber,
	cartPreOrderAdd,
	cartCountPrice,
} from "@/services/api/product";
interface DataSku {
	count: number;
	specId: string;
}
export default function (goodsInfo: Ref<any>, curSku: Ref<string>) {
	//购物车数量
	const cartNum = ref<number>(1);
	const tempCartNum = ref<number>(0);
	const getCartCount = async () => {
		try {
			const res = await cartCountCartNumber();
			tempCartNum.value = res;
		} catch (e) {
			uni.showToast({
				title: `获取失败：${e}`,
				icon: "none",
				mask: true,
			});
		}
	};
	const addCart = async () => {
		try {
			uni.showLoading({
				title: "添加中...",
				mask: true,
			});
			const params = {
				productId: goodsInfo.value.id,
				specId: curSku.value,
				isPres: goodsInfo.value.isPres,
				count: cartNum.value,
			};
			await cartAdd(params);
			uni.hideLoading();
			uni.showToast({
				title: "加入购物车成功!",
				icon: "none",
				mask: true,
			});
			getCartCount();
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
		const res = await NonPres(params);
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
	const handleCartPreOrderAdd = async () => {
		try {
			uni.showLoading({ title: "", mask: true });
			const params: CartAddParams = {
				productId: goodsInfo.value.id,
				specId: curSku.value,
				isPres: goodsInfo.value.isPres,
				count: cartNum.value,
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
			navigateTo({
				url: baseUrl,
				props: {
					orderInfo: encodeURIComponent(JSON.stringify(orderInfo)),
				},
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
	return {
		cartNum,
		tempCartNum,
		getCartCount,
		addCart,
		handleCartPreOrderAdd,
		notPresOrder,
	};
}
