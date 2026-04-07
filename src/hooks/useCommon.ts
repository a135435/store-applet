import { ref, computed } from "vue";
// 直接导入，避免循环依赖：hooks/index -> useCommon -> hooks/index
import useRectInfo from "./useRectInfo";
import { isString } from "@/utils/isUtils";
import {
  navigateBack,
  navigateTo,
  reLaunch,
  switchTab,
  redirectTo,
} from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
export type JumpType =
  | "GoodsDetail"
  | "Login"
  | "Search"
  | "Prescription"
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
  | "VideoMyPage"
  | "ListOfMedicalConsultations"
  | "ListOfPrescriptions"
  | "PrescriptionFormDetail"
  | "MedicalConsultationFormDetail"
  | "Message"
  | "Pay"
  | "InquiryChat"
  | "Demo"
  | "UserAddress"
  | "OrderDetail"
  | "Live"
  | "ContentArticle"
  | "ContentArticleDetail"
export type JumpSwitchType =
  | "Home"
  | "IntegralHome"
  | "Cart"
  | "User"
  | "Therapy"
  | "Cate"
  | "Video"
  | "Message"
  | "ContentArticle";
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
    OrderSupplementary: RouteName.OrderSupplementary,
    OrderAgent: RouteName.OrderAgent,
    PrescriptionList: RouteName.PrescriptionList,
    ListOfMedicalConsultations: RouteName.ListOfMedicalConsultations,
    MyDoctorList: RouteName.MyDoctorList,
    MyAppointment: RouteName.MyAppointment,
    AppointmentForMedicalConsultation: RouteName.AppointmentForMedicalConsultation,
    ListOfPrescriptions: RouteName.ListOfPrescriptions,
    PrescriptionFormDetail: RouteName.PrescriptionFormDetail,
    MedicalConsultationFormDetail: RouteName.MedicalConsultationFormDetail,
    Message: RouteName.Message,
    Order: RouteName.Order,
    LogisticsDetail: RouteName.LogisticsDetail,
    PointsRecord: RouteName.PointsRecord,
    PointsExchange: RouteName.PointsExchange,
    IntegralHome: RouteName.IntegralHome,
    User: RouteName.User,
    Video: RouteName.Video,
    VideoMyPage: RouteName.VideoMyPage,
    Inquiry: RouteName.Inquiry,
    Pay: RouteName.Pay,
    InquiryChat: RouteName.InquiryChat,
    Demo: RouteName.Demo,
    UserAddress: RouteName.UserAddress,
    OrderDetail: RouteName.OrderDetail,
    Live:RouteName.Live,
    ContentArticle:RouteName.ContentArticle,
    ContentArticleDetail:RouteName.ContentArticleDetail,
  };
  const urlSwitchMap = {
    Home: RouteName.Home,
    IntegralHome: RouteName.IntegralHome,
    Cart: RouteName.Cart,
    User: RouteName.User,
    Therapy: RouteName.Therapy,
    Cate: RouteName.Cate,
    Video: RouteName.Video,
    Message: RouteName.Message,
    ContentArticle:RouteName.ContentArticle,
  };
  const { setTabbarDisplay } = useTabbar();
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
  const jumpToUrl = (type: JumpType, info: any = {}) => {
    navigateTo({
      url: urlMap[type],
      props: {
        ...info,
      },
    });
  };
  const redirectToUrl = (type: JumpType, info: any = {}) => {
    redirectTo({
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
    });
  };
  /**
   *
   * @param type 跳转类型
   * @param info 参数
   * @param isDisplayTab 是否隐藏tabbar
   */
  const jumpLaunchUrl = (
    type: JumpSwitchType | JumpType,
    info: any = {},
    isDisplayTab: boolean = false
  ) => {
    const newPathMap = {
      ...urlMap,
      ...urlSwitchMap,
    };
    setTabbarDisplay(isDisplayTab);
    reLaunch({
      url: newPathMap[type],
      props: {
        ...info,
      },
    });
  };
  const handleBack = async (reNav?: any) => {
    try {
      await navigateBack();
    } catch (error) {
      console.log(error);
      if (!reNav || !isString(reNav)) {
        return;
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
    jumpLaunchUrl,
    redirectToUrl
  };
}
