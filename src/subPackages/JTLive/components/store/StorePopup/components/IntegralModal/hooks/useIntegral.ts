/**
 * @module components/store/StorePopup/components/IntegralModal/hooks/useIntegral
 * @description useIntegral 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * useIntegral 相关功能
 */

import { ref, computed, watch, reactive } from "vue";
import type { Ref } from "vue";
import { filterSkuMinIntegral } from "@/utils/S/storeUtils";
import { integralConfirmOrder } from "@/services/api/S/product";
import type { GoodsDetailRouteParams } from "@/subPackages/JTLive/components/store/StorePopup/types";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
interface Props {
  goodsInfo: Ref<any>;
  /**是否监听商品数据 */
  isWatchGoods?: boolean;
}

export type BtnType = "cart" | "shop";

export default function ({ goodsInfo, isWatchGoods = true }: Props) {
  const cartNum = ref<number>(1);
  const curSku = ref<string>("");
  const isLoading = ref<boolean>(false);
  const skuList = computed<any[]>(() => {
    let list = goodsInfo.value?.appletPointSpecDTOS || [];
    return list.map((item) => {
      return {
        ...item,
        disabled:
          !item.availStocks ||
          item.isDeleted == 1 ||
          goodsInfo.value.isPublish == 0,
      };
    });
  });
  const curGoodsInfo = computed(() => {
    const info = skuList.value.find((item) => item.id == curSku.value) || {};
    return {
      ...info,
      availStocks: info?.availStocks || 0,
      exchangePrice: info?.exchangePrice || 0,
      upper: info?.upper || 0,
    };
  });
  const handleSaveCheck = () => {
    if (goodsInfo.value.isPublish == 0) {
      uni.showToast({
        title: "商品已下架！",
        icon: "none",
      });
      return;
    }
    if (!curSku.value) {
      uni.showToast({
        title: "请选择规格！",
        icon: "none",
      });
      return false;
    }
    if (curGoodsInfo.value.isDeleted == 1) {
      uni.showToast({
        title: "规格已删除！",
        icon: "none",
      });
      return false;
    }
    if (
      !curGoodsInfo.value.availStocks ||
      cartNum.value > curGoodsInfo.value.availStocks
    ) {
      uni.showToast({
        title: "库存不足",
        icon: "none",
      });
      return false;
    }
    if (!curGoodsInfo.value.upper || cartNum.value > curGoodsInfo.value.upper) {
      uni.showToast({
        title: `购买上限为${curGoodsInfo.value.upper}，不能超过购买上限！`,
        icon: "none",
      });
      return false;
    }
    if (!curGoodsInfo.value.exchangePoints) {
      uni.showToast({
        title: "积分不足",
        icon: "none",
      });
      return false;
    }
    return true;
  };
  /**订单确定 */
  const handleConfirmOrder = async (
    callback?: (info?: GoodsDetailRouteParams) => void
  ) => {
    if (!handleSaveCheck()) {
      return;
    }
    try {
      isLoading.value = true;
      const params = {
        data: curSku.value,
      };
      uni.showLoading({
        title: "",
        mask: true,
      });
      const orderInfo = await integralConfirmOrder(params);
      uni.hideLoading();
      const routeProps: GoodsDetailRouteParams = {
        orderInfo,
        isIntegral: GoodsExistIntegralEnum.Exist,
      };
      callback && callback(routeProps);
    } catch (error) {
      uni.showToast({
        title: `${error}`,
        icon: "none",
      });
    } finally {
      isLoading.value = false;
    }
  };

  const setMinSkuData = () => {
    const info = filterSkuMinIntegral(skuList.value);
    curSku.value = info.id;
  };

  //初始化sku数据
  watch(
    () => goodsInfo.value,
    () => {
      if (!isWatchGoods) {
        return;
      }
      curSku.value = "";
      setMinSkuData();
    },
    {
      deep: true,
    }
  );
  return {
    curSku,
    cartNum,
    curGoodsInfo,
    skuList,
    isLoading,
    setMinSkuData,
    handleConfirmOrder,
  };
}
