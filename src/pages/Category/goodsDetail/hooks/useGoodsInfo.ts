import { ref, watch, computed,type StyleValue } from "vue";
import { goodsDetail } from "@/services/api/product";
import { filterSkuMin } from "@/utils/commonUtils";
import type { BtnType} from "../components/GoodsSkuModal/hooks/useCart";
import { saleComputedSum } from "@/utils/commonUtils";
export default function () {
  const detailId = ref<string>(null);
  //商品数据
  const tempGoodsInfo = ref<any>({});
  //当前规格
  const curSku = ref<string>(null);
  const showSku = ref<boolean>(false);
  const modalType = ref<BtnType>('cart');
  const _btnType = ref<BtnType>('cart');
  const curType = computed<GoodsNamesType>(()=>{
    return tempGoodsInfo.value.type || null
  })
  const skuList = computed<any[]>(() => {
    let list = tempGoodsInfo.value?.appletProductSpecDTOList || []
    return list.map((item) => {
      return {
        ...item,
        disabled:!item.availStocks||item.isDeleted == 1
      }
    });
  });
  //已售数量
  const initSaled = computed<string>(() => {
    const sumPrice = skuList.value.reduce((pre, item) => {
      const salePrice =item.initSaled + item.soldQty
      pre += salePrice;
      return pre;
    }, 0)
    return saleComputedSum(sumPrice)
  });
  //用药周期
  const cycleDay = computed<number>(() => {
    return skuList.value.reduce((pre, item) => {
      pre += item.cycle;
      return pre;
    }, 0);
  })
  //日均周期
  const dailyCost = computed<string>(() => {
    const price = skuList.value.reduce((pre, item) => {
      pre += item.dailyCost;
      return pre;
    }, 0);
    return (price/100).toFixed(2);
  })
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
      //获取最低价格的sku
      curSku.value = filterSkuMin(skuList.value).id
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
    cycleDay,
    dailyCost,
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
