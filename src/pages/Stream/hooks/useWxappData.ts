import { ref, reactive, computed } from "vue";
import { getBindWxapps, getDefaultWxapp } from "@/services/api/S";
import { storeToRefs } from "pinia";
import useCommon from "@/hooks/useCommon";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
export function useWxappData() {
  const { jumpToUrl } = useCommon();
  const { unionId, token } = storeToRefs(useUserInfoStoreWithoutSetup());
  //会员绑定的公众号11
  const bindWxappList = ref([]);
  //默认公众号
  const defaultWxappList = ref({});
  const loading = ref<boolean>(false);
  const wxappList = computed(() => {
    if(bindWxappList.value.length){
      return bindWxappList.value
    }
    if (Object.keys(defaultWxappList.value).length) {
      return [defaultWxappList.value]
    }
    return []
  });
  const getWxappList = async () => {
    try {
      const res = await getBindWxapps(encodeURIComponent(unionId.value));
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
      const res = await getDefaultWxapp(encodeURIComponent(unionId.value));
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
