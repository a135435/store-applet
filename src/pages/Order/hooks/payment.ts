import { ref, reactive } from "vue"
import { GetPayStatus, QueryOrderPayment } from "@/services/api/payment"
import { QueryOrderPayment as QueryOrderPaymentIntegral  } from "@/services/api/integralStore"
import { isNUllString } from "@/utils/isUtils"
import { navigateTo, redirectTo } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum"

export function UserPayment() {
    interface ResponseObject {
        appId?: null | string;
        nonceStr?: null | string;
        package?: null | string;
        paySign?: null | string;
        signType?: null | string;
        timeStamp?: null | string;
        [property: string]: any;
    }
    const isIntegralRef = ref<boolean>(false)
    /**
     * @param response 预支付参数
     * @param orderCode 订单编号
     * @description 调起微信支付
     */
    const paymentFn = (response: ResponseObject, orderCode: string, payType,isIntegral:GoodsExistIntegralEnum): void => {
        isIntegralRef.value = isIntegral == GoodsExistIntegralEnum.Exist
        uni.requestPayment({
            provider: 'wxpay',
            orderInfo: '',
            timeStamp: response.timeStamp,
            nonceStr: response.nonceStr,
            package: response.packageVal,
            signType: response.signType,
            paySign: response.paySign,
            success(res) {
                getPayStatusFn(orderCode, payType)
            },
            fail(res) {
                console.log(res,'支付错误回调');
                
                wx.getSystemInfo({
                    success: (res) => {
                        // 判断是不是移动设备
                        if (res.platform !== 'android' && res.platform !== 'ios') { getPayStatusFn(orderCode, payType) } else {
                            uni.showToast({
                                title: '支付失败',
                                icon: 'error',
                                mask: true
                            })
                        }
                    }
                });
            }
        })
    }

    /**
     * @param orderCode 订单编号
     * @description 获取支付状态
     */
    const getPayStatusFn = async (orderCode: string, payType): Promise<void> => {
        uni.showLoading({
            title: '支付结果查询中...',
            mask: true
        })
        var num = 0;
        getStatus()
        function getStatus() {
            
            GetPayStatus({ orderCode }).then(res => {
                console.log(res, '支付状态查询');
                if (!isNUllString(res.state)) {
                    uni.hideLoading()
                    uni.showToast({
                        title: res.stateDesc,
                        icon: 'none',
                    })
                    setTimeout(() => {
                        jumpToOrder(orderCode)
                    }, 500)
                } else {
                    throw new Error('未获取到支付状态')
                }
            }).catch(err => {
                num += 1
                if (num < 5) {
                    setTimeout(() => {
                        getStatus()
                    }, 1000)
                } else {
                    getQueryOrderPayment(orderCode, payType)
                }

            })
        }
    }

    // 主动获取支付状态
    const getQueryOrderPayment = (orderCode: string, payType) => {
        const params = {
            orderCode,
            payType
        }
        // const QueryOrderPaymentApi = is
        const QueryOrderPaymentApi = isIntegralRef.value ? QueryOrderPaymentIntegral : QueryOrderPayment
        QueryOrderPaymentApi(params).then(res => {

        }).catch(err => {

        }).finally(() => {
            uni.hideLoading()
            setTimeout(() => {
                jumpToOrder(orderCode)
            }, 500)
        })
    }

    // 跳转订单页
    const jumpToOrder = (orderCode: string) => {
        redirectTo({
            url: RouteName.OrderDetail,
            props: {
                orderCode,
                isIntegral:isIntegralRef.value ? GoodsExistIntegralEnum.Exist : GoodsExistIntegralEnum.NotExist
            }
        })
    }

    return {
        paymentFn
    }
}

