import { ref, reactive } from "vue"
import { isNUllString } from "@/utils/isUtils"
import { navigateTo, redirectTo } from '@/routes/utils/navigateUtils';
export function OrderFn() {
    /**
     * @param wxPayNo  支付单号
     * @description 调起确认收货
     */
    const openBusinessFn = (wxPayNo: string): void => {
        //拉起确认收货组件
        if (wx.openBusinessView) {
            wx.openBusinessView({
                businessType: 'weappOrderConfirm',
                extraData: {
                    transaction_id: wxPayNo
                },
                success: e => {
                    console.log("e1", e)
                    if (e.extraData.status === 'success') {
                        // 用户确认收货成功，再执行自己的代码
                        // takeOrderHandle(order.orderId).finally(() => {
                        //   that.reload();
                        //   that.getOrderData();
                        // });
                    } else if (e.extraData.status === 'fail') {
                        // 用户确认收货失败
                        console.log('下单opedId和确认收货人的要一致')
                    } else if (e.extraData.status === 'cancel') {
                        // 用户取消
                        console.log('需要确定用户状态为待发货')
                    }
                },
                fail: e => {
                    console.log("e2", e)
                },
                complete: e => {
                    console.log("e3", e)
                    console.log("无论是否成功都会执行")
                }
            });
        } else {
            //引导用户升级微信版本
            uni.showToast({
                title: "请升级微信版本",
                duration: 3000,
                icon: "none",
            });
        }
    }

    return {
        openBusinessFn,
    }
}

