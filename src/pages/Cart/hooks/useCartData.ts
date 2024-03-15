import { ref, reactive, computed } from "vue"
import type { Ref } from "vue"
import { cartPage, cartUpdateNumber, cartDel, cartCountPrice, cartUpdate } from "@/services/api/product"
import { createErrorNotify } from "@/utils/notify"
type BtnStatus = 'drug' | 'save'
type BtnText = '去开处方' | '结算'
interface DataSku {
	count: number;
	specId: string;
}
export default function () {
	const pageVo = reactive({
		current: 1,
		size: 50,
		total: 0
	})
	const sumPrice = ref<number>(0)
	const cartList = ref<any[]>([])
	const loading = ref<boolean>(false)
	const loadStatus = ref<'loading' | 'noData'>('loading')
	const checkList = computed(() => cartList.value.filter((item) => item.isCheck))
	const btnMap: Record<BtnStatus, BtnText> = {
		'drug': '去开处方',
		'save': '结算'
	}
	//记录当前是否是处方药
	const btnStatus = ref<BtnStatus>('save')

	//修改当前按钮状态
	const handleChangeStatus = () => {
		let isPres = checkList.value.every(item => item.isPres === 1)
		if (!checkList.value.length) {
			isPres = false
		}
		if (isPres) {
			btnStatus.value = 'drug'
		} else {
			btnStatus.value = 'save'
		}
	}
	//获取列表
	const getList = async () => {
		try {
			loadStatus.value = 'loading'
			loading.value = true
			const { records, total } = await cartPage()
			cartList.value = records.map((item) => {
				return {
					...item,
					isCheck: false,
					disabled: item.isPublish !== 1
				}
			})
			pageVo.total = Number(total)
		} catch (e) {
			uni.showToast({
				title: `获取失败：${e}`,
				icon: 'none',
				mask: true
			})
			// createErrorNotify({ message: `获取失败：${e}` })
		} finally {
			uni.stopPullDownRefresh()
			loading.value = false
			if (!cartList.value.length) {
				loading.value = true
				loadStatus.value = 'noData'
				return
			}
			loadStatus.value = 'loading'
		}
	}
	//购物车删除
	const handleDel = async (info: { productId: string, specId: string },callback?:()=>void) => {
		try {
			uni.showLoading({
				title: "删除中...",
				mask: true,
			})
			await cartDel(info)
			cartList.value = cartList.value.filter(item => item.specId !== info.specId)
			uni.showToast({
				title: "删除成功！",
				icon: 'none',
				mask: true
			})
			callback&&callback()
			handleChangeStatus()
			computedSumPrice()
		} catch (e) {
			console.log(11111,e)
			uni.showToast({
				title: "删除失败！",
				mask: true,
				icon: 'none'
			})
		} finally {
			uni.hideLoading();
		}
	}
	//修改购物车数量
	const handleUpdateNum = async (info: { id: string, count: number, specId: string }) => {
		try {
			uni.showLoading({
				mask: true,
			})
			const params = {
				productId: info.id,
				number: info.count,
				specId: info.specId
			}
			const { count } = await cartUpdateNumber(params)
			cartList.value.forEach(item => {
				if (item.specId == info.specId) {
					item.count = count
				}
			})
			computedSumPrice()
		} catch (e) {
			uni.showToast({
				title: `修改失败：${e}`,
				mask: true,
				icon: 'none'
			})
		} finally {
			uni.hideLoading();
		}
	}
	//统计勾选价格
	const changeCartData = async (list: Array<DataSku>) => {
		try {
			uni.showLoading({
				title: "计算中...",
				mask: true
			})
			const params = {
				data: list
			}
			const res = await cartCountPrice(params)
			sumPrice.value = Number(res) / 100
		} catch (e) {
			uni.showToast({
				title: `操作失败：${e}`,
				mask: true,
				icon: 'none'
			})
		} finally {
			uni.hideLoading()
		}
	}
	//修改购物车信息
	const changeCartGoods = async (info: any) => {
		const { productId, specId, isPres, count, id } = info
		try {
			uni.showLoading({
				title: "修改中...",
				mask: true
			})
			const params = {
				data: {
					productId, specId, isPres, count, id
				}
			}
			await cartUpdate(params)
			reloadData()
		} catch (e) {
			uni.showToast({
				title: `操作失败：${e}`,
				mask: true,
				icon: 'none'
			})
		} finally {
			uni.hideLoading()
		}
	}
	const handleLoad = () => {
		if (pageVo.current * pageVo.size < pageVo.total) {
			pageVo.current++
			getList()
		}
	}
	const reloadData = () => {
		cartList.value = []
		pageVo.current = 1
		pageVo.total = 0
		sumPrice.value = 0
		btnStatus.value = 'save'
		getList()
	}
	const computedSumPrice = () => {
		//获取所有
		const list = checkList.value.map(item => {
			return {
				count: item.count,
				specId: item.specId
			}
		})
		console.log(list,'======')
		if (!list.length) {
			sumPrice.value = 0
			return
		}
		changeCartData(list)
	}
	return {
		sumPrice,
		loading,
		cartList,
		getList,
		handleLoad,
		reloadData,
		loadStatus,
		changeCartData,
		handleDel,
		handleUpdateNum,
		changeCartGoods,
		computedSumPrice,
		checkList,
		btnMap,
		btnStatus,
		handleChangeStatus,
	}
}