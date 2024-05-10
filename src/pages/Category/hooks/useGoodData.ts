import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import { cartAdd, cartUpdateNumber, cartDel } from "@/services/api/product";
import { queryGoodsList, queryGoodslistAndLogin } from "@/services/api/product";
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
  const goodsList = ref<any[]>([
    {
      id:1,
      path:"https://img0.baidu.com/it/u=3841452719,2981751922&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715360400&t=1c9b280f2d50f4d2f537a69461584222",
      isPres:1,
      price:12,
      common:"步长制药",
      name:"板蓝根颗粒服用胶囊",
      sku:"120g/20粒",
      stock:100,
    },
    {
      id:2,
      path:"https://img0.baidu.com/it/u=3841452719,2981751922&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715360400&t=1c9b280f2d50f4d2f537a69461584222",
      isPres:1,
      price:12,
      common:"步长制药",
      name:"板蓝根颗粒服用胶囊",
      sku:"120g/20粒",
      stock:0,
    },
    {
      id:3,
      path:"https://img0.baidu.com/it/u=3841452719,2981751922&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715360400&t=1c9b280f2d50f4d2f537a69461584222",
      isPres:1,
      price:12,
      common:"步长制药",
      name:"板蓝根颗粒服用胶囊",
      sku:"120g/20粒",
      stock:100,
    },
  ]);
  const getGoodsList = async () => {
    try {
      goodsLoading.value = true;
      const params = {
        data: {
          cateId: modal.value.activeKey,
          // name:''
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      const api = token.value ? queryGoodslistAndLogin : queryGoodsList;
      const { records, total } = await api(params);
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
