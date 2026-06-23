import { ref, reactive, computed } from "vue";
import { isNullOrUnDef } from "@/utils/isUtils";
import { GoodsType } from "@/enum/goodsTypeEnum";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"
import type { Ref } from "vue";
import {
  cartPage,
  cartUpdateNumber,
  cartDel,
  cartCountPrice,
  cartAllDel,
} from "@/services/api/product";
import { placeNonPresConfirmOrder, placePresConfirmOrder } from "@/services/api/placeOrder";
import { PrescriptionToEdit } from "@/services/api/prescription";
import { NonPres, Pres } from "@/services/api/Order";
import { userInfoStore } from "@/stores/modules/user";
import { storeToRefs } from "pinia";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
const { info: userInfo } = storeToRefs(userInfoStore());
type BtnStatus = "drug" | "save";
type BtnText = "开方购买" | "去下单";
interface DataSku {
  count: number;
  specId: string;
}
type CartStatus = "shelves" | "pres" | "stock";
interface Props {
  resetFn?: () => void;
  placeOrder?: Ref<any>;
}
export default function (props: Props) {
  const distributionStore = useDistributionStoreWithoutSetup();
  const { resetFn, placeOrder } = props;
  const pageVo = reactive({
    current: 1,
    size: 20,
    total: 0,
  });
  const isOpenRefresh = ref<boolean>(false);
  const sumPrice = ref<number>(0);
  const cartList = ref<any[]>([]);
  const loading = ref<boolean>(false);
  const loadStatus = ref<"loading" | "noData">("loading");
  const checkList = computed(() =>
    cartList.value.filter((item) => item.isCheck)
  );
  const chooseSum = computed<number>(() => {
    return cartList.value.filter((item) => item.isCheck).length;
  });
  const btnMap: Record<BtnStatus, BtnText> = {
    drug: "开方购买",
    save: "去下单",
  };
  //记录当前是否是处方药
  const btnStatus = ref<BtnStatus>("save");

  //修改当前按钮状态
  const handleChangeStatus = () => {
    let isPres = checkList.value.every((item) => item.isPres === 1);
    if (!checkList.value.length) {
      isPres = false;
    }
    if (isPres) {
      btnStatus.value = "drug";
    } else {
      btnStatus.value = "save";
    }
  };
  //校验处方药和非处方药
  const handleCheckStatus = (): boolean => {
    //存在处方药
    const isPres = checkList.value.some((item) => item.isPres === 1);
    //存在非处方药
    const noPres = checkList.value.some((item) => item.isPres !== 1);
    if (isPres && noPres && btnStatus.value === "save") {
      uni.showToast({
        title: "因政策要求，处方药和非处方药商品须分开下单",
        icon: "none",
        mask: true,
      });
      return false;
    }else if (isPres && btnStatus.value === "drug" && checkList.value.length >= 5){
      uni.showToast({
        title: "因政策要求，每次开方药品品种数不能超过5个",
        icon: "none",
        mask: true,
      });
      return false;
    }
    return true;
  };
  const handleClick = () => {
    // 下单拦截：因微信小程序限制，保健品等商品禁止线上交易
    uni.showModal({
      title: '提示',
      content: '仅供商品展示，如需购物请前往线下门店购买',
      showCancel: false,
      confirmText: '我知道了'
    });
    return;
    if (!checkList.value.length) {
      uni.showToast({
        title: "请选择商品!",
        mask: true,
        icon: "none",
      });
      return;
    }
    if (!handleCheckStatus()) {
      return;
    }
    notPresOrder();
    // switch (btnStatus.value) {
    //   case "save":
    //     notPresOrder();
    //     break;
    //   case "drug":
    //     presOrderToEdit();
    //     break;
    //   default:
    //     break;
    // }
  };
  const handleDelModal = (info) => {
    uni.showModal({
      title: "提示",
      content: "请确定删除该商品？",
      success: function (res) {
        if (res.confirm) {
          handleDel(info);
        }
      },
    });
  };
  //获取列表
  const getList = async () => {
    try {
      loadStatus.value = "loading";
      loading.value = true;
      const params = {
        data: {
          sourceId:distributionStore.distributorId || 0
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      let { records, total } = await cartPage(params);
      records = records.map((item) => {
        if (isNullOrUnDef(item.availStocks)) {
          item.availStocks = 0;
        }
        item.minPrice = item.price;
        if (
          !isNullOrUnDef(item.activityPrice) &&
          item.activityPrice < item.price
        ) {
          item.minPrice = item.activityPrice;
        }
        return {
          ...item,
          isCheck: false,
          disabled:
            item.isPublish !== 1 ||
            item.availStocks == 0 ||
            item.isSpecDeleted == 1,
        };
      });
      cartList.value = [...cartList.value, ...records];
      pageVo.total = Number(total);
    } catch (e) {
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
        mask: true,
      });
    } finally {
      isOpenRefresh.value = false;
      loading.value = false;
      if (pageVo.current * pageVo.size >= pageVo.total) {
        loading.value = true;
        loadStatus.value = "noData";
        return;
      }
      loadStatus.value = "loading";
    }
  };
  //购物车删除
  async function handleDel(
    info: { productId: string; specId: string },
    callback?: () => void
  ) {
    try {
      uni.showLoading({
        title: "删除中...",
        mask: true,
      });
      await cartDel({
        ...info,
        sourceId:distributionStore.distributorId || 0
      });
      uni.hideLoading();
      cartList.value = cartList.value.filter(
        (item) => item.specId !== info.specId
      );
      uni.showToast({
        title: "删除成功！",
        icon: "none",
        mask: true,
      });
      callback && callback();
      handleChangeStatus();
      computedSumPrice();
    } catch (e) {
      uni.hideLoading();
      uni.showToast({
        title: "删除失败！",
        mask: true,
        icon: "none",
      });
    }
  }
  //修改购物车数量
  const handleUpdateNum = async (info: {
    id: string;
    count: number;
    specId: string;
  }) => {
    try {
      uni.showLoading({
        mask: true,
      });
      const params = {
        productId: info.id,
        number: info.count,
        specId: info.specId,
        sourceId:distributionStore.distributorId || 0
      };
      const { count } = await cartUpdateNumber(params);
      uni.hideLoading();
      cartList.value.forEach((item) => {
        if (item.specId == info.specId) {
          item.count = count;
        }
      });
      computedSumPrice();
    } catch (e) {
      uni.hideLoading();
      uni.showToast({
        title: `修改失败：${e}`,
        mask: true,
        icon: "none",
      });
    }
  };
  //统计勾选价格
  const changeCartData = async (list: Array<DataSku>) => {
    try {
      uni.showLoading({
        title: "计算中...",
        mask: true,
      });
      const params = {
        data: list,
      };
      const res = await cartCountPrice(params);
      uni.hideLoading();
      sumPrice.value = res ? Number(res) / 100 : 0;
    } catch (e) {
      uni.hideLoading();
      uni.showToast({
        title: `操作失败：${e}`,
        mask: true,
        icon: "none",
      });
    }
  };
  //加载分页
  const handleLoad = () => {
    if (pageVo.current * pageVo.size < pageVo.total && !loading.value) {
      pageVo.current++;
      getList();
    }
  };
  const reloadData = () => {
    resetFn && resetFn();
    cartList.value = [];
    pageVo.current = 1;
    pageVo.total = 0;
    sumPrice.value = 0;
    btnStatus.value = "save";
    getList();
  };
  const computedSumPrice = () => {
    //获取所有
    const list = checkList.value.map((item) => {
      return {
        count: item.count,
        specId: item.specId,
      };
    });
    if (!list.length) {
      sumPrice.value = 0;
      return;
    }
    changeCartData(list);
  };

  //非处方下单
  async function notPresOrder() {
    try {
      uni.showLoading({
        title: "",
        mask: true,
      });

      const params = {
        data: {
          cartItemVOList: checkList.value.map((item) => ({ id: item.id })),
        },
      };
      const api = placeOrder?.value == 1 
      ? btnStatus.value == "drug" ? placePresConfirmOrder : placeNonPresConfirmOrder 
      : btnStatus.value == "drug" ? Pres : NonPres;
      const res = await api(params);
      uni.hideLoading();
      const orderInfo = encodeURIComponent(JSON.stringify(res));
      navigateTo({
        url: RouteName.OrderConfirm,
        props: {
          orderInfo,
          type: 1,
          placeOrder: placeOrder?.value,
          isPrescription: btnStatus.value == "drug" ? 1 : 0,
        },
      });
    } catch (error) {
      uni.hideLoading();
      uni.showToast({
        title: `${error}`,
        icon: "none",
        mask: true,
      });
    }
  }
  //购物车下单查看处方
  async function presOrderToEdit() {
    try {
      uni.showLoading({
        title: "",
        mask: true,
      });

      const params = {
        data: {
          cartItemVOList: checkList.value.map((item) => ({ id: item.id })),
        },
      };
      const res = await PrescriptionToEdit(params);
      const orderInfo = encodeURIComponent(JSON.stringify(res));
      uni.hideLoading();
      // if (placeOrder?.value !=1 && !userInfo.value.isAuth) {
      //   uni.showToast({
      //     title: "您的个人信息还没有认证！",
      //     mask: true,
      //     icon: "none",
      //   });
      //   setTimeout(() => {
      //     navigateTo({
      //       url: RouteName.UserVerify,
      //       props: {
      //         orderInfo,
      //         type:1,
      //       },
      //     });
      //   }, 1500);
      //   return;
      // }
      navigateTo({
        url: RouteName.Prescription,
        props: {
          orderInfo,
          type: 1,
          placeOrder: placeOrder?.value,
        },
      });
    } catch (error) {
      uni.hideLoading();
      uni.showToast({
        title: `${error}`,
        icon: "none",
        mask: true,
      });
    }
  }

  //修改购物车数量
  const handleStepChange = (count: number, item) => {
    handleUpdateNum({ specId: item.specId, count, id: item.productId });
  };
  const handleClearCart = async () => {
    try {
      uni.showLoading({
        title: "清空中...",
        mask: true,
      });
      await cartAllDel({sourceId:distributionStore.distributorId || 0});
      uni.hideLoading();
      uni.showToast({
        title: "操作成功！",
        icon: "none",
        mask: true,
      });
      cartList.value = [];
      handleChangeStatus();
      computedSumPrice();
    } catch (e) {
      uni.hideLoading();
      uni.showToast({
        title: `操作失败:${e}`,
        mask: true,
        icon: "none",
      });
    }
  };
  //下拉刷新
  const handleRefresh = () => {
    isOpenRefresh.value = true;
    reloadData();
  };
  //刷新复位
  const handleRefreshStore = () => {
    isOpenRefresh.value = false;
  };
  //获取当前购物车的状态
  const getCartStatus = (item: any): CartStatus => {
    if (item.availStocks == 0) {
      return "stock";
    }
    if (item.isPublish !== 1) {
      return "shelves";
    }
    if (item.isPres == 1) {
      return "pres";
    }
    return null;
  };
  return {
    chooseSum,
    isOpenRefresh,
    sumPrice,
    loading,
    cartList,
    handleRefreshStore,
    handleRefresh,
    getList,
    handleLoad,
    reloadData,
    loadStatus,
    changeCartData,
    handleDel,
    handleUpdateNum,
    computedSumPrice,
    checkList,
    btnMap,
    btnStatus,
    handleChangeStatus,
    notPresOrder,
    presOrderToEdit,
    handleCheckStatus,
    handleClick,
    handleDelModal,
    handleStepChange,
    handleClearCart,
    getCartStatus,
  };
}
