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
import { useLiveRoomPageContext } from "@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext";
import { saleComputedSum, genSaleCount } from "@/utils/S/storeUtils";
import { isNullOrUnDef } from "@/utils/isUtils";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
export default function () {
  // 直播间上下文（用于命中 openGoodsDetail 阶段的详情预取缓存）；非直播上下文下为 null。
  let pageContext: any = null
  try {
    pageContext = useLiveRoomPageContext()
  } catch {
    pageContext = null
  }
  const detailId = ref<string>(null);
  /** 售罄状态：0=售罄，1=未售罄（默认未售罄）。
   *  不再独立查询接口或订阅 IM，统一由 GoodsDetail 的 syncRoomGoodsState 从房间列表/讲解商品回写。 */
  const soldOutStatus = ref<0 | 1>(1);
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
    // 切换商品时先重置售罄态为默认未售罄，避免上一个商品的售罄态在新查询返回前残留（脏状态防御）。
    soldOutStatus.value = 1
    try {
      // 优先复用 openGoodsDetail 阶段的预取 Promise（同一 productId），避免重复请求。
      // 预取失败则清缓存并兜底走正常请求。
      const cached = pageContext?.storePopupDetailGoodsInfo?.value
      if (cached && String(cached.id) === String(detailId.value)) {
        isLoading.value = true
        try {
          const res = await cached.promise
          pageContext?.clearStorePopupDetailGoodsInfo?.()
          if (res) {
            tempGoodsInfo.value = res
            callback && callback()
            return
          }
        } catch {
          pageContext?.clearStorePopupDetailGoodsInfo?.()
        }
      }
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
    soldOutStatus,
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
