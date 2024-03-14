import { ref, reactive } from "vue"
import type { Ref } from "vue"
import { cartPage, cartUpdateNumber, cartDel, cartCountPrice, cartUpdate } from "@/services/api/product"
import { createErrorNotify } from "@/utils/notify"
interface DataSku {
	count:number;
	specId:string;
}
export default function (modal:Ref<any>) {
	const pageVo = reactive({
		current: 1,
		size: 50,
		total: 0
	})
	const sumPrice = ref<number>(0)
	const cartList = ref<any[]>([])
	const loading = ref<boolean>(false)
	const loadStatus = ref<'loading' | 'noData'>('loading')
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
					disabled:item.isPublish!==1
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
	const handleDel = async (id : string) => {
		try {
			uni.showLoading({
				title: "删除中...",
				mask: true,
			})
			await cartDel(id)
			uni.showToast({
				title: "删除成功！",
				mask: true,
				icon: 'none'
			})
			cartList.value = cartList.value.filter(item => item.id !== id)
			uni.showToast({
				title:"删除成功！",
				icon:'none',
				mask:true
			})
			computedSumPrice()
		} catch (e) {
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
	const handleUpdateNum = async (info:{id:string,count:number}) => {
		try {
			uni.showLoading({
				mask: true,
			})
			const params = {
				cartItemId: info.id,
				number: info.count
			}
			const res = await cartUpdateNumber(params)
			sumPrice.value = res
			cartList.value.forEach(item=>{
				if(item.id == info.id){
					item.count = info.count
				}
			})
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
	const changeCartData = async (list:Array<DataSku>) => {
		try {
			uni.showLoading({
				title:"计算中...",
				mask:true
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
	const changeCartGoods = async (info = {}) => {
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
		getList()
	}
	const computedSumPrice = ()=>{
		//获取所有
		const list = cartList.value.filter(item=>item.isCheck).map(item=>{
			return {
				count:item.count,
				specId:item.specId
			}
		})
		if(!list.length){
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
	}
}