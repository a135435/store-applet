import { ref, computed, watch, reactive } from "vue";
import type { Ref } from "vue";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
import { filterSkuMinIntegral, transformSpecData } from "@/utils/commonUtils";
import { integralConfirmOrder } from "@/services/api/Order";
import { useCommon } from "@/hooks";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
interface Props {
  goodsInfo: Ref<any>;
  /**是否监听商品数据 */
  isWatchGoods?: boolean;
}

export type BtnType = "cart" | "shop";

export default function ({ goodsInfo, isWatchGoods = true }: Props) {
  const { token, info: userInfo } = storeToRefs(userInfoStore());
  const { jumpToUrl } = useCommon();
  const cartNum = ref<number>(1);
  const curSku = ref<string>("");
  /** 选中的规格属性id集 */
  const selectedSpecIds = ref({
    firstAttrId: "",
    secondAttrId: "",
    thirdAttrId: "",
  });
  /** 所选规格是否未在积分规格中 */
  const isNotInIntegral = ref<boolean>(false);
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
  /** 商品属性列表 */
  const SpecAttrList = computed(() => {
    return transformSpecData(
      goodsInfo.value?.productAttributeValueDTOList || []
    );
  });
  /** 修改选中id */
  const handleSelectedSpecIds = (val: any, key: string) => {
    selectedSpecIds.value[key] = val.id;
    isNotInIntegral.value = false;
    /** 如果没找到则isNotInIntegral改为true */
    const selectedSpecSku = skuList.value.find((item) => {
      return (
        item.firstAttrId == selectedSpecIds.value.firstAttrId &&
        item.secondAttrId == selectedSpecIds.value.secondAttrId &&
        item.thirdAttrId == selectedSpecIds.value.thirdAttrId
      );
    });
    if (!selectedSpecSku) {
      isNotInIntegral.value = true;
      return;
    }
    curSku.value = selectedSpecSku.id;
  };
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
    if (!curGoodsInfo.value.upper || cartNum.value > curGoodsInfo.value.upper) {
      uni.showToast({
        title: `购买上限为${curGoodsInfo.value.upper}，不能超过购买上限！`,
        mask: true,
        icon: "none",
      });
      return false;
    }
    if (!curGoodsInfo.value.exchangePoints) {
      uni.showToast({
        title: "订单积分总额不能少于0!",
        mask: true,
        icon: "none",
      });
      return false;
    }
    return true;
  };
  /**订单确定 */
  const handleConfirmOrder = async (callback?: () => void) => {
    if (!token.value) {
      callback && callback();
      jumpToUrl("Login");
      return;
    }
    if (!handleSaveCheck()) {
      return;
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
        isIntegral: GoodsExistIntegralEnum.Exist,
      };
      callback && callback();
      jumpToUrl("OrderConfirm", routeProps);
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
  watch(
    () => curGoodsInfo.value,
    newV => {
      if (
        curGoodsInfo.value.firstAttrId != selectedSpecIds.value.firstAttrId ||
        curGoodsInfo.value.secondAttrId != selectedSpecIds.value.secondAttrId ||
        curGoodsInfo.value.thirdAttrId != selectedSpecIds.value.thirdAttrId
      ) {
        Object.assign(selectedSpecIds.value, {
          firstAttrId: newV.firstAttrId,
          secondAttrId: newV.secondAttrId,
          thirdAttrId: newV.thirdAttrId,
        });
      }
    },{
      deep: true,
      immediate: true,
    }
  );
  return {
    curSku,
    cartNum,
    curGoodsInfo,
    skuList,
    setMinSkuData,
    handleConfirmOrder,
    SpecAttrList,
    selectedSpecIds,
    handleSelectedSpecIds,
    isNotInIntegral,
  };
}
