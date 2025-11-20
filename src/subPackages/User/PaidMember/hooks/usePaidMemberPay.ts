import {
  paidMemberWXPay,
  paidMemberQueryOrderPayment,
} from "@/services/api/user";
import { GetRequestNo, GetPayStatus } from "@/services/api/payment";
import { isNUllString } from "@/utils/isUtils";
import { navigateBack } from "@/routes/utils/navigateUtils";

export function usePaidMemberPay(callBack) {
  interface ResponseObject {
    appId?: null | string;
    nonceStr?: null | string;
    package?: null | string;
    paySign?: null | string;
    signType?: null | string;
    timeStamp?: null | string;
    [property: string]: any;
  }
  // 微信支付请求
  const paidMemberWXPayFn = (orderCode: string) => {
    GetRequestNo()
      .then((requestNo) => {
        paidMemberWXPay(orderCode, requestNo)
          .then((res) => {
            console.log(res, "res");
            paymentFn(res.response, res.orderCode);
          })
          .catch((err) => {
            uni.showToast({
              title: `支付失败:${err}`,
              icon: "none",
            });
          });
      })
      .catch((err) => {
        uni.showToast({
          title: `获取幂等性id失败${err}`,
          icon: "none",
        });
      });
  };

  /** 发起微信支付 */
  const paymentFn = (response: ResponseObject, orderCode: string) => {
    uni.requestPayment({
      provider: "wxpay",
      orderInfo: "",
      timeStamp: response.timeStamp,
      nonceStr: response.nonceStr,
      package: response.packageVal,
      signType: response.signType,
      paySign: response.paySign,
      success(res) {
        getPayStatusFn(orderCode);
      },
      fail(err) {
        console.log(err, "支付错误回调");
        wx.hideLoading({ noConflict: true });
        uni.showToast({
          title: "支付失败",
          icon: "error",
          mask: true,
        });
      },
    });
  };

  /**
   * @param orderCode 订单编号
   * @description 获取支付状态
   */
  const getPayStatusFn = async (orderCode: string): Promise<void> => {
    uni.showLoading({
      title: "支付结果查询中...",
      mask: true,
    });
    var num = 0;
    getStatus();
    function getStatus() {
      GetPayStatus({ orderCode })
        .then((res) => {
          console.log(res, "支付状态查询");
          if (!isNUllString(res.state)) {
            uni.hideLoading();
            uni.showToast({
              title: res.stateDesc,
              icon: "none",
            });
            setTimeout(() => {
              //   jumpToOrder(orderCode,res.origin,res.state)
            }, 500);
          } else {
            throw new Error("未获取到支付状态");
          }
        })
        .catch((err) => {
          num += 1;
          if (num < 5) {
            setTimeout(() => {
              getStatus();
            }, 1000);
          } else {
            getQueryOrderPayment(orderCode);
          }
        });
    }
  };

  // 主动获取支付状态
  const getQueryOrderPayment = (orderCode: string) => {
    paidMemberQueryOrderPayment(orderCode)
      .then((res) => {
        uni.hideLoading();
        if (res.state == "SUCCESS") {
          setTimeout(() => {
            callBack();
          }, 500);
        } else {
          uni.showToast({
            title: "查询失败",
            icon: "error",
            mask: true,
          });
        }
      })
      .catch((err) => {
        uni.hideLoading();
        uni.showToast({
            title: "获取支付结果失败，请稍后重试",
            icon: "error",
            mask: true,
          });
        setTimeout(() => {
          navigateBack();
        }, 500);
      });
  };

  return {
    paidMemberWXPayFn,
  };
}
