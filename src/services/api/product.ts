import {JRequest} from "@/services/index"

//商品
const enum ProductApiEnum{
	detail = "/applet/product/manage/detail",
	category = "/applet/product/cate/list",
	goodsList = "/applet/product/manage/page",
	pageLogin = '/applet/product/manage/pageLogin',
	pageSearchProduct = '/applet/product/entity/pageSearchProduct',
	dosageForm = "/product/manage/get/dosageForm",
}

export async function goodsDetail(id:string){
	return JRequest.get({
		url:`${ProductApiEnum.detail}?id=${id}`,
	})
}

export async function categoryList(params = {}){
	return JRequest.post({
		url:ProductApiEnum.category,
		params
	})
}

export async function queryGoodsList(params = {}){
	return JRequest.post({
		url:ProductApiEnum.goodsList,
		params
	})
}

export async function queryGoodslistAndLogin(params = {}){
	return JRequest.post({
		url:ProductApiEnum.pageLogin,
		params
	})
}

export async function queryGoodslistSearch(params = {}){
	return JRequest.post({
		url:ProductApiEnum.pageSearchProduct,
		params
	})
}

export async function queryDosageForm(params = {}){
	return JRequest.post({
		url:ProductApiEnum.dosageForm,
		params,
	})
}



//购物车
const enum CartApiEnum{
	add = "/applet/cartItem/add",
	update = "/applet/cartItem/update",
	updateNumber = "/applet/cartItem/updateNumber",
	delete = '/applet/cartItem/delete',
	deleteAll = '/applet/cartItem/delete/all',
	page = '/applet/cartItem/page',
	countPrice = '/applet/cartItem/countPrice',
	countCartNumber = '/applet/cartItem/countCartNumber',
	preOrderAdd = '/applet/cartItem/add/preOrderItem',
}
 
export interface CartAddParams{
    productId:string;
	isPres:0|1;
	count:number;
	specId:string;
}

export async function cartAdd(params:CartAddParams){
	return JRequest.post({
		url:CartApiEnum.add,
		params:{
			data:params
		}
	})
}

export async function cartPreOrderAdd(params:CartAddParams){
	return JRequest.post({
		url:CartApiEnum.preOrderAdd,
		params:{
			data:params
		},
	})
}

export async function cartUpdate(params = {}){
	return JRequest.put({
		url:CartApiEnum.update,
		params
	})
}


interface UpdateNumberParams {
	productId:string;
	number:number;
	specId:string;
}
export async function cartUpdateNumber(params:UpdateNumberParams){
	return JRequest.put({
		url:`${CartApiEnum.updateNumber}?productId=${params.productId}&&number=${params.number}&&specId=${params.specId}`,
	})
}

interface DelParams {
    productId:string;
	specId:string;
}
export async function cartDel(info:DelParams){
	return JRequest.delete({
		url:`${CartApiEnum.delete}?productId=${info.productId}&&specId=${info.specId}`,
	})
}

export async function cartAllDel(){
	return JRequest.delete({
		url:CartApiEnum.deleteAll,
	})
}

export async function cartPage(params = {}){
	return JRequest.post({
		url:CartApiEnum.page,
		params
	})
}

export async function cartCountPrice(params = {}){
	return JRequest.post({
		url:CartApiEnum.countPrice,
		params
	})
}

export async function cartCountCartNumber(){
	return JRequest.get({
		url:CartApiEnum.countCartNumber,
	})
}


