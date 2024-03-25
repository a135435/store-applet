import { ref, watch, computed } from "vue";
import { goodsDetail } from "@/services/api/product";
export default function () {
  //已售数量
  const initSaled = ref<number>(0);
  const detailId = ref<string>(null);
  //商品数据
  const tempGoodsInfo = ref<any>({});
  //当前规格
  const curSku = ref<string>(null);
  const showSku = ref<boolean>(false);
  const goodsPrice = computed<number>(() => {
    let result = 0;
    if (curSku.value) {
      const info =
        tempGoodsInfo.value?.appletProductSpecDTOList?.find(
          (item) => item.id == curSku.value
        ) || {};
      result = info.price / 100;
    } else {
      result = 0;
    }
    return result;
  });
  //规则选择
  const changeSku = (id: string) => {
    if (id === curSku.value) {
      curSku.value = "";
      return;
    }
    curSku.value = id;
  };
  const getDetail = async () => {
    try {
      uni.showLoading({ title: "加载中", mask: true });
      const res = await goodsDetail(detailId.value);
      uni.hideLoading();
      tempGoodsInfo.value = res;
    } catch (e) {
      uni.hideLoading();
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
      });
    }
  };
  watch(
    () => tempGoodsInfo.value,
    () => {
      const skuList: any[] =
        tempGoodsInfo.value?.appletProductSpecDTOList || [];
      initSaled.value = skuList.reduce((pre, item) => {
        pre += item.initSaled;
        return pre;
      }, 0);
    },
    {
      deep: true,
    }
  );
  return {
    tempGoodsInfo,
    goodsPrice,
    initSaled,
    changeSku,
    curSku,
    showSku,
    detailId,
    getDetail,
  };
}
