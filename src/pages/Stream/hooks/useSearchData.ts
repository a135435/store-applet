import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import { queryGoodslistSearch } from "@/services/api/product";
import { GoodsSaleSceneEnum } from "@/enum/goodsTypeEnum";
interface PageVo {
  current: number;
  size: number;
  total: number;
}
export function useSearchData(modal: Ref<any>) {
  const pageVo = reactive<PageVo>({
    current: 1,
    size: 30,
    total: 0,
  });
  const goodsLoading = ref<boolean>(false);
  const goodsList = ref<any[]>([
    {
      type: 0,
      id: "2",
      createTime:"2024-10-8  15:00",
      name: "React Hooks最佳实践React Hooks最佳实践React Hooks最佳实践React Hooks最佳实践...React Hooks最佳实践React Hooks最佳实践......",
      time: "2024-10-8  15:00",
      img: "https://img0.baidu.com/it/u=2895902758,4240700774&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800",
    },
    {
      type: 1,
      id: "2a",
      createTime:"2024-10-8  15:00",
      name: "React Hooks最佳实践React Hooks最佳实践React Hooks最佳实践React Hooks最佳实践...React Hooks最佳实践React Hooks最佳实践......",
      time: "2024-10-8  15:00",
      img: "https://img0.baidu.com/it/u=2895902758,4240700774&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800",
    },
    {
      type: 2,
      id: "2ss",
      createTime:"2024-10-8  15:00",
      name: "React Hooks最佳实践React Hooks最佳实践React Hooks最佳实践React Hooks最佳实践...React Hooks最佳实践React Hooks最佳实践......",
      time: "2024-10-8  15:00",
      img: "https://img0.baidu.com/it/u=2895902758,4240700774&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800",
    },
    {
      type: 0,
      id: "2ww",
      createTime:"2024-10-8  15:00",
      name: "React Hooks最佳实践React Hooks最佳实践React Hooks最佳实践React Hooks最佳实践...React Hooks最佳实践React Hooks最佳实践......",
      time: "2024-10-8  15:00",
      img: "https://img0.baidu.com/it/u=2895902758,4240700774&fm=253&fmt=auto&app=120&f=JPEG?w=800&h=800",
    },
  ]);
  const getGoodsList = async () => {
    try {
      goodsLoading.value = true;
      const params: any = {
        data: {},
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      const { records, total } = await queryGoodslistSearch(params);
      goodsList.value = [...goodsList.value, ...records];
      pageVo.total = Number(total);
    } catch (e) {
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
        mask: true,
      });
    } finally {
      goodsLoading.value = false;
    }
  };

  const loadGoodsData = () => {
    if (pageVo.current * pageVo.size < pageVo.total && !goodsLoading.value) {
      pageVo.current++;
      getGoodsList();
    }
  };
  const reloadGoodsData = () => {
    goodsList.value = [];
    pageVo.current = 1;
    pageVo.total = 0;
    getGoodsList();
  };
  return {
    goodsList,
    getGoodsList,
    loadGoodsData,
    reloadGoodsData,
    goodsLoading,
  };
}
