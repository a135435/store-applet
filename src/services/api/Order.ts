import {JRequest} from "@/services/index"

//签名发送
const enum OrderApiEnum{
    OrderList="/applet/order/queryOrderByStatus",
    GetOrder="/applet/order/getOrderDetail",
    CancelOrder="/applet/order/cancelOrder",
    PayOrder="/applet/order/pay",
    ConfirmSign="/applet/order/confirmSign"
}


export interface OrderListParams {
    data:{
        // 订单状态
        status:any
    };
    pageVO: {
        // 分页
        current: number;
        // 分页大小
        size: number;
    };
}

export interface CancelOrderParams {
    // 订单编号
    data:string
}

export interface PayOrderParams {
    // 订单编号
    data:string
}

export interface ConfirmSignParams {
    // 订单编号
    data:string
}


export interface GetOrderParams {
    // 订单编号
    orderCode:string
}








// 获取订单列表
export async function OrderList(params:OrderListParams){
    return JRequest.post({
        url:OrderApiEnum.OrderList,
        params,
        requestConfig:{
            withToken:false
        }
    })
}
// 获取订单详情
export async function GetOrder(params:GetOrderParams){
    return JRequest.get({
        url:`${OrderApiEnum.GetOrder}?orderCode=${params.orderCode}`,
        requestConfig:{
            withToken:false
        }
    })
}
// 取消订单
export async function CancelOrder(params:CancelOrderParams){
    return JRequest.post({
        url:OrderApiEnum.CancelOrder,
        params,
        requestConfig:{
            withToken:false
        }
    })
}
// 待付款页面支付
export async function PayOrder(params:PayOrderParams){
    return JRequest.post({
        url:OrderApiEnum.PayOrder,
        params,
        requestConfig:{
            withToken:false
        }
    })
}
// 确认收货
export async function ConfirmSign(params:ConfirmSignParams){
    return JRequest.post({
        url:OrderApiEnum.ConfirmSign,
        params,
        requestConfig:{
            withToken:false
        }
    })
}

















