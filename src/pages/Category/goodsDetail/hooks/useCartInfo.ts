import { ref } from "vue";
import type { Ref } from "vue";
import { NonPres } from "@/services/api/Order";
import type { CartAddParams } from "@/services/api/product";
import { PrescriptionToEdit } from "@/services/api/prescription";
import {
	cartAdd,
	cartCountCartNumber,
	cartPreOrderAdd,
	cartCountPrice,
} from "@/services/api/product";
import { createErrorNotify, createSuccessNotify } from "@/utils/notify";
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
			uni.showToast({
				title: "加入购物车成功!",
				icon: "none",
				mask: true,
			});
			getCartCount();
			// createSuccessNotify('加入购物车成功！')
		} catch (e) {
			uni.showToast({
				title: `添加失败：${e}`,
				icon: "none",
				mask: true,
			});
			// createErrorNotify(`获取失败：${e}`)
		} finally {
			uni.hideLoading();
		}
	};
	//非处方下单
	const notPresOrder = async (info: any) => {
		const params = {
			data: {
				cartItemVOList: [info],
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
		try {
			uni.showLoading({
				title: "",
				mask: true,
			});

			const params = {
				data: {
					cartItemVOList: [info],
					payType: 1,
					money: info.money,
				},
			};
			const res = await PrescriptionToEdit(params);
			const orderInfo = encodeURIComponent(JSON.stringify(res));
			uni.navigateTo({
				url: `/pages/Prescription/index?orderInfo=${orderInfo}`,
			});
		} catch (error) {
			uni.showToast({
				title: `${error}`,
				icon: "none",
				mask: true,
			});
		} finally {
			uni.hideLoading();
		}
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
			if (res.isPres === 1) {
				await presOrderToEdit({ ...res, money: Number(countPrice) });
			} else {
				//进入结算流程
				const notPresRes = await notPresOrder({
					...res,
					money: Number(countPrice),
				});
				const orderInfo = encodeURIComponent(JSON.stringify(notPresRes));
				uni.navigateTo({
					url: `/pages/Order/confirmOrder/index?orderInfo=${orderInfo}`,
				});
			}
		} catch (error) {
			uni.showToast({
				title: `${error}`,
				icon: "none",
			});
		} finally {
			uni.hideLoading();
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
