import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import { storeToRefs } from "pinia";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import { getLiveCourseList } from "@/services/api/S/wxapp";
interface PageVo {
  current: number;
  size: number;
  total: number;
}
export function useSearchData(modal: Ref<any>) {
  const userStore = useUserInfoStoreWithoutSetup();
  const {unionId} = storeToRefs(userStore)
  const pageVo = reactive<PageVo>({
    current: 1,
    size: 30,
    total: 0,
  });
  const isLoading = ref<boolean>(false);
  const liveData = ref<any[]>([]);
  const getList = async () => {
    try {
      isLoading.value = true;
      const params: any = {
        data: {
          tab: modal.value.tab,
          wxappEntityId: modal.value.wxappEntityId,
          unionId: unionId.value,
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      const { records, total } = await getLiveCourseList(params);
      if(pageVo.current === 1) {
        liveData.value = records;
      }else{
        liveData.value.push(...records);
      }
      pageVo.total = Number(total);
    } catch (e) {
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
        mask: true,
      });
    } finally {
      isLoading.value = false;
    }
  };

  const loadData = () => {
    if (pageVo.current * pageVo.size < pageVo.total && !isLoading.value) {
      pageVo.current++;
      getList();
    }
  };
  const reloadData = () => {
    liveData.value = [];
    pageVo.current = 1;
    pageVo.total = 0;
    getList();
  };
  return {
    liveData,
    getList,
    loadData,
    reloadData,
    isLoading,
  };
}
