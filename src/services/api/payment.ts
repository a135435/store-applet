import {JRequest} from "@/services/index"
import type { AddAddressParams as AddressParams } from "./user"

const enum PaymentApiEnum{
    CreateOrder="/applet/order/createOrder",
    GetPayStatus="/applet/order/getOrderPayStatus",
    GetRequestNo="/applet/order/getRequestNo",
    ToCheckOut="/applet/order/toCheckOut",
    WXPay="/applet/order/pay",
    DeliveryPay="/applet/order/payWithCashOnDelivery",
    QueryOrderPayment="/applet/order/queryOrderPayment",
    /** 问诊单获取支付方式（前往收银台） */
    ToCheckOutPres="/applet/pres/toCheckOut",
    /** 问诊单支付 */
    WXPayPres="/applet/pres/pay",
    /** 主动查询问诊单支付状态 */
    QueryOrderPaymentPres="/applet/pres/queryConsultationPayment",
    /** 问诊单获取幂等性ID */
    GetRequestNoPres="/applet/pres/getRequestNo"
}

interface cartItemVOList {
    count?: number | null; //数量
    isPres?: number | null; //是否处方药
    presId?: number | null; //关联处方 ID
    productId?: number | null; //商品 ID
    specId?: number | null; //规格 ID
}
interface CreateOrderParams{
    cartItemVOList:cartItemVOList[],
    customerAddressVO:AddressParams,
    payType: number | null;// 支付方式1=全款;2=支付定金
    money: number | null;// 订单总金额
    presId?: string | null;// 处方ID
}
// 创建订单
export async function CreateOrder(params:CreateOrderParams,requestNo:string){
    return JRequest.post({
        url:PaymentApiEnum.CreateOrder,
        params:{data:params},
        requestConfig:{
            withToken:false,
            extendHeaders:{
                "request-no":requestNo
            },
        }
    })
}
// 获取幂等性ID
export async function GetRequestNo(){
    return JRequest.get({
        url:`${PaymentApiEnum.GetRequestNo}?timestamp=${new Date().getTime()}`,
        requestConfig:{
            withToken:false
        }
    })
}
// 获取支付状态
export interface GetPayStatusParams{
    orderCode:string,
    origin?:string
}
export async function GetPayStatus(params:GetPayStatusParams){
    return JRequest.get({
        url:`${PaymentApiEnum.GetPayStatus}?orderCode=${params.orderCode}`,
        requestConfig:{
            withToken:false
        }
    })
}

// 主动查询微信支付
export async function QueryOrderPayment(params:GetPayStatusParams){
    return JRequest.post({
        url:PaymentApiEnum.QueryOrderPayment,
        params:{data:params},
        requestConfig:{
            withToken:false
        }
    })
}

// 前往收银台 （订单id获取收银台数据）
export async function ToCheckOut(params:GetPayStatusParams){
    return JRequest.get({
        url:`${PaymentApiEnum.ToCheckOut}?orderCode=${params.orderCode}`,
        requestConfig:{
            withToken:false,
            extendResHeaders:['request-no']
        }
    })
}

import type { PayTypeEnum } from "@/pages/Pay/type"
// 微信支付
export interface WXPayParams extends GetPayStatusParams{
    payType:PayTypeEnum
}
export async function WXPay(params:WXPayParams,requestNo:string){
    return JRequest.post({
        url:PaymentApiEnum.WXPay,
        params:{data:params} ,
        requestConfig:{
            withToken:false,
            extendHeaders:{
                "request-no":requestNo
            },
        },
        
    })
}

// 物流支付
export async function DeliveryPay(params:GetPayStatusParams ,requestNo:string ){
    return JRequest.put({
        url:PaymentApiEnum.DeliveryPay,
        params:{data:params},
        requestConfig:{
            withToken:false,
            extendHeaders:{
                "request-no":requestNo
            },
        }
    })
}

/** 问诊单获取支付方式（前往收银台） */
export async function ToCheckOutPres(params:GetPayStatusParams){
    return JRequest.get({
        url:`${PaymentApiEnum.ToCheckOutPres}?code=${params.orderCode}`,
        requestConfig:{
            withToken:false,
            extendResHeaders:['request-no']
        }
    })
}

/** 问诊单支付 */
export async function WXPayPres(params:WXPayParams,requestNo:string){
    return JRequest.post({
        url:PaymentApiEnum.WXPayPres,
        params:{data:params},
        requestConfig:{
            withToken:false,
            extendHeaders:{
                "request-no":requestNo
            },
        },
    })
}

/** 主动查询问诊单支付状态 */
export async function QueryOrderPaymentPres(params:GetPayStatusParams){
    return JRequest.post({
        url:PaymentApiEnum.QueryOrderPaymentPres,
        params:{data:params}
    })
}

/** 问诊单获取幂等性ID */
export async function GetRequestNoPres(){
    return JRequest.get({
        url:`${PaymentApiEnum.GetRequestNoPres}?timestamp=${new Date().getTime()}`,
        requestConfig:{
            withToken:false
        }
    })
}

