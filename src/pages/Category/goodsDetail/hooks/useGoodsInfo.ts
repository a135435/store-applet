import { ref, watch, computed,type StyleValue } from "vue";
import { goodsDetail } from "@/services/api/product";
import type { BtnType} from "../components/GoodsSkuModal/hooks/useCart";
import { saleComputedSum,genSaleCount } from "@/utils/commonUtils";
import { GoodsType } from "@/enum/goodsTypeEnum";
export default function () {
  const detailId = ref<string>(null);
  //商品数据
  const tempGoodsInfo = ref<any>({});
  const showSku = ref<boolean>(false);
  const modalType = ref<BtnType>('cart');
  const _btnType = ref<BtnType>('cart');
  const curType = computed<GoodsNamesType>(()=>{
    return  tempGoodsInfo.value.type || null
  })
  //已售数量
  const initSaled = computed<string>(() => {
    const _text = tempGoodsInfo.value?.type == GoodsType.INTEGRAL_GOODS?'已兑换':'已售'
    const list = tempGoodsInfo.value?.appletProductSpecDTOList || []
    const sumCount = genSaleCount(list);
    return _text + saleComputedSum(sumCount)
  });
  const productRemark = computed<string>(() => {
    return (tempGoodsInfo.value.therapyDrugDetailDTO || {}).remark || "";
  })
  const productInsertsDTO = computed(()=>{
    const info = tempGoodsInfo.value?.productInsertsDTO || {};
    if(tempGoodsInfo.value){
      info.name = tempGoodsInfo.value.name
      info.frontName = tempGoodsInfo.value.frontName
      info.manufacturer = tempGoodsInfo.value.manufacturer
    }
    return info;
  })
  const getDetail = async () => {
    try {
      uni.showLoading({ title: "加载中", mask: true });
      const res = await goodsDetail(detailId.value);
      uni.hideLoading();
      tempGoodsInfo.value = res || {};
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
      backgroundColor: '#F8F8F8',
      borderColor: '#F8F8F8',
      color: '#000',
    }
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
  };
}
