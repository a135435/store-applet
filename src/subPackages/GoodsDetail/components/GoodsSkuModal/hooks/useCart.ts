import { ref, computed, watch, reactive } from "vue";
import type { Ref } from "vue";
import { storeToRefs } from "pinia";
import { isNullOrUnDef } from "@/utils/isUtils";
import type { CartAddParams } from "@/services/api/product";
import { PrescriptionToEdit } from "@/services/api/prescription";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { userInfoStore } from "@/stores/modules/user";
import {
  contrastMinPriceSku,
  filterSkuMinIntegral,
  transformSpecData,
} from "@/utils/commonUtils";
import { GoodsType, GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import { useCommon } from "@/hooks";
import {
  placeNonPresConfirmOrder,
  placePresConfirmOrder,
} from "@/services/api/placeOrder";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution";

import {
  cartAdd,
  cartPreOrderAdd,
  cartCountPrice,
} from "@/services/api/product";
import { NonPres, Pres } from "@/services/api/Order";
interface DataSku {
  count: number;
  specId: string;
}
export interface OptionAdd {
  productId: string;
  specId: string;
  isPres: 0 | 1;
  count: number;
}
interface Props {
  goodsInfo: Ref<any>;
  placeOrder: Ref<any>;
  existIntegral?: Ref<GoodsExistIntegralType>;
  isWatchGoods?: boolean;
  isUseCustomToast?: boolean;
}

export type BtnType = "cart" | "shop";

export default function ({
  goodsInfo,
  placeOrder,
  existIntegral,
  isWatchGoods = true,
  isUseCustomToast = false,
}: Props) {
  const distributionStore = useDistributionStoreWithoutSetup();
  const { token } = storeToRefs(userInfoStore());
  const { jumpToUrl } = useCommon();
  const messageRef = ref({
    msg: "",
    show: false,
  });
  const cartNum = ref<number>(1);
  const curStatus = ref<BtnType>("cart");
  const curSku = ref<string>("");
  /** 选中的规格属性id集 */
  const selectedSpecIds = ref({
    firstAttrId: "",
    secondAttrId: "",
    thirdAttrId: "",
  });
  const skuList = computed<any[]>(() => {
    let list = [];
    if (existIntegral?.value == GoodsExistIntegralEnum.Exist) {
      list = goodsInfo.value?.appletPointSpecDTOS || [];
    } else {
      list = goodsInfo.value?.appletProductSpecDTOList || [];
    }
    list = JSON.parse(JSON.stringify(list));
    //添加规格最小售价
    if (!existIntegral?.value) {
      list.forEach((item) => {
        item.minPrice = item.price;
        if (
          !isNullOrUnDef(item.activityPrice) &&
          item.activityPrice < item.price
        ) {
          item.minPrice = item.activityPrice;
        }
      });
    }
    return list.map((item) => {
      return {
        ...item,
        disabled: !item.availStocks || item.isDeleted == 1,
      };
    });
  });
  const curGoodsInfo = computed(() => {
    let info = skuList.value.find((item) => item.id == curSku.value) || {};
    return {
      ...info,
      availStocks: info?.availStocks || 0,
      price: info?.price || 0,
      minPrice: info?.minPrice || 0,
      exchangePrice: info?.exchangePrice || 0,
      upper: info?.upper || 0,
      marketPrice: info?.marketPrice || 0,
    };
  });
  //可省价格
  const discountPrice = computed(() => {
    const price = curGoodsInfo.value.price || 0;
    const activePrice = curGoodsInfo.value.activityPrice || 0;
    const result = price - activePrice;
    return (result / 100).toFixed(2);
  });
  //是否存在活动价格
  const isExistActivePrice = computed(() => {
    return !isNullOrUnDef(curGoodsInfo.value.activityPrice);
  });
  /** 商品属性列表 */
  const SpecAttrList = computed(() => {
    return transformSpecData(
      goodsInfo.value?.appletProductAttributeValueDTOList || []
    );
  });
  const addCart = async (callback: (info?: OptionAdd) => void) => {
    try {
      uni.showLoading({
        title: "添加中...",
        mask: true,
      });
      const params = {
        productId: goodsInfo.value.id,
        isPres: goodsInfo.value.isPres,
        count: cartNum.value,
        specId: curSku.value,
        sourceId: distributionStore.distributorId || 0,
      };
      await cartAdd(params);
      uni.hideLoading();
      uni.showToast({
        title: "加入购物车成功!",
        icon: "none",
        mask: true,
      });
      callback && callback(params);
    } catch (e) {
      uni.hideLoading();
      uni.showToast({
        title: `添加失败：${e}`,
        icon: "none",
        mask: true,
      });
    }
  };
  //非处方下单
  const notPresOrder = async (info: any) => {
    const params = {
      data: {
        cartItemVOList: [
          {
            id: info.id,
            productId: info.productId,
            specId: info.specId,
            count: info.count,
            type: goodsInfo.value.type,
            version: curGoodsInfo.value.version,
            isVirtual: goodsInfo.value.isVirtual || 0,
          },
        ],
      },
    };
    const api =
      placeOrder.value == "1"
        ? info.isPres == 1
          ? placePresConfirmOrder
          : placeNonPresConfirmOrder
        : info.isPres == 1
        ? Pres
        : NonPres;
    const res = await api(params);
    return res;
  };
  //统计价格
  const changeCartData = async (list: Array<DataSku>) => {
    const params = {
      data: list,
    };
    const res = await cartCountPrice(params);
    return res;
  };
  //查看处方
  const presOrderToEdit = async (info: any) => {
    const params = {
      data: {
        productId: info.productId,
        specId: info.specId,
        count: cartNum.value,
      },
    };
    const res = await PrescriptionToEdit(params);
    return res;
  };
  //立即购买添加购物车
  const handleCartPreOrderAdd = async (callback?: () => void) => {
    // 下单拦截：因微信小程序限制，保健品等商品禁止线上交易
    uni.showModal({
      title: '提示',
      content: '仅供商品展示，如需购物请前往线下门店购买',
      showCancel: false,
      confirmText: '我知道了'
    });
    return;
    try {
      uni.showLoading({ title: "", mask: true });
      const info: CartAddParams = {
        productId: goodsInfo.value.id,
        isPres: goodsInfo.value.isPres,
        count: cartNum.value,
        specId: curSku.value,
      };
      //添加成功进入购物车处方和非处方流程
      let orderInfo;
      let baseUrl = RouteName.OrderConfirm;
      if (info.isPres === 1 && goodsInfo.value.type == GoodsType.THERAPY) {
        // const presRes = await presOrderToEdit(info);
        orderInfo = info;
        baseUrl = RouteName.Prescription;
      } else {
        //进入结算流程
        const notPresRes = await notPresOrder(info);
        orderInfo = notPresRes;
      }
      uni.hideLoading();
      const routeProps = {
        orderInfo: encodeURIComponent(JSON.stringify(orderInfo)),
        type: goodsInfo.value.type,
        sharingInfo: goodsInfo.value.sharingInfo,
        placeOrder: placeOrder.value,
        isPrescription: info.isPres,
      };
      // if (
      //   res.isPres === 1 &&
      //   placeOrder.value != "1" &&
      //   !userInfo.value.isAuth
      // ) {
      //   uni.showToast({
      //     title: "您的个人信息还没有认证！",
      //     mask: true,
      //     icon: "none",
      //   });
      //   setTimeout(() => {
      //     jumpToUrl("UserVerify", {
      //       orderInfo: routeProps.orderInfo,
      //       type: routeProps.type,
      //     });
      //   }, 1500);
      //   return;
      // }
      callback && callback();
      navigateTo({
        url: baseUrl,
        props: routeProps,
      });
    } catch (error) {
      uni.hideLoading();
      if (isUseCustomToast) {
        messageRef.value.msg = error;
        messageRef.value.show = true;
      } else {
        uni.showToast({
          title: `${error}`,
          icon: "none",
          duration: 2000,
        });
      }
    }
  };
  const handleSave = (type: BtnType, callback?: (info?: OptionAdd) => void) => {
    if (!token.value) {
      jumpToUrl("Login");
      return;
    }

    curStatus.value = type;
    if (goodsInfo.value?.isPublish != 1) {
      uni.showToast({
        title: "商品已下架！",
        mask: true,
        icon: "none",
      });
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
    if (curGoodsInfo.value.price <= 0) {
      uni.showToast({
        title: `商品价格低于0，无法${
          curStatus.value === "cart" ? "加入购物车" : "下单或开处方"
        }！`,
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
    if (cartNum.value > curGoodsInfo.value.upper) {
      uni.showToast({
        title: `购买上限为${curGoodsInfo.value.upper}，不能超过购买上限！`,
        mask: true,
        icon: "none",
      });
      return;
    }
    switch (curStatus.value) {
      case "cart":
        addCart(callback);
        break;
      case "shop":
        handleCartPreOrderAdd(callback);
        break;
      default:
        break;
    }
  };

  const setMinSkuData = () => {
    //多规格过滤禁用的规格
    // if (goodsInfo.value.type == GoodsType.COMMON_GOODS) {
    //   list = list.filter((item) => !item.disabled);
    // }
    let info: any = {};
    if (existIntegral?.value == GoodsExistIntegralEnum.Exist) {
      info = filterSkuMinIntegral(skuList.value);
    } else {
      info = contrastMinPriceSku(skuList.value);
    }
    // if(goodsInfo.value.type == GoodsType.COMMON_GOODS&&info.disabled){
    //   return
    // }
    curSku.value = info.id;
  };

  //初始化sku数据
  watch(
    () => goodsInfo.value,
    () => {
      //初始化sku参数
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
  /** 修改选中id */
  const handleSelectedSpecIds = (val: any, key: string) => {
    selectedSpecIds.value[key] = val.id;
    curSku.value = skuList.value.find((item)=>{
      return item.firstAttrId == selectedSpecIds.value.firstAttrId &&
        item.secondAttrId == selectedSpecIds.value.secondAttrId &&
        item.thirdAttrId == selectedSpecIds.value.thirdAttrId
    }).id
  };
  watch(
    () => curGoodsInfo.value,
    (newV) => {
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
    },
    {
      deep: true,
      immediate: true,
    }
  );
  return {
    addCart,
    handleCartPreOrderAdd,
    handleSave,
    curSku,
    cartNum,
    curGoodsInfo,
    skuList,
    discountPrice,
    isExistActivePrice,
    setMinSkuData,
    SpecAttrList,
    selectedSpecIds,
    handleSelectedSpecIds,
    messageRef,
  };
}
