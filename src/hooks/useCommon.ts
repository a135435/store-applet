import { ref, computed } from "vue";
import { useRectInfo } from "@/hooks";
import { isString } from "@/utils/isUtils";
import {
  navigateBack,
  navigateTo,
  reLaunch,
  switchTab
} from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
export type JunmpType =
  | "Cate"
  | "Home"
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
  | "PointsExchange"
type JumpSwitchType = 
  | "Home"
  | "IntegralHome"
  | "Cart"
  | "User"
  | "Therapy"
export default function () {
  const urlMap = {
    Search: RouteName.Search,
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
    PointsRecord:RouteName.PointsRecord,
    PointsExchange:RouteName.PointsExchange,
    IntegralHome: RouteName.IntegralHome,
    User: RouteName.User,
  };
  const urlSwitchMap = {
    Home: RouteName.Home,
    IntegralHome: RouteName.IntegralHome,
    Cart: RouteName.Cart,
    User: RouteName.User,
    Therapy: RouteName.Therapy,
  }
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

  const jumpSwitchUrl = (type: JumpSwitchType) => {
    switchTab({
      url: urlSwitchMap[type],
    })
  }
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
    jumpSwitchUrl,
    handleBack,
    contactUs,
  };
}
