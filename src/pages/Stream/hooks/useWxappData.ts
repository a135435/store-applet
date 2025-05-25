import { ref, reactive, computed, type Ref } from "vue";
import { getBindWxapps, getDefaultWxapp } from "@/services/api/S";
import { isObject } from "@/utils/isUtils";
import { storeToRefs } from "pinia";
import useCommon from "@/hooks/useCommon";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
export function useWxappData(modal: Ref<any>) {
  const { jumpToUrl } = useCommon();
  const { unionId, token } = storeToRefs(useUserInfoStoreWithoutSetup());
  //会员绑定的公众号
  const wxappList = ref([]);
  const loading = ref<boolean>(false);
  const getWxappList = async () => {
    try {
      const res = await getBindWxapps(unionId.value);
      wxappList.value = res;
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
      //默认选择
      if (isObject(res) && res.id) {
        modal.value.wxappEntityId = res.id;
        modal.value.name = res.name;
        modal.value.wxappId = res.wxappid;
      }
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
    wxappList.value = [];
    getWxappList();
    getDefaultWxappList();
  };
  return {
    wxappList,
    getWxData,
    loading,
  };
}
