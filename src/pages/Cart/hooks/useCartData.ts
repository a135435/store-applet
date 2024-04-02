import { ref, reactive, computed } from "vue";
import type { Ref } from "vue";
import {
  cartPage,
  cartUpdateNumber,
  cartDel,
  cartCountPrice,
  cartUpdate,
} from "@/services/api/product";
import { PrescriptionToEdit } from "@/services/api/prescription";
import { NonPres } from "@/services/api/Order";
import { userInfoStore } from "@/stores/modules/user";
import { storeToRefs } from "pinia";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
const { info: userInfo } = storeToRefs(userInfoStore());
type BtnStatus = "drug" | "save";
type BtnText = "去开处方" | "结算";
interface DataSku {
  count: number;
  specId: string;
}
export default function (modal: Ref<any>, resetFn: () => void) {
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
    return cartList.value.filter(item => item.isCheck).length
  })
  const btnMap: Record<BtnStatus, BtnText> = {
    drug: "去开处方",
    save: "结算",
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
  //获取列表
  const getList = async () => {
    try {
      loadStatus.value = "loading";
      loading.value = true;
      const params = {
        data: {},
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      let { records, total } = await cartPage(params);
      records = records.map((item) => {
        return {
          ...item,
          isCheck: false,
          disabled: item.isPublish !== 1 || item.isSpecDeleted == 1,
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
  const handleDel = async (
    info: { productId: string; specId: string },
    callback?: () => void
  ) => {
    try {
      uni.showLoading({
        title: "删除中...",
        mask: true,
      });
      await cartDel(info);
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
  };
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
  //修改购物车信息
  const changeCartGoods = async () => {
    try {
      uni.showLoading({
        title: "修改中...",
        mask: true,
      });
      const params = {
        data: {
          productId: modal.value.productId,
          specId: modal.value.specId,
          isPres: modal.value.isPres,
          count: modal.value.count,
          id: modal.value.cartId,
        },
      };
      await cartUpdate(params);
      uni.hideLoading();
      let isDel = false;
      //校验数据是否存在相同规格
      cartList.value.forEach((item, i) => {
        //已经存在规格进行合并
        if (
          item.id != modal.value.cartId &&
          item.specId == modal.value.specId
        ) {
          item.count += modal.value.count;
          isDel = true;
        } else {
          if (item.id == modal.value.cartId) {
            item.count = modal.value.count;
            item.specName = modal.value.specName;
            item.price = modal.value.price;
            item.upper = modal.value.upper;
            item.specId = modal.value.specId;
          }
        }
      });
      if (isDel) {
        //删除对应购物车数据
        const _index = cartList.value.findIndex(
          (item) => item.id == modal.value.cartId
        );
        console.log(_index);
        cartList.value.splice(_index, 1);
      }
      //删除当前重复的购物车数据
      computedSumPrice();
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
  const notPresOrder = async () => {
    try {
      uni.showLoading({
        title: "",
        mask: true,
      });

      const params = {
        data: {
          cartItemVOList: checkList.value.map((item) => ({ id: item.id })),
          payType: 1,
          money: Number((sumPrice.value * 100).toFixed(2)),
        },
      };
      const res = await NonPres(params);
      uni.hideLoading();
      const orderInfo = encodeURIComponent(JSON.stringify(res));
      navigateTo({
        url:RouteName.OrderConfirm,
        props:{
          orderInfo
        }
      })
    } catch (error) {
      uni.hideLoading();
      uni.showToast({
        title: `${error}`,
        icon: "none",
        mask: true,
      });
    }
  };
  //查看处方
  const presOrderToEdit = async () => {
    try {
      uni.showLoading({
        title: "",
        mask: true,
      });

      const params = {
        data: {
          cartItemVOList: checkList.value.map((item) => ({ id: item.id })),
          payType: 1,
          money: Number((sumPrice.value * 100).toFixed(2)),
        },
      };
      const res = await PrescriptionToEdit(params);
      const orderInfo = encodeURIComponent(JSON.stringify(res));
      uni.hideLoading();
      if (!userInfo.value.isAuth) {
        uni.showToast({
          title: "您的个人信息还没有认证！",
          mask: true,
          icon: "none",
        });
        setTimeout(() => {
          navigateTo({
            url:RouteName.UserVerify,
            props:{
              orderInfo
            }
          })
        }, 1500);
        return;
      } else {
        navigateTo({
          url:RouteName.Prescription,
          props:{
            orderInfo
          }
        })
      }
    } catch (error) {
      uni.hideLoading();
      uni.showToast({
        title: `${error}`,
        icon: "none",
        mask: true,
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
    changeCartGoods,
    computedSumPrice,
    checkList,
    btnMap,
    btnStatus,
    handleChangeStatus,
    notPresOrder,
    presOrderToEdit,
  };
}
