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
import { getSoldOutStatus } from "@/subPackages/JTLive/services/api/product";
import { useLiveRoomPageContext } from "@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext";
import { useEventBus } from "@/subPackages/JTLive/core/event/bus";
import { ProductEvents } from "@/subPackages/JTLive/core/event/types";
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
  /** 售罄状态：0=售罄，1=未售罄（默认未售罄，查询失败兜底不阻塞购买） */
  const soldOutStatus = ref<0 | 1>(1);
  // 详情页实时同步 IM 售罄状态（type 24）：仅处理当前详情商品，IM 为最新状态覆盖接口查询结果。
  // useEventBus 内置 onUnmounted 自动清理监听器，无需手动 off。
  const eventBus = useEventBus()
  eventBus.on(ProductEvents.PRODUCT_SOLD_OUT, (eventData: any) => {
    if (!detailId.value || String(eventData?.productId) !== String(detailId.value)) {
      return
    }
    soldOutStatus.value = Number(eventData?.isSoldOut) === 0 ? 0 : 1
  })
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
  /**
   * 查询当前商品售罄状态（详情页独立查询，保证从讲解卡等非列表入口进入时也能拿到实时状态）。
   * courseId 沿用列表接口惯例取 courseTplId；查询失败兜底为未售罄，不阻塞购买。
   */
  const fetchSoldOutStatus = async () => {
    const courseId = pageContext?.liveCourseDetailReactive?.courseTplId
    const productId = detailId.value
    if (!courseId || !productId) {
      return
    }
    try {
      const data = await getSoldOutStatus({ courseId, productId })
      // 异步返回时校验商品未切换：若期间已切到其他商品，丢弃本次结果，避免旧商品状态覆盖新商品（竞态防御）。
      if (String(detailId.value) !== String(productId)) {
        return
      }
      soldOutStatus.value = Number(data) === 0 ? 0 : 1
    } catch {
      // 同样校验商品未切换，避免切走后仍向新商品写入兜底默认值
      if (String(detailId.value) !== String(productId)) {
        return
      }
      soldOutStatus.value = 1
    }
  }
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
            void fetchSoldOutStatus()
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
      void fetchSoldOutStatus()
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
