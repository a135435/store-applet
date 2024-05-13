import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import { queryGoodslistAndLogin,queryGoodsList } from "@/services/api/product";
import { isNullOrUnDef } from "@/utils/isUtils";
import { userInfoStore } from "@/stores/modules/user";
import { storeToRefs } from "pinia";
interface PageVo {
  current: number;
  size: number;
  total: number;
}
interface GoodsProps {
  type: 1 | 2;
  isUseToken: boolean;
  modal?: Ref<any>;
}
export default function (props:GoodsProps) {
  const { type, isUseToken, modal } = props;
  const { token } = storeToRefs(userInfoStore())
  const pageVo = reactive<PageVo>({
    current: 1,
    size: 30,
    total: 0,
  });
  const goodsLoading = ref<boolean>(false);
  const goodsList = ref<any[]>([]);
  const getGoodsList = async () => {
    try {
      goodsLoading.value = true;
      const params:any = {
        data: {
          type,
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      if(modal){
        if(modal.value.activeKey){
          params.data.cateId = modal.value.activeKey
        }
      }
      const api = isUseToken && token.value ? queryGoodslistAndLogin : queryGoodsList;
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
