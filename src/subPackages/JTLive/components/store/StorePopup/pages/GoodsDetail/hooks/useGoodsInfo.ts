/**
 * @module components/store/StorePopup/pages/GoodsDetail/hooks/useGoodsInfo
 * @description useGoodsInfo 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * useGoodsInfo 相关功能
 */

import { ref, watch, computed, type StyleValue } from "vue";
import { goodsDetail,goodsIntergralDetail } from "@/services/api/S/product";
import { saleComputedSum, genSaleCount } from "@/utils/S/storeUtils";
import { isNullOrUnDef } from "@/utils/isUtils";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
export default function () {
  const detailId = ref<string>(null);
  //商品数据
  const tempGoodsInfo = ref<any>({});
  //用于单规格
  const skuInfo = ref<any>({})
  const showSku = ref<boolean>(false);
  //初始化sku
  const isInitSku = ref<boolean>(true);
  //积分商品
  const showIntegralModal = ref<boolean>(false);
  //是否是积分商品
  const existIntegral = ref<GoodsExistIntegralType>(0);
  const isLoading = ref<boolean>(false);
  //当前商品类型
  const curType = computed(() => {
    return tempGoodsInfo.value.type || null;
  });
  //已售数量
  const initSaled = computed<string>(() => {
    const _text = existIntegral.value == GoodsExistIntegralEnum.Exist ? "已兑换" : "已售";
    let list = [];
    if (existIntegral?.value == GoodsExistIntegralEnum.Exist) {
      list = tempGoodsInfo.value?.appletPointSpecDTOS || [];
    } else {
      list = tempGoodsInfo.value?.appletProductSpecDTOList || [];
    }
    const sumCount = genSaleCount(list);
    return _text + saleComputedSum(sumCount);
  });
  //首图
  const firstImg = computed<string>(() => {
    return tempGoodsInfo.value.path || tempGoodsInfo.value.firstImg
  })
  //轮播图
  const productImgDTOList = computed<any[]>(() => {
    let list = [];
    if(existIntegral.value === GoodsExistIntegralEnum.Exist){
      list = tempGoodsInfo.value?.productImgDTOList || [];
    }else{
      list = tempGoodsInfo.value?.appletProductImgDTOList || [];
    }
    return list;
  });
  const productRemark = computed<string>(() => {
    return (tempGoodsInfo.value.therapyDrugDetailDTO || {}).remark || "";
  });
  const productInsertsDTO = computed(() => {
    const info = tempGoodsInfo.value?.productInsertsDTO || {};
    if (tempGoodsInfo.value) {
      info.name = tempGoodsInfo.value.name;
      info.frontName = tempGoodsInfo.value.frontName;
      info.manufacturer = tempGoodsInfo.value.manufacturer;
    }
    return info;
  });
  const getDetail = async (callback?: () => void) => {
    try {
      isLoading.value = true;
      const api = existIntegral.value === GoodsExistIntegralEnum.Exist ? goodsIntergralDetail : goodsDetail;
      const res = await api(detailId.value);
      tempGoodsInfo.value = res || {};
      callback && callback();
    } catch (e) {
      uni.showToast({ title: `获取失败：${e}`, icon: "none" });
    } finally {
      isLoading.value = false;
    }
  };
  const customStyleTag = computed<StyleValue>(() => {
    return {
      backgroundColor: "#F8F8F8",
      borderColor: "#F8F8F8",
      color: "#000",
    };
  });
  return {
    tempGoodsInfo,
    initSaled,
    showSku,
    detailId,
    productInsertsDTO,
    existIntegral,
    skuInfo,
    getDetail,
    productRemark,
    customStyleTag,
    curType,
    showIntegralModal,
    productImgDTOList,
    isInitSku,
    firstImg,
    isLoading
  };
}
