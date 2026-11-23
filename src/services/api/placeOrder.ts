import {JRequest} from "@/services/index"

const enum PlaceOrderApi{
    bindGroupManager = '/applet/placeOrder/bindGroupManager',
    pageSearchSgGmMember = '/applet/placeOrder/pageSearchSgGmMember',
    pageSearchSgGmCourse = '/applet/placeOrder/pageSearchSgGmCourse',
    pagePurchaseAgentPres = '/applet/placeOrder/pres/page',
    /** 普通商品、otc药品确认订单 */
    nonPresConfirmOrder = '/applet/placeOrder/order/confirmOrder/nonPres',
    /** 处方药确认订单 */
    presConfirmOrder = '/applet/placeOrder/order/confirmOrder/pres',
    /** 疗法确认订单 */
    therapyPresConfirmOrder = '/applet/placeOrder/order/confirmOrder/therapy',
    /** 代下单-刷新预下单信息 (confirmOrder接口返回的信息) */
    confirmOrderRefresh = '/applet/placeOrder/order/confirmOrder/refresh',
    createOrder = '/applet/placeOrder/order/createOrder',
    orderByStatus = '/applet/placeOrder/order/queryOrderByStatus',
    orderDetail = '/applet/placeOrder/order/getOrderDetail',
    confirmCustomer = '/applet/placeOrder/confirmCustomer',
    shareOrder = '/applet/placeOrder/order/shareOrderByGm',
    redirectToOrderDetail = "/applet/redirectToOrderDetail",
    presAdd = "/applet/placeOrder/pres/add",
}

//确定选定会员
export async function confirmCustomer(params){
    return JRequest.post({
        url: PlaceOrderApi.confirmCustomer,
        params
    });
}

//绑定群管
export async function bindGroupManager(key){
    return JRequest.get({
        url: `${PlaceOrderApi.bindGroupManager}?key=${key}`,
    });
}

//获取群管名下会员
export async function queryPageSearchSgGmMember(params){
    return JRequest.post({
        url: PlaceOrderApi.pageSearchSgGmMember,
        params
    });
}

//获取群管关联课程
export async function queryPageSearchSgGmCourse(params){
    return JRequest.post({
        url: PlaceOrderApi.pageSearchSgGmCourse,
        params
    });
}

//处方单列表
export async function queryPagePurchaseAgentPres(params){
    return JRequest.post({
        url: PlaceOrderApi.pagePurchaseAgentPres,
        params
    });
}

//非处方药订单确认（header返回request-no）
export async function placeNonPresConfirmOrder(params){
    return JRequest.post({
        url: PlaceOrderApi.nonPresConfirmOrder,
        params,
        requestConfig:{
            extendResHeaders:['request-no']
        }
    });
}

//处方药订单确认（header返回request-no）
export async function placePresConfirmOrder(params){
    return JRequest.post({
        url: PlaceOrderApi.presConfirmOrder,
        params,
        requestConfig:{
            extendResHeaders:['request-no']
        }
    });
}

//疗法确认订单（header返回request-no）
export async function placeTherapyPresConfirmOrder(params){
    return JRequest.post({
        url:`${PlaceOrderApi.therapyPresConfirmOrder}?presId=${params}`,
        requestConfig:{
            extendResHeaders:['request-no']
        }
    });
}

//代下单-刷新预下单信息 (confirmOrder接口返回的信息，传参/响应与 /order/confirmOrder/refresh 一致)
export async function placeConfirmOrderRefresh(params){
    return JRequest.post({
        url: PlaceOrderApi.confirmOrderRefresh,
        params,
        requestConfig:{
            withToken:false
        }
    });
}

//创建订单（需要request-no校验幂等性）
export async function placeCreateOrder(params,requestNo:string){
    return JRequest.post({
        url: PlaceOrderApi.createOrder,
        params:{data:params},
        requestConfig:{
            extendHeaders:{
                "request-no":requestNo
            },
        }
    });
}

//下单记录
export async function placeOrderByStatus(params){
    return JRequest.post({
        url: PlaceOrderApi.orderByStatus,
        params
    });
}

//获取订单详情（header返回request-no）
export async function placeOrderDetail(params,token:string){

    let requestConfig = {
        extendResHeaders:['request-no'],
    }
    if (token){
        requestConfig['extendHeaders']={
            "X-TOKEN": token
        };
    }
    return JRequest.get({
        url: `${PlaceOrderApi.orderDetail}?orderCode=${params.orderCode}`,
        requestConfig
    });
}

// 代下单-从订单分享链接跳转至小程序订单详情
export async function redirectToOrderDetail(key:string){
    return JRequest.get<{ orderCode:string,token:string }>({
        url:`${PlaceOrderApi.redirectToOrderDetail}?key=${key}`,
        requestConfig:{
            withToken:false
        }
    })
}

