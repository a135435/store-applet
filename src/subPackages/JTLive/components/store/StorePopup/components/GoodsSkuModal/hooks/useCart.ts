/**
 * @module components/store/StorePopup/components/GoodsSkuModal/hooks/useCart
 * @description useCart 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * useCart 相关功能
 */

import { ref, computed, watch, reactive } from "vue";
import type { Ref } from "vue";
import { isNullOrUnDef } from "@/utils/isUtils";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import {
  contrastMinPriceSku,
  filterSkuMinIntegral,
} from "@/utils/S/storeUtils";
import type {
  GoodsDetailRouteParams,
  GoodsExistIntegralType,
} from "@/subPackages/JTLive/components/store/StorePopup/types";
import { nonPres } from "@/services/api/S/product";
import {
  retryOn429,
  RETRY_COUNTDOWN_SECONDS,
} from "@/subPackages/JTLive/utils/retryOn429";
interface Props {
  goodsInfo: Ref<any>;
  isWatchGoods?: boolean;
  productIdField?: string;
  existIntegral?: Ref<GoodsExistIntegralType>;
}

export type BtnType = "cart" | "shop";

export default function ({
  goodsInfo,
  isWatchGoods = true,
  productIdField = "id",
  existIntegral,
}: Props) {
  const cartNum = ref<number>(1);
  const curSku = ref<string>("");
  const isLoading = ref<boolean>(false);
  const skuList = computed<any[]>(() => {
    let list = [];
    if (existIntegral?.value == GoodsExistIntegralEnum.Exist) {
      list = goodsInfo.value?.appletPointSpecDTOS || [];
    } else {
      list = goodsInfo.value?.appletProductSpecDTOList || [];
    }
    list = JSON.parse(JSON.stringify(list));
    //添加规格最小售价
    list.forEach((item) => {
      item.minPrice = item.price;
      if (
        !isNullOrUnDef(item.activityPrice) &&
        item.activityPrice < item.price
      ) {
        item.minPrice = item.activityPrice;
      }
    });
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
    let info = skuList.value.find((item) => item.id == curSku.value) || {};
    return {
      ...info,
      availStocks: info?.availStocks || 0,
      price: info?.price || 0,
      minPrice: info?.minPrice || 0,
      exchangePrice: info?.exchangePrice || 0,
      upper: info?.upper || 0,
    };
  });
  //可省价格
  const discountPrice = computed(() => {
    const price = curGoodsInfo.value.price || 0;
    const activePrice = curGoodsInfo.value.activityPrice || 0;
    const result = price - activePrice;
    return (result / 100).toFixed(2);
  });
  //是否存在活动价格
  const isExistActivePrice = computed(() => {
    return !isNullOrUnDef(curGoodsInfo.value.activityPrice);
  });
  //立即购买添加购物车
  const handleCartPreOrderAdd = async (
    callback?: (params: GoodsDetailRouteParams) => void
  ) => {
    try {
      const params = {
        data: {
          cartItemVOList: [
            {
              productId: goodsInfo.value[productIdField],
              count: cartNum.value,
              specId: curSku.value,
              type: goodsInfo.value.type,
              version: curGoodsInfo.value.version,
              isVirtual: goodsInfo.value.isVirtual || 0,
            },
          ],
        },
      };
      isLoading.value = true;
      console.log('立即购买添加购物车 nonPres',params)
      const notPresRes = await retryOn429(() => nonPres(params), {
        countdownSeconds: RETRY_COUNTDOWN_SECONDS,
      });
      const routeInfo: GoodsDetailRouteParams = {
        orderInfo: notPresRes,
        isIntegral: GoodsExistIntegralEnum.NotExist,
      };
      callback && callback(routeInfo);
    } catch (err) {

      console.log(err, "立即购买添加购物车 retryOn429 error");

      let errorCode = String(err.data?.code || '')
      let errorMessage = err.data?.message || err.data?.msg  || err.errMsg || `下单失败:${errorCode}`

      uni.showToast({
        title: `${errorMessage}`,
        icon: "none",
        mask: true,
      });


    } finally {
      isLoading.value = false;
    }
  };
  const handleSave = (callback?: (info: any) => void) => {
    if (goodsInfo.value.isPublish == 0) {
      uni.showToast({
        title: `商品已下架！`,
        icon: "none",
      });
      return;
    }
    if (!curSku.value) {
      uni.showToast({
        title: `请选择规格！`,
        icon: "none",
      });
      return;
    }
    if (curGoodsInfo.value.isDeleted == 1) {
      uni.showToast({
        title: `规格已删除！`,
        icon: "none",
      });
      return;
    }
    if (curGoodsInfo.value.price <= 0) {
      uni.showToast({
        title: `商品价格低于0，无法下单！`,
        icon: "none",
      });
      return;
    }
    if (
      !curGoodsInfo.value.availStocks ||
      cartNum.value > curGoodsInfo.value.availStocks
    ) {
      uni.showToast({
        title: `库存不足`,
        icon: "none",
      });
      return;
    }
    if (!curGoodsInfo.value.upper || cartNum.value > curGoodsInfo.value.upper) {
      uni.showToast({
        title: `购买上限为${curGoodsInfo.value.upper}，不能超过购买上限！`,
        icon: "none",
      });
      return;
    }
    handleCartPreOrderAdd(callback);
  };

  const setMinSkuData = () => {
    let info: any = {};
    if (existIntegral?.value == GoodsExistIntegralEnum.Exist) {
      info = filterSkuMinIntegral(skuList.value);
    } else {
      info = contrastMinPriceSku(skuList.value);
    }
    curSku.value = info.id;
  };
  const setSkuInfo = (skuId: string) => {
    curSku.value = skuId;
  };

  //初始化sku数据
  watch(
    () => goodsInfo.value,
    () => {
      //初始化sku参数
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
    handleSave,
    curSku,
    cartNum,
    curGoodsInfo,
    skuList,
    discountPrice,
    isExistActivePrice,
    setMinSkuData,
    setSkuInfo,
    isLoading
  };
}
