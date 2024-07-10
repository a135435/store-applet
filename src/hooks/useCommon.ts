import { ref, computed } from "vue";
import { useRectInfo } from "@/hooks";
import { isString } from "@/utils/isUtils";
import {
  navigateBack,
  navigateTo,
  reLaunch,
} from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
export type JunmpType =
  | "Cate"
  | "Home"
  | "Therapy"
  | "GoodsDetail"
  | "Login"
  | "Search"
  | "Prescription"
  | "Cart"
  | "UserVerify"
  | "OrderConfirm"
  | "CancelDetail"
  | "RefundDetails"
  | "AfterSaleDetail"
  | "OrderAgent"
  | "OrderSupplementary"
  | "OrderAgentResult"
  | "Order"
  | "PrescriptionList"
  | "LogisticsDetail"
  | "PointsRecord"
export default function () {
  const urlMap = {
    Search: RouteName.Search,
    Therapy: RouteName.Therapy,
    GoodsDetail: RouteName.GoodsDetail,
    Login: RouteName.Login,
    Cate: RouteName.Cate,
    Prescription: RouteName.Prescription,
    Cart: RouteName.Cart,
    UserVerify: RouteName.UserVerify,
    OrderConfirm: RouteName.OrderConfirm,
    CancelDetail: RouteName.CancelDetail,
    RefundDetails: RouteName.RefundDetails,
    AfterSaleDetail: RouteName.AfterSaleDetail,
    Home: RouteName.Home,
    OrderSupplementary:RouteName.OrderSupplementary,
    PrescriptionList:RouteName.PrescriptionList,
    Order:RouteName.Order,
    LogisticsDetail:RouteName.LogisticsDetail,
    PointsRecord:RouteName.PointsRecord
  };
  const { rectInfo } = useRectInfo();
  const customStyle = computed(() => {
    return {
      paddingTop: `${rectInfo.value.mTSize}px`,
      paddingBottom: `${rectInfo.value.mBSize}px`,
      paddingLeft: `${rectInfo.value.mLSize}px`,
      paddingRight: `${
        rectInfo.value.rectbtnWidth + rectInfo.value.mLSize * 2
      }px`,
    };
  });
  const jumpToUrl = (type: JunmpType, info: any = {}) => {
    navigateTo({
      url: urlMap[type],
      props: {
        ...info,
      },
    });
  };

  const contactUs = (e) => {
    console.log("客服信息", e);
  };

  const handleBack = async (reNav?:any) => {
    try {
      await navigateBack();
    } catch (error) {
      console.log(error);
      if(!reNav || !isString(reNav)){
        return  
      }
      reLaunch({ url: urlMap[reNav] });
    }
  };
  return {
    customStyle,
    rectInfo,
    jumpToUrl,
    handleBack,
    contactUs,
  };
}
