import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import {
  queryGoodslistAndLogin,
  queryGoodsList,
  pointProductPage,
  dbQueryGoodslistSearch,
  dbQueryGoodslistAndLogin
} from "@/services/api/product";
import { isNullOrUnDef } from "@/utils/isUtils";
import { userInfoStore } from "@/stores/modules/user";
import { GoodsExistIntegralEnum,GoodsSaleSceneEnum } from "@/enum/goodsTypeEnum";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"

import { storeToRefs } from "pinia";
interface PageVo {
  current: number;
  size: number;
  total: number;
}
interface GoodsProps {
  existIntegral?: Ref<GoodsExistIntegralType>;
  isUseToken: boolean;
  modal?: Ref<any>;
  isShowLoading?:boolean;
}
export default function (props: GoodsProps) {
  const distributionStore = useDistributionStoreWithoutSetup();
  const { existIntegral, isUseToken, modal,isShowLoading } = props;
  const { token } = storeToRefs(userInfoStore());
  const pageVo = reactive<PageVo>({
    current: 1,
    size: 30,
    total: 0,
  });
  const goodsLoading = ref<boolean>(false);
  const goodsList = ref<any[]>([]);
  const getGoodsList = async () => {
    try {
      if (isShowLoading) {
        uni.showLoading({
          title: "加载中",
          mask: true,
        });
      }
      goodsLoading.value = true;
      const params: any = {
        data: {
          type: modal.value.type,
          cateId: modal.value.cateId,
          ...(distributionStore.isDistributionScene ? {distributeId:distributionStore.distributorId} : {} )
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      if(!modal.value.placeOrder){
        params.data.sellingScenario = GoodsSaleSceneEnum.Mall
      }
      
      let api =
        isUseToken && token.value ? queryGoodslistAndLogin : queryGoodsList;
      if (distributionStore.isDistributionScene) {
        api = isUseToken && token.value ? dbQueryGoodslistAndLogin : dbQueryGoodslistSearch;
      }
      if (existIntegral?.value == GoodsExistIntegralEnum.Exist) {
        //缓存的接口
        api = pointProductPage;
        params.data = {
          cateId: modal.value.cateId,
          minPoints: modal.value.minPoints,
          maxPoints: modal.value.maxPoints,
          frontName: modal.value.frontName,
        };
      }
      const { records, total } = await api(params);
      goodsLoading.value = false;
      if (isShowLoading) {
        uni.hideLoading();
      }
      if(pageVo.current == 1){
        goodsList.value = records;
      }else{
        goodsList.value.push(...records);
      }
      pageVo.total = Number(total);
    } catch (e) {
      goodsLoading.value = false;
      if (isShowLoading) {
        uni.hideLoading();
      }
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
        mask: true,
      });
    }
  };

  const loadGoodsData = () => {
    if (pageVo.current * pageVo.size < pageVo.total && !goodsLoading.value) {
      pageVo.current++;
      getGoodsList();
    }
  };
  const reloadGoodsData = () => {
    if (existIntegral?.value == GoodsExistIntegralEnum.Exist) {
      pageVo.size = 10;
    }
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
  };
}
