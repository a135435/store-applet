import { ref } from "vue"
import type { Ref } from "vue"
import { cartAdd, cartCountCartNumber } from "@/services/api/product"
import { createErrorNotify, createSuccessNotify } from "@/utils/notify"
export default function (goodsInfo : Ref<any>, curSku : Ref<string>) {
	//购物车数量
	const cartNum = ref<number>(1)
	const tempCartNum = ref<number>(0)
	const getCartCount = async () => {
		try {
			const res= await cartCountCartNumber()
			tempCartNum.value = res
		} catch (e) {
			uni.showToast({
				title:`获取失败：${e}`,
				icon:'none',
				mask:true
			})
		}
	}
	const addCart = async () => {
		try {
			uni.showLoading({
				title:'添加中...',
				mask:true
			})
			const params = {
				data: {
					productId: goodsInfo.value.id,
					specId: curSku.value,
					isPres: goodsInfo.value.isPres,
					count: cartNum.value,
				}
			}
			await cartAdd(params)
			uni.showToast({
				title:'加入购物车成功!',
				icon:'none',
				mask:true
			})
			getCartCount()
			// createSuccessNotify('加入购物车成功！')
		} catch (e) {
			uni.showToast({
				title:`添加失败：${e}`,
				icon:'none',
				mask:true
			})
			// createErrorNotify(`获取失败：${e}`)
		} finally{
			uni.hideLoading()
		}
	}
	return {
		cartNum,
		tempCartNum,
		getCartCount,
		addCart,
	}
}