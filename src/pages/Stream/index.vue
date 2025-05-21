<template>
    <view class="stream-box">
        <view class="header-store-box" :style="[
            customStyle,
        ]">
            <Tabs v-model:cur-tab="modal.tab"></Tabs>
        </view>
        <view class="stream-container">
            <view class="programa">
                <div class="programa-label">当前栏目：</div>
                <div class="programa-info" @click="handleClickSwitch">
                    <image mode="aspectFill" v-if="programaVal.img" class="info-img" :src="programaVal.img"></image>
                    <div class="info-name">{{ programaVal.name || '请选择栏目' }}</div>
                    <image :src="switchIcon" class="info-icon"></image>
                </div>
            </view>
            <scroll-view class="content-warp" scroll-y  @scrolltolower="loadGoodsData">
                <view class="content-box" v-if="goodsList.length && programaVal.id">
                    <view class="card-item" v-for="item in goodsList" :key="item.id" @click="handleClick">
                        <StreamCard :cardInfo="item"></StreamCard>
                    </view>
                </view>
                <van-empty description="暂无直播" v-else :image="goodsEmpty" />
                <LoadLoading :show="goodsLoading" />
                <div class="tip">只展示最近7天观看过的直播</div>
            </scroll-view>
        </view>
        <!-- 无栏目 -->
        <!-- <van-empty description="请联系客服绑定栏目后观看直播" :image="goodsEmpty" /> -->
        <Tabbar />
    </view>
    <ProgramaModal v-model:show="isShowPrograma" @change="handleProgramaChange"></ProgramaModal>
</template>

<script setup lang="ts">
import { ref, reactive, watch, computed, type StyleValue } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import LoadLoading from "@/components/LoadLoading/index.vue";
import { useCommon } from "@/hooks";
import { routesMap } from "@/routes/maps";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
import switchIcon from "@/static/images/stream/switch.png";
import goodsEmpty from "@/static/images/category/empty.png";
import ProgramaModal from "./components/ProgramaModal.vue";
import Tabbar from "@/components/Tabbar/index.vue"
import { useSearchData } from "./hooks/useSearchData";
import Tabs from "./components/Tabs.vue";
import StreamCard from "./components/StreamCard.vue";
import { TabEnum } from "./types";
const { setSelectedTabKey, setTabbarDisplay } = useTabbar();
const { customStyle, jumpLaunchUrl, jumpToUrl, rectInfo, contactUs } = useCommon();
const initParams = {
    tab: TabEnum.Recommend
}
const modal = ref({ ...initParams });
const { loadGoodsData, reloadGoodsData, goodsLoading, goodsList } =
    useSearchData(modal);

const isShowPrograma = ref<boolean>(false);
const programaVal = reactive({
    name: '',
    img: '',
    id: ''
})
const handleClickSwitch = () => {
    isShowPrograma.value = !isShowPrograma.value;
}
const handleProgramaChange = (item) => {
    programaVal.id = item.id;
    programaVal.name = item.name;
    programaVal.img = item.img;
}
const handleClick = (item) => {
    console.log(item);
}
onShow(() => {
    setSelectedTabKey(routesMap[RouteName.Home].path)
    setTabbarDisplay(true);
});
watch(() => modal.value.tab, (newVal) => {
    // reloadGoodsData();
})
</script>

<style scoped lang="scss">
@import '@/components/Tabbar/style.scss';

:deep(.van-popup) {
    overflow: inherit !important;
}

.stream-box {
    height: calc(100vh - $tabber-height);
    width: 100vw;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    background-color: #f3f3f3;

    .header-store-box {}

    .stream-container {
        box-sizing: border-box;
        flex: 1;
        overflow-y: scroll;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        padding: 24rpx;

        .programa {
            font-size: 28rpx;
            display: flex;
            align-items: center;
            margin-bottom: 24rpx;

            .programa-label {
                color: #666666;
            }

            .programa-info {
                display: flex;
                align-items: center;
                flex: 1;

                .info-img {
                    width: 36rpx;
                    height: 36rpx;
                }

                .info-icon {
                    width: 28rpx;
                    height: 28rpx;
                }

                .info-name {
                    margin: 0 8rpx;
                    max-width: calc(100vw - 300rpx);
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
            }

        }

        .content-warp {
            box-sizing: border-box;
            flex: 1;
            overflow-y: scroll;
            box-sizing: border-box;

            .content-box {
                .card-item {
                    margin-bottom: 16rpx;
                }
            }
            .tip{
                text-align: center;
                color: #666666;
                font-size: 24rpx;
            }
        }

    }
}
</style>