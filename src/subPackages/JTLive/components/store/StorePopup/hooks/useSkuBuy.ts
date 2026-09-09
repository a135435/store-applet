/**
 * @module components/store/StorePopup/hooks/useSkuBuy
 * @description useSkuBuy 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * useSkuBuy 相关功能
 */

import { ref, computed, watch, reactive } from "vue";
import type { Ref } from "vue";
import { nonPres, integralConfirmOrder } from "@/services/api/S/product";
import {
  retryOn429,
  RETRY_COUNTDOWN_SECONDS,
} from "@/subPackages/JTLive/utils/retryOn429";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import type {
  GoodsDetailRouteParams,
  GoodsExistIntegralType,
} from "@/subPackages/JTLive/components/store/StorePopup/types"
export interface OptionAdd {
  //购物车id
  id?: string;
  productId: string;
  specId: string;
  count: number;
  //商品类型
  type: number;
  //规格版本
  version: string;
  // 0:非虚拟商品 1:虚拟商品
  isVirtual: 0 | 1;
  isDeleted: 0 | 1;
  availStocks: number;
  price: number;
  upper: number;
  // 直播间商品上下架状态，供单规格直购链路统一校验。
  isPublish?: 0 | 1 | number | string;
  //积分
  exchangePoints: number;
  isIntegral: GoodsExistIntegralType;
}
export function useSkuBuy(skuInfo: Ref<OptionAdd>) {
  const isLoading = ref<boolean>(false);
  const cartNum = ref<number>(1);

  /**
   * 单规格直购前的统一校验。
   * @param skuInfo 当前待下单的 SKU 信息，包含库存、上下架、限购等字段。
   * @returns true 表示可以继续下单，false 表示当前需要拦截。
   */
  const handleCheck = () => {
    if (Number(skuInfo.value.isPublish ?? 1) === 0) {
      uni.showToast({
        title: `商品已下架！`,
        icon: "none",
        mask: true,
      });
      return false;
    }
    if (!skuInfo.value.specId) {
      uni.showToast({
        title: `请选择规格！`,
        icon: "none",
        mask: true,
      });
      return false;
    }
    if (skuInfo.value.isDeleted == 1) {
      uni.showToast({
        title: `规格已删除！`,
        icon: "none",
        mask: true,
      });
      return false;
    }
    if (!skuInfo.value.availStocks) {
      uni.showToast({
        title: `库存不足`,
        icon: "none",
        mask: true,
      });
      return false;
    }
    if (skuInfo.value.upper > 0 && skuInfo.value.count > skuInfo.value.upper) {
      uni.showToast({
        title: `购买上限为${skuInfo.value.upper}，不能超过购买上限！`,
        icon: "none",
        mask: true,
      });
      return false;
    }
    if (skuInfo.value.isIntegral == GoodsExistIntegralEnum.Exist) {
      if (!skuInfo.value.exchangePoints) {
        uni.showToast({
          title: `积分不足`,
          icon: "none",
          mask: true,
        });
        return false;
      }
    } else {
      if (skuInfo.value.price <= 0) {
        uni.showToast({
          title: `商品价格低于0，无法下单！`,
          icon: "none",
          mask: true,
        });
        return false;
      }
    }
    return true;
  };
  /**普通商品下单 */
  const handleSaveOnly = async (callback?: (info: any) => void) => {
    if (!handleCheck()) {
      return;
    }
    try {
      isLoading.value = true;
      const params = {
        data: {
          cartItemVOList: [
            {
              productId: skuInfo.value.productId,
              count: skuInfo.value.count,
              specId: skuInfo.value.specId,
              type: skuInfo.value.type,
              version: skuInfo.value.version,
              isVirtual: skuInfo.value.isVirtual || 0,
            },
          ],
        },
      };
      const notPresRes = await retryOn429(() => nonPres(params), {
        countdownSeconds: RETRY_COUNTDOWN_SECONDS,
      });
      const routeInfo: GoodsDetailRouteParams = {
        isIntegral: GoodsExistIntegralEnum.NotExist,
        orderInfo: notPresRes,
      };
      callback && callback(routeInfo);
    } catch (err) {
      console.log(err, "retryOn429 error");

      let errorCode = String(err.data?.code || '')
      let errorMessage = err.data?.message || err.data?.msg || err.errMsg || `下单失败:${errorCode}`

      uni.hideLoading();
      uni.showToast({
        title: `${errorMessage}`,
        icon: "none",
        mask: true,
      });
    }
  };
  /**积分商品下单 */
  const handleIntegralSaveOnly = async (callback?: (info: any) => void) => {
    if (!handleCheck()) {
      return;
    }
    try {
      uni.showLoading({
        title: "",
        mask: true,
      });
      const params = {
        data: skuInfo.value.specId,
      };
      const orderInfo = await integralConfirmOrder(params);
      uni.hideLoading();
      const routeProps: GoodsDetailRouteParams = {
        orderInfo,
        isIntegral: GoodsExistIntegralEnum.Exist,
      };
      callback && callback(routeProps);
    } catch (error) {
      uni.hideLoading();
      uni.showToast({
        title: `${error}`,
        icon: "none",
        mask: true,
      });
    }
  };
  return {
    handleSaveOnly,
    handleIntegralSaveOnly,
    isLoading,
  };
}
