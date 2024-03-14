import {JRequest} from "@/services/index"

//签名发送
const enum OrderApiEnum{
    OrderList="/applet/order/queryOrderByStatus",

}


export interface OrderListParams {
    data:{
        status:any
    };
    pageVO: {
        current: number;
        size: number;
    };
}
export async function OrderList(params:OrderListParams){
    return JRequest.post({
        url:`${OrderApiEnum.OrderList}`,
        params,
        requestConfig:{
            withToken:false
        }
    })
}