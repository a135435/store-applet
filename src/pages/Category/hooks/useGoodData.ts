import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import { cartAdd, cartUpdateNumber, cartDel } from "@/services/api/product";
import { queryGoodsList, queryGoodslistAndLogin,queryGoodslistSearch } from "@/services/api/product";
import { isNullOrUnDef } from "@/utils/isUtils";
interface PageVo {
  current: number;
  size: number;
  total: number;
}
export default function (modal: Ref<any>, token: Ref<string>) {
  const pageVo = reactive<PageVo>({
    current: 1,
    size: 20,
    total: 0,
  });
  const goodsLoading = ref<boolean>(false);
  const goodsList = ref<any[]>([]);
  const getGoodsList = async () => {
    try {
      goodsLoading.value = true;
      const params = {
        data: {
          cateId: modal.value.activeKey,
          type:1
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      // const api = token.value ? queryGoodslistAndLogin : queryGoodsList;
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
