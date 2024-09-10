import { ref, computed } from "vue";
import { getPres } from "@/services/api/user";
import { RouteName } from '@/routes/enums/routeNameEnum';
import { navigateTo } from '@/routes/utils/navigateUtils';
export default function () {
  const recipeHintId = ref<string>(null);
  const handleRecipeHint = () => {
    navigateTo({
      url:RouteName.PrescriptionDetail,
      props:{
        id:recipeHintId.value
      }
    })
  };
  const getPresUse = async () => {
    try {
      const res = await getPres();
      recipeHintId.value = res?.id;
    } catch (error) {
      recipeHintId.value = null;
    }
  };
  const sideBarStyle = computed(() => {
    return {
      height:!recipeHintId.value?'calc(100vh * 0.9 - env(safe-area-inset-bottom))':'calc(100vh * 0.9 - 122rpx)'
      // height: !recipeHintId.value ? "100vh" : "calc(100vh - 122rpx)",
    };
  });
  const goodsBarStyle = computed(() => {
    return {
      height:!recipeHintId.value?'calc(100vh * 0.81)':'calc(100vh * 0.81 - 122rpx)'
      // height: !recipeHintId.value
      //   ? "calc(100vh * 0.93)"
      //   : "calc(100vh * 0.93 - 122rpx)",
    };
  });
  return {
    recipeHintId,
    handleRecipeHint,
    sideBarStyle,
    goodsBarStyle,
    getPresUse,
  };
}
