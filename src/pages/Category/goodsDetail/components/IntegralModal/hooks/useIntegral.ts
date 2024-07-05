import { ref, computed, watch, reactive } from "vue";
import type { Ref } from "vue";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
import { filterSkuMinIntegral } from "@/utils/commonUtils";
import { useCommon } from "@/hooks";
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
  const handleSave = () => {
    if (!token.value) {
      jumpToUrl("Login");
      return;
    }
    if (!curSku.value) {
      uni.showToast({
        title: "请选择规格！",
        mask: true,
        icon: "none",
      });
      return;
    }
    if (curGoodsInfo.value.isDeleted == 1) {
      uni.showToast({
        title: "规格已删除！",
        mask: true,
        icon: "none",
      });
      return;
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
      return;
    }
    if (!curGoodsInfo.value.exchangePoints) {
      uni.showToast({
        title: "积分不足!",
        mask: true,
        icon: "none",
      });
      return;
    }
    if (!curGoodsInfo.value.upper || cartNum.value > curGoodsInfo.value.upper) {
      uni.showToast({
        title: `购买上限为${curGoodsInfo.value.upper}，不能超过购买上限！`,
        mask: true,
        icon: "none",
      });
      return;
    }
    console.log("立即兑换");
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
    handleSave,
    curSku,
    cartNum,
    curGoodsInfo,
    skuList,
    setMinSkuData,
  };
}
