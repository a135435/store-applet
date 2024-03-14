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
const enum CardApiEnum{
	add = "/applet/cartItem/add",
	update = "/applet/cartItem/update",
	updateNumber = "/applet/cartItem/updateNumber",
	delete = '/applet/cartItem/delete',
	page = '/cartItem/page'
}

export async function cardAdd(params = {}){
	return JRequest.post({
		url:CardApiEnum.add,
		params
	})
}


export async function cardUpdate(params = {}){
	return JRequest.put({
		url:CardApiEnum.update,
		params
	})
}

export async function cardUpdateNumber(params = {}){
	return JRequest.put({
		url:CardApiEnum.updateNumber,
		params
	})
}

export async function cardDel(params = {}){
	return JRequest.delete({
		url:CardApiEnum.delete,
		params
	})
}

export async function cardList(params = {}){
	return JRequest.post({
		url:CardApiEnum.page,
		params
	})
}


