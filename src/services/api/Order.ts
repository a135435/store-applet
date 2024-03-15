import {JRequest} from "@/services/index"

//签名发送
const enum OrderApiEnum{
    OrderList="/applet/order/queryOrderByStatus",
    GetOrder="/applet/order/getOrderDetail",
    CancelOrder="/applet/order/cancelOrder",
    PayOrder="/applet/order/pay",
    ConfirmSign="/applet/order/confirmSign",
    CreateOrder="/applet/order/createOrder"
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

export interface CreateOrderParams {
    // 订单编号
    data: {
        // 客户默认地址
        customerAddressVO:{
            // 主键
            id:string,
            // 收件人姓名
            name:string,
            // 联系电话
            mobile:string,
            // 国家Id
            companyId:number,
            // 国家名字
            company:string,
            // 省份id
            provinceId:number,
            // 省份名
            province:string,
            // 城市id
            cityId:number,
            // 城市名
            cityName:string,
            // 区县id
            areaId:number,
            // 区县名字
            area:string,
            // 街道id
            townId:number,
            // 街道名
            town:string,
            // 详细地址
            address:string
        },
        cartItemVOList:[
            {
                // 商品ID
                productId:number,
                // 规格ID
                specId:number,
                // 是否处方药
                isPres:number,
                // 数量
                count:number,
                // 处方ID
                presId:number,
            }
        ],
        // 支付方式1=全款;2=支付定金
        payType:number,
        // 订单总金额
        money:number,
        // 处方ID
        presId:number,
    }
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
// 确认订单
export async function CreateOrder(params:CreateOrderParams){
    return JRequest.post({
        url:OrderApiEnum.CreateOrder,
        params,
        requestConfig:{
            withToken:false
        }
    })
}
















