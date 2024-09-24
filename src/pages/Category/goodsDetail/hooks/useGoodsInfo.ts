import { ref, watch, computed, type StyleValue } from "vue";
import { goodsDetail, pointProductDetail } from "@/services/api/product";
import type { BtnType } from "../components/GoodsSkuModal/hooks/useCart";
import { saleComputedSum, genSaleCount } from "@/utils/commonUtils";
import { GoodsType, GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import { isNullOrUnDef } from "@/utils/isUtils";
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
  const videoList = [
    'https://sg-test-oss.jiuwei.cloud/sgs/video/20240918/5bb241c4953bb28ccd41174cd7123231.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20240924%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20240924T072114Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6a411dbb8eb77072217d576a963fb0e2706a42a359569bae6e429a83f3c934f0',
    'https://sg-test-oss.jiuwei.cloud/sgs/video/20240918/f1bbb0268207c3519fb0df48cb816622.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20240924%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20240924T072114Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=626f4680e1fa4006e6b3c91b29b27eb918573ebe98afd946499ea7c3dda38ae2'
  ]
  //轮播图（视频和图片）
  const productImgDTOList = computed<any[]>(() => {
    let list = [];
    if (existIntegral.value == GoodsExistIntegralEnum.Exist) {
      list = tempGoodsInfo.value?.productImgDTOList || [];
    } else {
      list = tempGoodsInfo.value?.appletProductImgDTOList || [];
    }
    list.push(...videoList)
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
      uni.showLoading({ title: "加载中", mask: true });
      const api =
        existIntegral.value == GoodsExistIntegralEnum.Exist
          ? pointProductDetail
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
  };
}
