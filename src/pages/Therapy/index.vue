<template>
    <view class="cure-box">
        <view class="header-box">
            <view class="search-warp" @click="handleNav('search')">
                <van-search :value="modal.keyword" readonly shape="round"  @change='handleChange' placeholder="搜索" />
            </view>
            <view class="cate-warp">
                <view class="cate-item" @click="handleClick(item)" v-for="item in cateList" :key="item.value" :class="{active:modal.curCure === item.value}">{{ item.label }}</view>
            </view>
        </view>
        <scroll-view class="card-container isIPhoneXRegexBottom" :scroll-y="true" @scrolltolower="handleLoad">
            <view class="card-list">      
                <view class="card-item" @click="handleNav('cure',{id:item.id})" v-for="item in cureData" :key="item.id">
                    <CureCard :cardInfo="item" />
                </view>
            </view>
            <van-empty v-if="!cureData.length" description="暂无数据"  />
			<LoadLoading :show='loading' :status='loadStatus' />
        </scroll-view>
    </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import CureCard from "@/pages/Home/components/CureBanner/components/Card.vue";
import LoadLoading from "@/components/LoadLoading/index.vue";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { useCureData } from "./hooks";
interface Option {
    label: string;
    value: string;
}
type UrlKeys = 'search' | 'cure'
const initParams = {
    keyword: "",
    curCure:""
}
const modal = ref({ ...initParams })
const { cureData, loading, loadStatus, handleLoad,getList } = useCureData(modal)

const cateList = ref<Option[]>([
    {
        label: "全部",
        value: ""
    },
    {
        label: "体质调理",
        value: "1"
    },
    {
        label: "体质调理2",
        value: "2"
    },
    {
        label: "体质调理3",
        value: "3"
    },
    {
        label: "体质调理4",
        value: "4"
    },
    {
        label: "体质调理5",
        value: "5"
    },
])
const handleClick = (item:any) => {
  modal.value.curCure = item.value
}
const handleChange = (val) => {
    console.log(val)
}
const handleNav = (key: UrlKeys, item?: object) => {
    const params = {};
    const urlMap: Record<UrlKeys, RouteName.Search | RouteName.Therapy> = {
        'search': RouteName.Search,
        'cure': RouteName.Therapy
    }
    if (item) {
        for (const key in item) {
            params[key] = item[key];
        }
    }
    navigateTo({
        url: urlMap[key],
        props: params,
    });
}
</script>

<style scoped lang="scss">
.active {
    border-color: var(--primary-color) !important;
    background-color: #f5faff !important;
    color: var(--primary-color) !important;
}

.cure-box {
    .header-box {
        background-color: #fff;
        padding: 20rpx;

        .search-warp {
            width: 100%;
        }

        .cate-warp {
            margin-top: 20rpx;
            width: 100%;
            display: flex;
            overflow: auto;
            white-space: nowrap;

            .cate-item {
                color: #999;
                font-size: 24rpx;
                padding: 10rpx 20rpx;
                border-radius: 40rpx;
                border: 2rpx solid #EEEEEE;
                margin-right: 20rpx;
            }
        }
    }

    .card-container{
        height: calc(100vh - 270rpx);
        width: 100%;
        .card-list {
            padding:20rpx;
            box-sizing: border-box;
            width: 100%;
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
    
            .card-item {
                width: calc(100% / 2.1);
                margin-bottom: 20rpx;
            }
        }
    }
}
:deep(.van-image__img) {
	border-radius: 20rpx;
}
:deep(.van-search){
    padding: 0 !important;
}
</style>