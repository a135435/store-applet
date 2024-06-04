import { onShareAppMessage } from '@dcloudio/uni-app'
import shareLogo from "@/static/images/order/shareLogo.png"
import { shareOrder } from "@/services/api/placeOrder"

interface paramsType {
    title: string,
}
/**
 * 
 * @param params.title 分享标题
 * @param params.orderCode 订单编号 
 * @returns 返回一个分享方法 使用的页面需声明onShareAppMessage变量
 */
export default function useShare(params: paramsType) {
    return onShareAppMessage((target) => {
        console.log(target);
        if (target.from === 'button') {
            let orderCode = target.target.dataset.detail.orderCode;
            const promise = new Promise((resolve, reject) => {
                shareOrder(orderCode).then(res => {
                    console.log(res, '分享');
                    resolve({
                        title: params.title,
                        path: `/pages/Order/Details/OrderDetails?shareOrder=${res}`,
                        imageUrl: shareLogo,
                    })
                }).catch(err => {
                    uni.showToast(
                        {
                            title: `分享失败:${err}`,
                            icon: 'none',
                            duration: 2000
                        }
                    )
                    reject()
                })
            })
            return {
                promise
            }
        }
    })
}