// 代下单-从订单分享链接跳转至小程序订单详情
export async function shareOrder(params) {
    return JRequest.get({
        url:`${PlaceOrderApi.shareOrder}?orderCode=${params}`,

    })
}

//代下单-新增处方
export async function presAdd(params){
    return JRequest.post({
        url: PlaceOrderApi.presAdd,
        params
    });
}
const enum PlaceOrderAddress{
    getAddressList="/applet/placeOrder/address/page",              //获取地址列表
    addAddress="/applet/placeOrder/address/add",                   //新增地址
    editAddress="/applet/placeOrder/address/update",               //编辑地址
    deleteAddress="/applet/placeOrder/address/remove",             //删除地址
    defaultAddress="/applet/placeOrder/address/updateIsDefault",   //设置默认地址
}
// 获取地址信息
export async function getPlaceOrderAddressList(params){
    return JRequest.post({
        url:PlaceOrderAddress.getAddressList,
        params,
        requestConfig:{
            withToken:false
        }
    })
}
import type { AddAddressParams } from "@/services/api/user"
// 新增地址
export async function addPlaceOrderAddress(params:AddAddressParams){
    return JRequest.post({
        url:PlaceOrderAddress.addAddress,
        params:{data:params},
        requestConfig:{
            withToken:false
        }
    })
}

// 编辑地址
export async function editPlaceOrderAddress(params:AddAddressParams){
    return JRequest.put({
        url:PlaceOrderAddress.editAddress,
        params:{data:params},
        requestConfig:{
            withToken:false
        }
    })
}

// 删除地址
interface DeleteAddressParams{
    id:number | string,
}
export async function deletePlaceOrderAddress(params:DeleteAddressParams){
    return JRequest.post({
        url:PlaceOrderAddress.deleteAddress,
        params:{data:params},
        requestConfig:{
            withToken:false
        }
    })
}

// 设置默认地址
interface DefaultAddressParams{
    id:number | string,
    isDefault:number
}
export async function defaultPlaceOrderAddress(params:DefaultAddressParams){
    return JRequest.put({
        url:PlaceOrderAddress.defaultAddress,
        params:{data:params},
        requestConfig:{
            withToken:false
        }
    })
}

import type { GetPayStatusParams , WXPayParams } from "@/services/api/payment"
const enum PlaceOrderPay{
    /** 前往收银台  */
    placeOrderToCheckOut = "/applet/placeOrder/order/toCheckOut",
    /** 支付  */
    placeOrderPay = "/applet/placeOrder/order/pay",
    /** 物流代收支付  */
    placeOrderDeliveryPay = "/applet/placeOrder/order/payWithCashOnDelivery",
    /** 获取支付状态（轮询）  */
    placeOrderGetPayStatus = "/applet/placeOrder/order/getOrderPayStatus",
    /** 查询订单支付 （主动查询） */
    placeOrderQueryOrderPayment = "/applet/placeOrder/order/queryOrderPayment"
}

/** 代下单-前往收银台 */
export async function placeOrderToCheckOut(params:GetPayStatusParams){
    return JRequest.get({
        url:`${PlaceOrderPay.placeOrderToCheckOut}?orderCode=${params.orderCode}`,
        requestConfig:{
            withToken:false,
            extendResHeaders:['request-no']
        }
    })
}

// 代下单-支付
export async function placeOrderPay(params:WXPayParams,requestNo:string){
    return JRequest.post({
        url:PlaceOrderPay.placeOrderPay,
        params:{data:params} ,
        requestConfig:{
            withToken:false,
            extendHeaders:{
                "request-no":requestNo
            },
        },
        
    })
}

// 代下单-物流支付
export async function placeOrderDeliveryPay(params:GetPayStatusParams ,requestNo:string){
    return JRequest.put({
        url:PlaceOrderPay.placeOrderDeliveryPay,
        params:{data:params},
        requestConfig:{
            withToken:false,
            extendHeaders:{
                "request-no":requestNo
            },
        }
    })
}

// 代下单-获取支付状态（轮询）
export async function placeOrderGetPayStatus(params:GetPayStatusParams){
    return JRequest.get({
        url:`${PlaceOrderPay.placeOrderGetPayStatus}?orderCode=${params.orderCode}`,
        requestConfig:{
            withToken:false
        }
    })
}

// 代下单-查询订单支付 （主动查询）
export async function placeOrderQueryOrderPayment(params:GetPayStatusParams){
    return JRequest.post({
        url:PlaceOrderPay.placeOrderQueryOrderPayment,
        params:{data:params},
        requestConfig:{
            withToken:false
        }
    })
}