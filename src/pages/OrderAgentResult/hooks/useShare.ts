import { onShareAppMessage } from '@dcloudio/uni-app'
import shareLogo from "@/static/images/order/shareLogo.png"

interface paramsType {
    title:string,
    orderCode:string,
}
/**
 * 
 * @param params.title 分享标题
 * @param params.orderCode 订单编号 
 * @returns 返回一个分享方法 使用的页面需声明onShareAppMessage变量
 */
export default function useShare (params:paramsType){
    return onShareAppMessage((res) => {
        return {
            title: params.title,
            path: `/pages/Order/Details/OrderDetails?orderCode=${params.orderCode}`,
            imageUrl: shareLogo
        }
    })
}