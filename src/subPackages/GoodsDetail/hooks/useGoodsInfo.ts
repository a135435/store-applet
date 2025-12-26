import { ref, watch, computed, type StyleValue } from "vue";
import { goodsDetail, pointProductDetail, pointProductAuditDetail } from "@/services/api/product";
import type { BtnType } from "@/subPackages/GoodsDetail/components/GoodsSkuModal/hooks/useCart";
import { saleComputedSum, genSaleCount } from "@/utils/commonUtils";
import { GoodsType, GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import { isNullOrUnDef } from "@/utils/isUtils";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system"
import { SupplierStoreDTO } from "@/services/api/supplierStore";
const systemStore = useSystemStoreWithoutSetup()
export default function () {
  const detailId = ref<string>(null);
  //商品数据
  const tempGoodsInfo = ref<any>({});
  const showSku = ref<boolean>(false);
  const modalType = ref<BtnType>("cart");
  const _btnType = ref<BtnType>("cart");
  //代下单
  const placeOrder = ref<string>(null);
  //初始化sku
  const isInitSku = ref<boolean>(true);
  //积分商品
  const showIntegralModal = ref<boolean>(false);
  //是否是积分商品
  const existIntegral = ref<GoodsExistIntegralType>(0);
  //当前商品类型
  const curType = computed<GoodsNamesType>(() => {
    return tempGoodsInfo.value.type || null;
  });
  //已售数量
  const initSaled = computed<string>(() => {
    const _text =
      existIntegral.value == GoodsExistIntegralEnum.Exist ? "已兑换" : "已售";
    let list = [];
    //区分积分商品规格列表
    if (existIntegral.value == GoodsExistIntegralEnum.Exist) {
      list = tempGoodsInfo.value?.appletPointSpecDTOS || [];
    } else {
      list = tempGoodsInfo.value?.appletProductSpecDTOList || [];
    }
    const sumCount = genSaleCount(list);
    return _text + saleComputedSum(sumCount);
  });
  //轮播图（视频和图片）
  const productImgDTOList = computed<any[]>(() => {
    let list = [];
    if (existIntegral.value == GoodsExistIntegralEnum.Exist) {
      list = tempGoodsInfo.value?.productImgDTOList || [];
    } else {
      list = tempGoodsInfo.value?.appletProductImgDTOList || [];
    }
    return list;
  });
  const productRemark = computed<string>(() => {
    return (tempGoodsInfo.value.therapyDrugDetailDTO || {}).remark || "";
  });
  //首图
  const firstImg = computed<string>(() => {
    return tempGoodsInfo.value.path || tempGoodsInfo.value.firstImg
  })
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
      uni.showLoading({ title: "加载中", mask: true });
      const api =
        existIntegral.value == GoodsExistIntegralEnum.Exist
          ? systemStore.getIsAudit ? pointProductAuditDetail : pointProductDetail
          : goodsDetail;
      const res = await api(detailId.value);
      uni.hideLoading();
      tempGoodsInfo.value = res || {};
      callback && callback();
    } catch (e) {
      uni.hideLoading();
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
      });
    }
  };
  const setSharingInfo = (str) => {
    tempGoodsInfo.value.sharingInfo = str
  }
  const customStyleTag = computed<StyleValue>(() => {
    return {
      backgroundColor: "#F8F8F8",
      borderColor: "#F8F8F8",
      color: "#000",
    };
  });
  // 店铺信息
  const storeInfo = computed(() => {
    // 根据接口定义，店铺信息在 supplierStoreDTO 字段中
    const info = tempGoodsInfo.value?.supplierStoreDTO || {} as SupplierStoreDTO;

    return {
      storeId: info.id || info.supplierStoreId,
      storeAvatar: info.storeAvatar,
      storeName: info.storeName,
      // 根据接口定义，商品数量在商品详情对象的 supplierProductCount 字段中
      storeProductCount: tempGoodsInfo.value?.supplierProductCount || info.storeProductCount || info.productCount || info.goodsCount || 0,
    };
  });
  // 是否有店铺信息
  const hasStoreInfo = computed(() => {
    return storeInfo.value && storeInfo.value.storeId
  })

  return {
    tempGoodsInfo,
    initSaled,
    showSku,
    detailId,
    productInsertsDTO,
    getDetail,
    modalType,
    productRemark,
    _btnType,
    customStyleTag,
    curType,
    existIntegral,
    showIntegralModal,
    productImgDTOList,
    isInitSku,
    placeOrder,
    firstImg,
    setSharingInfo,
    storeInfo,
    hasStoreInfo
  };
}
