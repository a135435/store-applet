<template>
    <van-search v-model="value" shape="round" autofocus="true" maxlength="60" placeholder="请输入商品名称等关键字" @search="onSearch"/>
    <view class="list">
      <scroll-view v-if="presProductList.length" :scroll-y="true" class="card-list"
      @scrolltolower="handleLoad"
      refresher-enabled="{{true}}"
      refresher-triggered="{{triggered}}"
      @refresherrefresh="onRefresh"
      >
      <view class="pres-wrapper" v-for="item in presProductList" @click="jumpToUrl('GoodsDetail', { id: item.id || item.productId,placeOrder:placeOrders,isIntegral: existIntegral })">
        <Card :cardInfo="item" :existIntegral="existIntegral"/>
        </view>
        <!--  -->
    </scroll-view> 
    <view class="empty" v-else>
      <view  v-if="loading" >
        <van-loading size="18px">加载中...</van-loading>
      </view>
      <van-empty v-if="emptyRef && !loading"  image-size="100" :image="goodsEmpty" description="暂无数据"/>
      <!-- <van-empty v-if="isNotnet" :image="NoInter" image-size="100" description="断网了，检查后刷新"/> -->
    </view>
  </view>
    
</template>
<script lang="ts" setup>
import {  ref } from 'vue';
import { onLoad } from "@dcloudio/uni-app";
import { queryGoodslistSearch,pointProductSearch,dbQueryGoodslistSearch } from "@/services/api/product";
import { useCommon } from "@/hooks";
import goodsEmpty from "@/static/images/category/empty.png";
import Card  from "./components/card.vue";
import { GoodsSaleSceneEnum } from "@/enum/goodsTypeEnum";
import { GoodsExistIntegralEnum } from "@/enum/goodsTypeEnum";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"

const distributionStore = useDistributionStoreWithoutSetup();
const { jumpToUrl } = useCommon()
const existIntegral = ref<GoodsExistIntegralType>(0)
const placeOrders = ref(null)
//2疗法 1药品
// type Detailtype = '1' | '2'
// const curType = ref<Detailtype>('2')
onLoad(({ isIntegral , placeOrder }) => {
if (isIntegral) {
    existIntegral.value = isIntegral
}
if(placeOrder){
    placeOrders.value = placeOrder
}
})
const value = ref('')
const presProductList = ref([])
const isNextPageFinishedRef = ref(false)
const searchVal = ref('')
const coursePageVO = {
    current:1,
    size:10,
    total:1
}
const loading = ref(false)
const emptyRef = ref(false)
async function onRefresh(){
    coursePageVO.current = 1
    coursePageVO.total = 1
    presProductList.value = []
    isNextPageFinishedRef.value = false
    await getCureData(searchVal.value)
}
const getCureData = async (val) => {
    emptyRef.value = false
    loading.value = true
    try {
        loading.value = true;
        const params: any = {
            data: {
                keyWord: val,
                // sellingScenario:GoodsSaleSceneEnum.Mall,
                ...(distributionStore.isDistributionScene ? {distributeId:distributionStore.distributorId} : {} )
            },
            pageVO: {
                current: coursePageVO.current,
                size: coursePageVO.size,
            },
        };
        if(placeOrders.value!=1){
            params.data.sellingScenario = GoodsSaleSceneEnum.Mall
        }
        let api;
        if (existIntegral.value == GoodsExistIntegralEnum.Exist) {
            params.data = {
                frontName: val
            }
            api = pointProductSearch;
        }else{
            api = distributionStore.isDistributionScene ? dbQueryGoodslistSearch : queryGoodslistSearch ;
        }
        const { records,current,size,total } = await api(params);
        const _tempList = presProductList.value
        presProductList.value = [
              ..._tempList,...records
          ]
        coursePageVO.current = Number(current)
        coursePageVO.size = Number(size)
        coursePageVO.total = Number(total)
        if(records.length == 0){
           emptyRef.value = true
        }
        loading.value = false
		}catch (error) {
        uni.showToast({
            title: `获取失败：${error}`,
            mask: true,
            icon: "none",
        });
    } finally {
        loading.value = false
    }
}
const onSearch = (val) =>{
    coursePageVO.current = 1
    coursePageVO.total = 1
    presProductList.value = []
    isNextPageFinishedRef.value = false
    searchVal.value = val.detail
    getCureData(val.detail)
}
function handleLoad(){
    let currentSize = coursePageVO.current * coursePageVO.size
    let shouldIncrement = currentSize < coursePageVO.total ? true : false; 
    if(shouldIncrement){
        coursePageVO.current++
        getCureData(searchVal.value)
    }
}
</script>
<style scoped lang="scss" >
.list{
    box-sizing: border-box;
    width: 100vw;
    height: calc(100vh - 54px );
    background-color: #F8F8F8;
    padding-bottom: 30rpx;
  .card-list {
      height: 100%;
}
.pres-wrapper{
    padding: 20rpx 20rpx 0rpx 20rpx;
    box-sizing: border-box;
  }

.empty{
      width: 100%;
    //   height: 100%;
      display: flex;
      justify-content: center;
      align-items: center;
      :deep(.van-empty) {
        padding-bottom: 0;
      }
      :deep(.van-empty__image){
        width: 520rpx;
        height: 480rpx;
      }
      :deep(.van-empty__description){
        margin-top: 0px;
      }
}
}
</style>