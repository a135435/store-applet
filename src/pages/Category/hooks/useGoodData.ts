import { ref, reactive } from "vue";
import type { Ref } from "vue";
import { storeToRefs } from "pinia";
import { cartAdd, cartUpdateNumber,cartDel } from "@/services/api/product";
import { queryGoodsList, queryGoodslistAndLogin } from "@/services/api/product";
import { userInfoStore } from "@/stores/modules/user";
import { isNullOrUnDef } from "@/utils/isUtils";
const { token } = storeToRefs(userInfoStore());
interface PageVo {
  current: number;
  size: number;
  total: number;
}
export default function (modal: Ref<any>) {
  const pageVo = reactive<PageVo>({
    current: 1,
    size: 20,
    total: 0,
  });
  const goodsLoading = ref<boolean>(false);
  const goodsList = ref<any[]>([]);
  const getGoodsList = async () => {
    try {
      goodsLoading.value = true;
      const params = {
        data: {
          cateId: modal.value.activeKey,
          // name:''
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      const api = token.value ? queryGoodslistAndLogin : queryGoodsList;
      const { records, total } = await api(params);
      goodsList.value = [...goodsList.value, ...records];
      pageVo.total = Number(total);
    } catch (e) {
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
        mask: true,
      });
    } finally {
      goodsLoading.value = false;
    }
  };
  const addCart = async (info: {
    productId: string;
    specId: string;
    isPres: 0 | 1;
    count: number;
  }) => {
    try {
      uni.showLoading({
        title: "添加中...",
        mask: true,
      });
      const params = {
        productId: info.productId,
        specId: info.specId,
        isPres: info.isPres,
        count: info.count,
      };
      await cartAdd(params);
      uni.showToast({
        title: "加入购物车成功!",
        icon: "none",
        mask: true,
      });
      goodsList.value.forEach((item) => {
        if (item.id === info.productId) {
			if(isNullOrUnDef(item.purchaseCount)){
				item.purchaseCount = 0
			}
			item.purchaseCount += info.count
			console.log(item.purchaseCount,info.count)
        }
      });
    } catch (e) {
      uni.showToast({
        title: `添加失败：${e}`,
        icon: "none",
        mask: true,
      });
    } finally {
      uni.hideLoading();
    }
  };
  const updateCart = async (info: {
    productId: string;
    specId: string;
    number: number;
  }) => {
    try {
      uni.showLoading({
        title: "",
        mask: true,
      });
      const params = {
        productId: info.productId,
        specId: info.specId,
        number: info.number,
      };
      await cartUpdateNumber(params);
      goodsList.value.forEach((item) => {
        if (item.id === info.productId) {
			if(isNullOrUnDef(item.purchaseCount)){
				item.purchaseCount = 0
			}
            item.purchaseCount += info.number;
        }
      });
    } catch (e) {
      uni.showToast({
        title: `添加失败：${e}`,
        icon: "none",
        mask: true,
      });
    } finally {
      uni.hideLoading();
    }
  };

   //购物车删除
   const delCart = async (
    info: { productId: string; specId: string },
  ) => {
    try {
      uni.showLoading({
        title: "",
        mask: true,
      });
      await cartDel(info);
      goodsList.value.forEach(item=>{
		if(item.id === info.productId){
			console.log('删除')
			item.purchaseCount = 0;
		}
	  })
    } catch (e) {
      uni.showToast({
        title: "删除失败！",
        mask: true,
        icon: "none",
      });
    } finally {
      uni.hideLoading();
    }
  };

  const loadGoodsData = () => {
    if (pageVo.current * pageVo.size < pageVo.total && !goodsLoading.value) {
      pageVo.current++;
      getGoodsList();
    }
  };
  const reloadGoodsData = () => {
    goodsList.value = [];
    pageVo.current = 1;
    pageVo.total = 0;
    getGoodsList();
  };
  return {
    goodsList,
    getGoodsList,
    loadGoodsData,
    reloadGoodsData,
    goodsLoading,
    addCart,
    updateCart,
	delCart,
  };
}
