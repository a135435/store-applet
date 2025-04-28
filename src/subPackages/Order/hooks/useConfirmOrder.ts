import { PrescriptionToEditPres } from "@/services/api/prescription";
import { navigateTo, redirectTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { isEmpty } from "@/utils/isUtils";
import { routesMap } from "@/routes/maps";
// 开方订单信息
interface OrderInfo {
  orderCode: string;
  placeOrder?: 0 | 1;
  presId?: string;
}

export default function useConfirmOrder() {
  /** 判断当前是不是在确认订单页面 */
  const isConfirmOrder = () => {
    const pages = getCurrentPages();
    const currentPage = pages[pages.length - 1];    
    return currentPage.route === routesMap[RouteName.OrderConfirm].path;
  };

  /** 查看处方 */
  const toViewPrescription = (
    presLink: string,
    orderInfo: OrderInfo = { orderCode: "", placeOrder: 0, presId: "" }
  ) => {
    if (isEmpty(presLink)) {
      toEditPrescription(orderInfo.orderCode, orderInfo.placeOrder);
    } else if (presLink == "store") {
      if (orderInfo.presId) {
        navigateTo({
          url: RouteName.PrescriptionForm,
          props: {
            id: orderInfo.presId,
            placeOrderKey: orderInfo.placeOrder,
          },
        });
      } else {
        toEditPrescription(orderInfo.orderCode, orderInfo.placeOrder);
      }
    } else {
      redirectTo({
        url: RouteName.Webview,
        props: {
          src: encodeURIComponent(presLink),
          title: "开处方",
        },
      });
    }
  };

  /** 处方药去开处方 */
  const toEditPrescription = (orderCode: string, placeOrder: 0 | 1 = 0) => {
    const jumpTo = isConfirmOrder() ? redirectTo : navigateTo;
    uni.showLoading({
      mask: true,
      title: "加载中...",
    });
    PrescriptionToEditPres(orderCode)
      .then((res) => {
        if (res.isSelfDevSystem == 1) {
          jumpTo({
            url: RouteName.Prescription,
            props: {
              orderInfo: encodeURIComponent(
                JSON.stringify(res.appletCartItemDTOS)
              ),
              type: 1,
              orderId: res.orderId,
              placeOrder,
            },
          });
        } else {
            
          jumpTo({
            url: RouteName.Webview,
            props: {
              src: encodeURIComponent(res.presLink),
              title: "开处方",
            },
          });
        }
        wx.hideLoading({ noConflict: true });
      })
      .catch((err) => {
        uni.showToast({
          title: `${err}`,
          icon: "none",
          mask: true,
        });
        if (isConfirmOrder()) {
          setTimeout(() => {
            redirectTo({
                url: RouteName.OrderDetail,
                props: {
                    orderCode,
                    placeOrder,
                },
            });
          }, 1500);
        }
        wx.hideLoading({ noConflict: true });
      });
  };
  return {
    toEditPrescription,
    toViewPrescription,
  };
}
