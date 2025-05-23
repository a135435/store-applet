import { ref, reactive, computed } from "vue";
import { getBindWxapps, getDefaultWxapp } from "@/services/api/S";
import { useUserStoreWithoutSetup } from "@/stores/S/user";
export function useWxappData() {
  const userStore = useUserStoreWithoutSetup();
  const unionId = userStore.userInfo? userStore.userInfo.unionId :'';
  console.log(userStore.userInfo,'userStore');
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
      const res = await getBindWxapps(unionId);
      bindWxappList.value = res;
    } catch (error) {
      uni.showToast({
        title: `获取失败：${error}`,
        icon: "none",
        duration:2000
      });
    }
  };
  const getDefaultWxappList = async () => {
    try {
      const res = await getDefaultWxapp(unionId);
      defaultWxappList.value = res;
    } catch (error) {
      uni.showToast({
        title: `获取失败：${error}`,
        icon: "none",
        duration:2000
      });
    }
  };
  const getWxData = async () => {
    bindWxappList.value = [];
    defaultWxappList.value = [];
    getWxappList();
    getDefaultWxappList();
  }
  return {
    wxappList,
    getWxData,
    loading
  };
}
