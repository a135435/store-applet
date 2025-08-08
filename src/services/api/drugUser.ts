import {JRequest} from "@/services/index"

//用药人
const enum DrugUserApiEnum{
	customerDrugAdd = "/applet/customerDrugUser/add",
	customerDrugUpdate = "/applet/customerDrugUser/update",
	customerDrugDelete = '/applet/customerDrugUser/delete',
	customerDrugDetails = "/applet/customerDrugUser/get",
	customerDrugList = '/applet/customerDrugUser/list',

	// 代下单
	orderCustomerDrugList = '/applet/placeOrder/customerDrugUser/list',
	orderCustomerDrugAdd = '/applet/placeOrder/customerDrugUser/add',
}
interface CustomerDrugAddParams {
    data:{
		name:string,
		mobile:string,
		idNo:string,
		relation:number,
		// customerId?:string | null
	}
}
// 新增
export async function customerDrugAdd(params:CustomerDrugAddParams){
	return JRequest.post({
		url:DrugUserApiEnum.customerDrugAdd,
		params
	})
}
// 代下单新增
export async function orderCustomerDrugAdd(params:CustomerDrugAddParams){
	return JRequest.post({
		url:DrugUserApiEnum.orderCustomerDrugAdd,
		params
	})
}

interface CustomerDrugUpdateParams {
    data:{
		id:string,
		name:string,
		mobile:string,
		idNo:string,
		birthday:string,
		relation:number,
		isAddIdNo?:number
	}
}
//修改
export async function customerDrugUpdate(params:CustomerDrugUpdateParams){
	return JRequest.put({
		url:DrugUserApiEnum.customerDrugUpdate,
		params
	})
}

// 删除
export async function customerDrugDelete(id:string){
	return JRequest.delete({
		url:`${DrugUserApiEnum.customerDrugDelete}?id=${id}`,
	})
}

//详情
export async function customerDrugDetails(id:string){
	return JRequest.get({
		url:`${DrugUserApiEnum.customerDrugDetails}?id=${id}`,
	})
}
interface CustomerDrugListParams {
    data:{
		// customerId?:string|null,
	}
}
// 用药人列表
export async function customerDrugList(params:CustomerDrugListParams){
	return JRequest.post({
		url:DrugUserApiEnum.customerDrugList,
		params
	})
}
// 代下单用药人列表
export async function orderCustomerDrugList(params:CustomerDrugListParams){
	return JRequest.post({
		url:DrugUserApiEnum.orderCustomerDrugList,
		params
	})
}