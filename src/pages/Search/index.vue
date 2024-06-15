<template>
    <van-search v-model="value" autofocus="true" maxlength="60" placeholder="请输入商品名称等关键字" @search="onSearch"/>
    <view class="list">
      <scroll-view v-if="presProductList.length" :scroll-y="true" class="card-list"
      @scrolltolower="handleLoad"
      refresher-enabled="{{true}}"
      refresher-triggered="{{triggered}}"
      @refresherrefresh="onRefresh"
      >
      <view class="pres-wrapper" v-for="item in presProductList" @click="jumpToUrl('GoodsDetail', { id: item.id, type: item.type })">
        <view class="goodsList">
            <view class="goods-info">
                <view class="goods-img">
                    <view class="type" v-if="item.type == GoodsType.THERAPY">
                     {{ item.type == GoodsType.THERAPY?'疗法':'' }}
                   </view>
                    <MaskBanner :is-use-type-mask="true"
								 :type="item.availStocks == 0?'stockPlain':item.isPublish !== 1?'shelves':item.isPres == 1?'pres':null"
								  v-if="(item.availStocks == 0 || item.isPublish !== 1 || item.isPres == 1) && item.type!=2" :customStyle="{'fontSize':'19rpx'}"></MaskBanner>
                    <image mode="aspectFill" :src=item.firstImg></image>
                </view>
                <view class="goods-name">
                    <!-- <text class="title" v-if="item.type == GoodsType.OTC_DRUG">[{{item.frontName }}]{{item.name }}{{ item.specName }}</text>
                    <text class="title" v-if="item.type == GoodsType.THERAPY || item.type == GoodsType.COMMON_GOODS">{{item.frontName }}</text> -->
			        <GoodsTitle :state="item" :custom-style="{ fontSize: '28rpx' }" />
                    <view class="spec">

                        <!-- <text class="therapyPrice"  v-if="item.type == GoodsType.THERAPY">￥{{priceSufix(item?.appletProductSpecDTOList[0].dailyCost)}}元/日</text> -->
				        <PriceContent :appletProductSpecDTOList="item.appletProductSpecDTOList" :priceFontSize="31"  :is-suffix="item.type == GoodsType.COMMON_GOODS" :is-use-slot="item.type == GoodsType.THERAPY" :is-auto-computed="false" :customSlotDefaultStyle="{'fontSize':'25rpx'}"/>
                        <text class="soldQty">已售{{qtySufix(item.soldQty,item.initSaled)}}</text>
                    </view>
                </view>
            </view>
        </view>
        </view>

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
import { computed, ref, } from 'vue'
import { queryGoodslistSearch } from "@/services/api/product";
import MaskBanner from "@/components/MaskBanner/index.vue";
import { useCommon } from "@/hooks";
import goodsEmpty from "@/static/images/category/empty.png";
import { saleComputedSum } from "@/utils/commonUtils";
import { isNumber, isNullOrUnDef } from "@/utils/isUtils";
import PriceContent from "@/pages/Category/components/PriceContent.vue"
import { GoodsType } from "@/enum/goodsTypeEnum";
import { filterSkuMin } from "@/utils/commonUtils";
import GoodsTitle from "@/pages/Category/goodsDetail/components/GoodsTitle.vue"

const { jumpToUrl } = useCommon()
//2疗法 1药品
// type Detailtype = '1' | '2'
// const curType = ref<Detailtype>('2')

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
const formatterPrice = (price: any): number => {
    return isNullOrUnDef(price) ? 0 : isNumber(price) ? price : Number(price)
}
const priceSufix = computed(()=>{
    return (val)=>{
        if(val){
            return (val / 100).toFixed(2);
        }else{
            return '--'
        }
        
   } 
})
const normalMaxSize = ref<number>(99);
const skuList = computed<any[]>(() => {
    let info;
    presProductList.value.forEach((obj) => {  
        info = obj
    });
    return info?.appletProductSpecDTOList || []
  });
//最小规格数据
const minSkuInfo = computed(() => {
	const info = filterSkuMin(skuList.value)
	return {
		...info,
		price: info.price || 0,
		upper: info.upper || normalMaxSize.value,
		availStocks: info.availStocks || 0
	}
})
const qtySufix = computed(()=>{
    return (val,init)=>{
        const initSaled = formatterPrice(init)
        const soldQty = formatterPrice(val)
        return saleComputedSum(initSaled + soldQty)    
   }
})

async function onRefresh(){
    coursePageVO.current = 1
    coursePageVO.total = 1
    presProductList.value = []
    isNextPageFinishedRef.value = false
    await getCureData(searchVal.value)
}
const getCureData = async (val) => {
    console.log(val)
    emptyRef.value = false
    loading.value = true
    try {
        loading.value = true;
        
        const params = {
            data: {
                keyWord: val
            },
            pageVO: {
                current: coursePageVO.current,
                size: coursePageVO.size,
            },
        };
        const { records,current,size,total } = await queryGoodslistSearch(params);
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
.goodsList{
    margin-top: 30rpx;
}
.goods-info{
        display: flex;
        font-size: 30rpx;
        margin-top: 22rpx;
    .goods-img{
        position: relative;
        width: 125rpx;
        height: 125rpx;
        image {
            height: 100%;
            width: 100%;
            border-radius:20rpx;
        }
        .type{
                position: absolute;
                left: 0;
                top: 0;
                border-top-left-radius: 10rpx;
                border-bottom-right-radius: 10rpx;
                padding: 2rpx 8rpx;
                color: #fff;
                background-color:var(--error-color);
                font-size: 18rpx;
                z-index: 1;
            }
    }
    .goods-name{
        flex: 1;
        margin-left: 10rpx;
        position: relative;
        .title{
            font-weight: bold;
            display: -webkit-box;  
            -webkit-line-clamp: 2;  
            -webkit-box-orient: vertical;  
            overflow: hidden;  
            text-overflow: ellipsis;
            position: absolute;
            top: 0;
            font-size: 28rpx;
            
        }
        .spec{
            width: 100%;
            display: flex;
            justify-content: space-between;
            margin-top: 10rpx;
            position: absolute;
            bottom: 0;
        }
        .price{
            color: var(--primary-color);
            font-size: 28rpx;
        }
        .therapyPrice{
            background-color: var(--primary-color);
            color: #fff;
            padding: 10rpx;
            border-radius:50rpx ;
            font-size: 25rpx;
        }
        .soldQty{
            font-size: 24rpx;
            color: #999999;
        }
    
    }
}

.empty{
      width: 100%;
      height: 100%;
      display: flex;
      justify-content: center;
      align-items: center;
}
}
</style>