import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import { queryGoodslistSearch } from "@/services/api/product";
interface PageVo {
  current: number;
  size: number;
  total: number;
}
export function useProgramaData(modal: Ref<any>) {
  const pageVo = reactive<PageVo>({
    current: 1,
    size: 30,
    total: 0,
  });
  const programaVal = reactive({
    name: "严选会",
    img: "https://img0.baidu.com/it/u=2895902758,4240700774&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800",
    id: "1111",
  });
  const programaLoading = ref<boolean>(false);
  const programaList = ref<any[]>([
    {
      img: "https://img0.baidu.com/it/u=2895902758,4240700774&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800",
      name: "严选会",
      id: "1111",
    },
    {
      img: "https://img0.baidu.com/it/u=2895902758,4240700774&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800",
      name: "严选会",
      id: "111",
    },
    {
      img: "https://img0.baidu.com/it/u=2895902758,4240700774&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800",
      name: "严选会",
      id: "11111",
    },
    {
      img: "https://img0.baidu.com/it/u=2895902758,4240700774&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800",
      name: "严选会",
      id: "11",
    },
    {
      img: "https://img0.baidu.com/it/u=2895902758,4240700774&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800",
      name: "严选会",
      id: "111gsd1",
    },
  ]);
  const getProgramaList = async () => {
    try {
      programaLoading.value = true;
      const params: any = {
        data: {},
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      const { records, total } = await queryGoodslistSearch(params);
      pageVo.total = Number(total);
    } catch (e) {
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
        mask: true,
      });
    } finally {
      programaLoading.value = false;
    }
  };

  const loadGoodsData = () => {
    if (pageVo.current * pageVo.size < pageVo.total && !programaLoading.value) {
      pageVo.current++;
      getProgramaList();
    }
  };
  const reloadGoodsData = () => {
    programaList.value = [];
    pageVo.current = 1;
    pageVo.total = 0;
    getProgramaList();
  };
  return {
    programaList,
    getProgramaList,
    loadGoodsData,
    reloadGoodsData,
    programaLoading,
    programaVal,
  };
}
