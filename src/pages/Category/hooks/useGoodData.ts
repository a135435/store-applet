import { ref,reactive } from "vue"
import type { Ref } from "vue"
import { createErrorNotify } from "@/utils/notify"
import { queryGoodsList } from "@/services/api/product"
interface PageVo {
	current:number;
	size:number;
	total:number;
}
export default function(modal:Ref<any>){
	const pageVo = reactive<PageVo>({
		current:1,
		size:30,
		total:0
	})
	const goodsLoading = ref<boolean>(false)
	const goodsFinished = ref<boolean>(false)
	const goodsList  = ref<any[]>([])
	const getGoodsList = async ()=>{
		try{
			goodsLoading.value = true
			const params = {
				data:{
					cateId:modal.value.activeKey,
					name:''
				},
				pageVO:{
					current:pageVo.current,
					size:pageVo.size
				}
			}
			const { records,total } = await queryGoodsList(params)
			goodsList.value = [...goodsList.value,...records]
			pageVo.total = Number(total)
			 //加载完成
			if (pageVo.current * pageVo.size >= pageVo.total) {
				goodsFinished.value = true
			}
		}catch(e){
			createErrorNotify({message:`获取失败：${e}`})
		} finally {
			goodsLoading.value = false
		}
	}
	
	const loadGoodsData = ()=>{
		if((pageVo.current*pageVo.size < pageVo.total)&&!goodsLoading.value){
			pageVo.current++
			getGoodsList()
		}
	}
	const reloadGoodsData = ()=>{
		goodsList.value = []
		pageVo.current = 1
		pageVo.total = 0
		goodsFinished.value = false
		getGoodsList()
	}
	return {
		goodsList,
		getGoodsList,
		loadGoodsData,
		reloadGoodsData,
		goodsLoading
	}
}