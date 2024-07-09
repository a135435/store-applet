import { ref, computed, watch, reactive } from "vue";
import type { Ref } from "vue";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
import { filterSkuMinIntegral } from "@/utils/commonUtils";
import { integralConfirmOrder } from "@/services/api/Order";
import { useCommon } from "@/hooks";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
interface Props {
  goodsInfo: Ref<any>;
  placeOrder: Ref<any>;
  isInitSku?: Ref<boolean>;
}

export type BtnType = "cart" | "shop";

export default function ({ goodsInfo, isInitSku, placeOrder }: Props) {
  const { token, info: userInfo } = storeToRefs(userInfoStore());
  const { jumpToUrl } = useCommon();
  const cartNum = ref<number>(1);
  const curSku = ref<string>("");
  const skuList = computed<any[]>(() => {
    let list = goodsInfo.value?.appletPointSpecDTOS || [];
    return list.map((item) => {
      return {
        ...item,
        disabled: !item.availStocks || item.isDeleted == 1,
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
    if (!curSku.value) {
      uni.showToast({
        title: "请选择规格！",
        mask: true,
        icon: "none",
      });
      return false;
    }
    if (curGoodsInfo.value.isDeleted == 1) {
      uni.showToast({
        title: "规格已删除！",
        mask: true,
        icon: "none",
      });
      return false;
    }
    if (
      !curGoodsInfo.value.availStocks ||
      cartNum.value > curGoodsInfo.value.availStocks
    ) {
      uni.showToast({
        title: "库存不足!",
        mask: true,
        icon: "none",
      });
      return false;
    }
    if (!curGoodsInfo.value.exchangePoints) {
      uni.showToast({
        title: "积分不足!",
        mask: true,
        icon: "none",
      });
      return false;
    }
    if (!curGoodsInfo.value.upper || cartNum.value > curGoodsInfo.value.upper) {
      uni.showToast({
        title: `购买上限为${curGoodsInfo.value.upper}，不能超过购买上限！`,
        mask: true,
        icon: "none",
      });
      return false;
    }
    return true
  };
  /**订单确定 */
  const handleConfirmOrder = async (callback?: () => void) => {
    if (!token.value) {
      jumpToUrl("Login");
      return;
    }
    if(!handleSaveCheck()){
      return
    }
    try {
      uni.showLoading({ title: "", mask: true });
      const params = {
        data: curSku.value,
      };
      const orderInfo = await integralConfirmOrder(params);
      uni.hideLoading();
      const routeProps = {
        orderInfo: encodeURIComponent(JSON.stringify(orderInfo)),
        placeOrder: placeOrder.value,
        isIntegral: GoodsExistIntegralEnum.Exist
      };
      callback && callback();
      jumpToUrl('OrderConfirm', routeProps);
    } catch (error) {
      uni.hideLoading();
      uni.showToast({
        title: `${error}`,
        icon: "none",
      });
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
      if (isInitSku?.value) {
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
    setMinSkuData,
    handleConfirmOrder,
  };
}
