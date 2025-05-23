import { ref, reactive ,  defineEmits} from "vue"
import { GetPayStatus, QueryOrderPayment, WXpay, GetRequestNo } from "@/services/api/confirmOrder"
// import { QueryOrderPayment as QueryOrderPaymentIntegral } from "@/services/api/integralStore"
import { showDialog } from 'vant';
import { isNUllString } from "@/utils/isUtils"
// import { navigateTo, redirectTo } from '@/routes/utils/navigateUtils';
// import { RouteName } from '@/routes/enums/routeNameEnum';
import { PayTypeEnum, GoodsExistIntegralEnum } from '../type'
const isIntegralRef = ref<boolean>(false);  // 是否积分支付
import { useMessages } from "@/hooks/useMessage";
const message = useMessages()
// const originRef = ref<NowOrderType>(NowOrderType.StoreOrder);
export default function UserPayment(emits) {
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
    const paymentFn = (response: ResponseObject, orderCode: string): void => {

        WeixinJSBridge.invoke('getBrandWCPayRequest', {
            appId: response.appId,     //公众号ID，由商户传入     
            timeStamp: response.timeStamp,
            nonceStr: response.nonceStr,
            package: response.packageVal,
            signType: response.signType,
            paySign: response.paySign,
        },
            function (res) {
                console.log(res, '支付回调WeixinJSBridge');

                if (res.err_msg == "get_brand_wcpay_request:ok") {
                    //支付成功
                    getPayStatusFn(orderCode)
                } else if (res.err_msg == "get_brand_wcpay_request:cancel") {
                    //用户取消支付
                    reuseNum.value = 0
                    message.createMessageWarning("用户取消支付");
                } else if (res.err_msg == "get_brand_wcpay_request:fail") {
                    //支付失败
                    // message.createMessageError("支付失败")
                    showPayFailPopup("支付失败")
                }
            });

    }

    const isPendingStatus = ref(false);     // 是否等待支付状态（控制loading状态）
    const payStatus = ref(false);           // 是否支付成功
    const isInquireEnd = ref(false);        // 是否查询结束

    /**
     * @param orderCode 订单编号
     * @description 获取支付状态
     */
    const getPayStatusFn = async (orderCode: string): Promise<void> => {

        isPendingStatus.value = true;
        var num = 0;
        getStatus()
        function getStatus() {

            GetPayStatus({ orderCode }).then(res => {
                console.log(res, '支付状态查询');
                if (!isNUllString(res.state)) {
                    // uni.hideLoading()
                    isPendingStatus.value = false;
                    showStatusPopup(orderCode, res.state)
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
                    getQueryOrderPayment(orderCode)
                }

            })
        }
    }

    // 主动获取支付状态
    const getQueryOrderPayment = (orderCode: string) => {
        const params = {
            orderCode,
            payType: 1       // 暂时只支持线上支付一种支付方式
        }
        // const QueryOrderPaymentApi = isIntegralRef.value ? QueryOrderPaymentIntegral : QueryOrderPayment
        QueryOrderPayment(params).then(res => {
            // uni.hideLoading()
            showStatusPopup(orderCode, res.state)

        }).catch(err => {
            showStatusPopup(orderCode)
        })
    }
    const requestNoRef = ref('')    // 幂等性id
    const orderCodeRef = ref('')    // 订单编号
    const pageNotifyUrlRef = ref<string>('');   // 支付回调地址
    const payTypeRef = ref<PayTypeEnum>(PayTypeEnum.OnlinePay);    // 支付方式

    /**
     * @param orderCode 订单编号
     * @param requestNo 幂等性id
     * @param payType 支付方式 1：线上支付 2：积分支付 (默认在线支付可不传)
     * @param pageNotifyUrl 支付回调地址
     * @description 唤起微信支付
     *  */
    const WXPayFn = (orderCode: string, requestNo: string,pageNotifyUrl:string,payType:PayTypeEnum = PayTypeEnum.OnlinePay) => {
        requestNoRef.value = requestNo || requestNoRef.value;
        orderCodeRef.value = orderCode || orderCodeRef.value;
        pageNotifyUrlRef.value = pageNotifyUrl || pageNotifyUrlRef.value;
        WXpay({ 
            orderCode: orderCodeRef.value, 
            payType,
            pageNotifyUrl:pageNotifyUrlRef.value 
        }, requestNoRef.value).then(res => {
            paymentFn(res.response, res.orderCode,)
        }).catch(err => {
            console.log('wxPayCatch',err);
            isTwo409(err, payType == PayTypeEnum.OnlinePay ? WXPayFn : WXPayIntegralFn)
        })
    }
    //  积分订单微信支付 
    const WXPayIntegralFn = (orderCode: string, requestNo: string,pageNotifyUrl) => {
        WXPayFn(
            orderCode, 
            requestNo,
            pageNotifyUrl,
            PayTypeEnum.PointAndOnlinePay
        )
    }

    // 唤起订单状态弹窗
    const showStatusPopup = (orderCode: string, status: string = '') => {
        isInquireEnd.value = true;
        isPendingStatus.value = false;
        payStatus.value = status == "SUCCESS";
    }
    const reuseNum = ref(0)
    // 重复两次才报错
    const isTwo409 = (err, callback) => {
        // 重复两次就提示错误
        if (err?.includes('无幂等性') || err?.includes('已重复提交')) {
            if (reuseNum.value < 1) {
                reuseNum.value = reuseNum.value + 1
                GetRequestNoFn(callback)
            } else {
                reuseNum.value = 0;
                message.createMessageError(`${err}`)
            }
        } else {
            const text = err || '获取预支付信息失败'
            // message.createMessageError(`${text}`)
            // isLoading.value = false
            showPayFailPopup(text)
        }
    }

    // 重新获取请求单号
    const GetRequestNoFn = (callback) => {
        GetRequestNo().then((res) => {
            requestNoRef.value = res
            callback()
        }).catch((err) => {
            message.createMessageError(`获取幂等性id失败${err}`)
        })
    }

    // 展示支付失败弹窗并关闭popup
    const showPayFailPopup = (errMsg) => {
        showDialog({
            title: '提示',
            message: `${errMsg}`,
          }).then(() => {
            emits('closePopup')
          });
    }
    return {
        paymentFn,
        getPayStatusFn,
        WXPayFn,
        WXPayIntegralFn,
        isTwo409,
        payStatus,
        isPendingStatus,
        isInquireEnd,
        reuseNum,
        showStatusPopup,
        showPayFailPopup
    }
}


