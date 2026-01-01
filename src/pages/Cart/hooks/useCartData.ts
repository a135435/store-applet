import { ref, reactive, computed } from "vue";
import { storeToRefs } from "pinia";
import { isNullOrUnDef } from "@/utils/isUtils";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"
import type { Ref } from "vue";
import {
  cartPage,
  cartPageBySupplier,
  cartUpdateNumber,
  cartDel,
  cartCountPrice,
  cartAllDel,
  type AppletSupplierCartItemDTO,
} from "@/services/api/product";
import { placeNonPresConfirmOrder, placePresConfirmOrder } from "@/services/api/placeOrder";
import { PrescriptionToEdit } from "@/services/api/prescription";
import { NonPres, Pres } from "@/services/api/Order";
import { userInfoStore } from "@/stores/modules/user";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { systemStore } from "@/stores/modules/system";
import { StorePayMode, StoreFyPayMode } from "@/enum/storeNamesEnum";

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
  const systemStoreInstance = systemStore();
  const { getIsShowPrice, payMode, fyPayMode } = storeToRefs(systemStoreInstance);
  const { resetFn, placeOrder } = props;
  const pageVo = reactive({
    current: 1,
    size: 20,
    total: 0,
  });
  const isOpenRefresh = ref<boolean>(false);
  const sumPrice = ref<number>(0);
  const cartList = ref<any[]>([]);
  const supplierCartList = ref<AppletSupplierCartItemDTO[]>([]);
  const loading = ref<boolean>(false);
  const loadStatus = ref<"loading" | "noData">("loading");
  const checkList = computed(() => {
    const list: any[] = [];
    supplierCartList.value.forEach(supplier => {
      if (supplier.cartItems) {
        list.push(...supplier.cartItems.filter((item: any) => item.isCheck));
      }
    });
    return list;
  });
  const chooseSum = computed<number>(() => {
    return checkList.value.length;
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
  // 检查供应商数量
  const checkSupplierCount = (): boolean => {
    // 判断是否为供应商（汇聚支付）模式
    const isSupplierPayMode = payMode.value === StorePayMode.fuiouPay && fyPayMode.value === StoreFyPayMode.fyApp;
    
    if (!isSupplierPayMode) {
      return true; // 不是供应商支付模式，不需要检查
    }
    
    // 获取选中商品的供应商ID集合
    const supplierIds = new Set<number | string>();
    checkList.value.forEach((item) => {
      // 如果有店铺，使用店铺的供应商ID；如果没有店铺但有供应商ID，使用供应商ID
      const supplierId = item.supplierStore?.supplierId || item.supplierId;
      if (supplierId) {
        supplierIds.add(supplierId);
      }
    });
    
    // 如果选择了多个供应商的商品，不允许下单
    if (supplierIds.size > 1) {
      uni.showToast({
        title: "不允许多个供应商下单",
        icon: "none",
        mask: true,
      });
      return false;
    }
    
    return true;
  };

  const handleClick = () => {
    // 检查是否选择了商品
    if (checkList.value.length === 0) {
      uni.showToast({
        title: "请选择商品!",
        icon: "none",
      });
      return;
    }
  
    // 检查商品状态
    if (!handleCheckStatus()) {
      return;
    }
  
    // 检查会员购买权限
    if (!getIsShowPrice.value) {
      uni.showToast({
        title: "仅支持会员购买!",
        icon: "none",
      });
      return;
    }
  
    // 检查供应商数量（当收款规则为供应商汇聚支付时）
    if (!checkSupplierCount()) {
      return;
    }
  
    // 所有检查通过，处理非处方订单
    notPresOrder();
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
          sourceId: distributionStore.distributorId || 0
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      
      // 使用新接口获取按供应商分组的购物车数据
      const supplierGroups = await cartPageBySupplier(params);
      
      console.log('购物车',supplierGroups);

      if (!supplierGroups || supplierGroups.length === 0) {
        if (pageVo.current === 1) {
          supplierCartList.value = [];
          cartList.value = [];
          pageVo.total = 0;
        }
        return;
      }
      
      // 处理每个供应商分组，只处理商品的基本信息
      const processedGroups: AppletSupplierCartItemDTO[] = supplierGroups.map((group) => {
        // 处理每个商品
        const processedItems = (group.cartItems || []).map((item: any) => {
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
        
        return {
          ...group,
          cartItems: processedItems,
        };
      });
      
      // 如果是第一页，直接替换；否则追加
      if (pageVo.current === 1) {
        supplierCartList.value = processedGroups;
      } else {
        // 分页加载时，追加新数据
        supplierCartList.value = [...supplierCartList.value, ...processedGroups];
      }
      
      // 更新扁平化的商品列表（用于兼容现有逻辑）
      const flatItems: any[] = [];
      supplierCartList.value.forEach(group => {
        if (group.cartItems) {
          flatItems.push(...group.cartItems);
        }
      });
      cartList.value = flatItems;
      
      // 更新总数：如果当前页返回的数据少于请求的size，说明没有更多数据
      if (supplierGroups.length < pageVo.size) {
        pageVo.total = flatItems.length;
      } else {
        // 如果返回的数据等于请求的size，可能还有更多数据，设置一个较大的总数
        pageVo.total = Math.max(pageVo.total, flatItems.length + 1);
      }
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
      // 从分组结构中删除商品，同时匹配 productId 和 specId 确保精确删除
      supplierCartList.value.forEach(supplier => {
        if (supplier.cartItems) {
          supplier.cartItems = supplier.cartItems.filter(
            (item: any) => 
              !(String(item.productId) === String(info.productId) && 
                String(item.specId) === String(info.specId))
          );
        }
      });
      // 移除空的供应商分组（如果某个供应商下的所有商品都被删除了）
      supplierCartList.value = supplierCartList.value.filter(supplier => {
        return supplier.cartItems && supplier.cartItems.length > 0;
      });
      // 更新扁平化列表
      const flatItems: any[] = [];
      supplierCartList.value.forEach(group => {
        if (group.cartItems) {
          flatItems.push(...group.cartItems);
        }
      });
      cartList.value = flatItems;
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
      // 更新分组结构中的商品数量
      supplierCartList.value.forEach(supplier => {
        if (supplier.cartItems) {
          supplier.cartItems.forEach((item: any) => {
            if (String(item.specId) === String(info.specId)) {
              item.count = count;
            }
          });
        }
      });
      // 更新扁平化列表
      const flatItems: any[] = [];
      supplierCartList.value.forEach(group => {
        if (group.cartItems) {
          flatItems.push(...group.cartItems);
        }
      });
      cartList.value = flatItems;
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
    supplierCartList.value = [];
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
      supplierCartList.value = [];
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

  // 供应商级别全选/取消全选
  const handleSupplierCheckAll = (supplier: AppletSupplierCartItemDTO, checked: boolean) => {
    if (supplier.cartItems) {
      supplier.cartItems.forEach((item: any) => {
        if (!item.disabled) {
          item.isCheck = checked;
        }
      });
    }
    handleChangeStatus();
    computedSumPrice();
  };

  // 检查供应商是否全选
  const isSupplierCheckedAll = (supplier: AppletSupplierCartItemDTO): boolean => {
    if (!supplier.cartItems || supplier.cartItems.length === 0) {
      return false;
    }
    const selectableItems = supplier.cartItems.filter((item: any) => !item.disabled);
    if (selectableItems.length === 0) {
      return false;
    }
    return selectableItems.every((item: any) => item.isCheck);
  };

  return {
    chooseSum,
    isOpenRefresh,
    sumPrice,
    loading,
    cartList,
    supplierCartList,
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
    handleSupplierCheckAll,
    isSupplierCheckedAll,
  };
}
