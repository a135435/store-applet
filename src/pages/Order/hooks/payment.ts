import { ref , reactive } from "vue" 
import { GetPayStatus } from "@/services/api/payment"
import { isNUllString } from "@/utils/isUtils"
import { navigateTo, redirectTo } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';
export function UserPayment () {
    interface ResponseObject {
        appId?: null | string;
        nonceStr?: null | string;
        package?: null | string;
        paySign?: null | string;
        signType?: null | string;
        timeStamp?: null | string;
        [property: string]: any;
    }
    /**
     * @param response 预支付参数
     * @param orderCode 订单编号
     * @description 调起微信支付
     */
    const paymentFn = (response:ResponseObject,orderCode:string):void => {
        uni.requestPayment({
            provider:'wxpay',
            orderInfo: '',
            timeStamp: response.timeStamp,
            nonceStr: response.nonceStr,
            package: response.packageVal,
            signType: response.signType,
            paySign: response.paySign,
            success(res) {
                console.log(res,'支付success回调');
                getPayStatusFn(orderCode)
            },
            fail(res) { 
                console.log(res,'支付fail回调');
                uni.showToast({
                    title: '支付失败',
                    icon: 'error',
                    mask: true
                })
                setTimeout(() => {
                    jumpToOrder(orderCode)
                }, 500);
            }
        })
    }

    /**
     * @param orderCode 订单编号
     * @description 获取支付状态
     */
    const getPayStatusFn = async (orderCode:string):Promise<void> => {
        uni.showLoading({
            title: '支付结果查询中...',
            mask: true
        })
        const timer = setInterval(async () => {
            GetPayStatus({orderCode}).then(res => {
                console.log(res,'支付状态查询');
                if (!isNUllString(res.state)) {
                    clearInterval(timer)
                    uni.hideLoading()
                    uni.showToast({
                        title: res.stateDesc,
                        icon: 'none',
                    })
                    setTimeout(()=>{
                        jumpToOrder(orderCode)
                    },500)
                }
            }).catch(err => {
                console.log(err,'支付状态查询失败');
                clearInterval(timer)
                jumpToOrder(orderCode)
            })
        },1000)
    }

    // 跳转订单页
    const jumpToOrder = (orderCode:string) => {
        // uni.redirectTo({ url: '/pages/Order/Details/OrderDetails?orderCode='+orderCode })
        redirectTo({
			url: RouteName.OrderDetail,
			props: {
				orderCode
			}
		})
    }

    return {
        paymentFn
    }
}

