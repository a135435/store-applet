import { ref, reactive, computed } from "vue";
import { getBindWxapps, getDefaultWxapp } from "@/services/api/S";
import { storeToRefs } from "pinia";
import useCommon from "@/hooks/useCommon";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
export function useWxappData() {
  const { jumpToUrl } = useCommon();
  const { unionId } = storeToRefs(useUserInfoStoreWithoutSetup());
  //会员绑定的公众号
  const bindWxappList = ref([]);
  //默认公众号
  const defaultWxappList = ref([]);
  const loading = ref<boolean>(false);
  const wxappList = computed(() => {
    if (bindWxappList.value.length > 0) {
      return bindWxappList.value;
    } else {
      return defaultWxappList.value;
    }
  });
  const getWxappList = async () => {
    try {
      const res = await getBindWxapps(unionId.value);
      bindWxappList.value = res;
    } catch (error) {
      uni.showToast({
        title: `获取失败：${error}`,
        icon: "none",
        duration: 2000,
      });
    }
  };
  const getDefaultWxappList = async () => {
    try {
      const res = await getDefaultWxapp(unionId.value);
      defaultWxappList.value = res;
    } catch (error) {
      uni.showToast({
        title: `获取失败：${error}`,
        icon: "none",
        duration: 2000,
      });
    }
  };
  const getWxData = async () => {
    console.log(token.value, "token.value");
    if (!token.value) {
      uni.showToast({
        title: `请先登录`,
        icon: "none",
        duration: 2000,
      });
      setTimeout(() => {
        jumpToUrl("Login");
      }, 2000);
      return;
    }
  console.log(userInfo.value.encryptUnionId, "userInfo.value.encryptUnionId");

    bindWxappList.value = [];
    defaultWxappList.value = [];
    getWxappList();
    getDefaultWxappList();
  };
  return {
    wxappList,
    getWxData,
    loading,
  };
}
