import { ref, computed } from "vue";
import { useRectInfo } from "@/hooks";
import { navigateBack, navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
type JunmpType =
  | "Cate"
  | "Therapy"
  | "GoodsDetail"
  | "Login"
  | "Search"
  | "Prescription"
  | "Cart"
  | "UserVerify"
  | "OrderConfirm";
export default function () {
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
    };
    navigateTo({
      url: urlMap[type],
      props: {
        ...info,
      },
    });
  };

  const contactUs = (e) => {
    console.log('客服信息',e)
  }

  const openCustomerService = ()=> {
    uni.openCustomerServiceChat({
      corpId: 'wx39e3ab933524e1c2', // 企业ID
      extInfo: {
        url:''
      },
      success: function () {
        console.log('客服会话打开成功');
      },
      fail: function (res) {
        console.log('客服会话打开失败', res);
      }
    });
  }

  const handleBack = () => {
    navigateBack();
  };
  return {
    customStyle,
    rectInfo,
    jumpToUrl,
    handleBack,
    contactUs,
    openCustomerService,
  };
}
