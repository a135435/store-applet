import {JRequest} from "@/services/index"

//商品
const enum ProductApiEnum{
	detail = "/applet/product/manage/detail",
	category = "/applet/product/cate/list",
	goodsList = "/applet/product/manage/page",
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


//购物车
const enum CartApiEnum{
	add = "/applet/cartItem/add",
	update = "/applet/cartItem/update",
	updateNumber = "/applet/cartItem/updateNumber",
	delete = '/applet/cartItem/delete',
	page = '/applet/cartItem/page',
	countPrice = '/applet/cartItem/countPrice',
	countCartNumber = '/applet/cartItem/countCartNumber'
}

export async function cartAdd(params = {}){
	return JRequest.post({
		url:CartApiEnum.add,
		params
	})
}


export async function cartUpdate(params = {}){
	return JRequest.put({
		url:CartApiEnum.update,
		params
	})
}

interface UpdateNumberParams {
	cartItemId:string;
	number:number
}
export async function cartUpdateNumber(params:UpdateNumberParams){
	return JRequest.put({
		url:`${CartApiEnum.updateNumber}?cartItemId=${params.cartItemId}&&number=${params.number}`,
	})
}

export async function cartDel(id:string){
	return JRequest.delete({
		url:`${CartApiEnum.delete}?cartItemId=${id}`,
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



