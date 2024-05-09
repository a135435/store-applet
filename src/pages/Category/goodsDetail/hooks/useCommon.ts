import { ref, computed } from "vue";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { useRectInfo } from "@/hooks";
import {
  navigateBack,
  navigateTo,
  reLaunch,
} from "@/routes/utils/navigateUtils";
type PageType = "cart" | "login";
export default function () {
  const { rectInfo } = useRectInfo();
  const handleBack = () => {
    navigateBack();
  };
  const jumpToUrl = (type:PageType ) => {
    const urlMap = {
      cart: RouteName.Cart,
      login: RouteName.Login,
    };
    const url = urlMap[type];
    if (type === "cart") {
      reLaunch({
        url,
      });
    } else {
      navigateTo({
        url,
      });
    }
  };
  const customStyle = computed(() => {
    return {
      paddingTop: `${rectInfo.value.mTSize}px`,
      height: `${rectInfo.value.rectbtnHeight}px`,
    };
  });
  return {
    handleBack,
    jumpToUrl,
    customStyle,
  };
}
