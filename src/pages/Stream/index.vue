<template>
    <view class="stream-box">
        <template v-if="wxappList.length">
            <view class="header-store-box" :style="[
                customStyle,
            ]">
                <Tabs v-model:cur-tab="modal.tab"></Tabs>
            </view>
            <view class="stream-container">
                <view class="programa">
                    <div class="programa-label">当前栏目：</div>
                    <div class="programa-info" @click="handleClickSwitch">
                        <image mode="aspectFill" v-if="modal.img" class="info-img" :src="modal.img"></image>
                        <div class="info-name">{{ modal.name || '请选择栏目' }}</div>
                        <image :src="switchIcon" class="info-icon"></image>
                    </div>
                </view>
                <scroll-view class="content-warp" scroll-y @scrolltolower="loadData">
                    <view class="content-box" v-if="liveData.length">
                        <view class="card-item" v-for="item in liveData" :key="item.courseId"
                            @click="handleClick(item)">
                            <StreamCard :cardInfo="item"></StreamCard>
                        </view>
                    </view>
                    <van-empty description="暂无直播" v-else :image="liveEmpty" />
                    <LoadLoading :show="isLoading" />
                    <div class="tip" v-if="liveData.length">只展示最近7天观看过的直播</div>
                </scroll-view>
            </view>
        </template>
        <!-- 无栏目 -->
        <div class="empty" v-else>
            <van-empty description="请联系客服绑定栏目后观看直播" :image="wxappEmpty" />
        </div>
        <Tabbar />
    </view>
    <ProgramaModal v-model:show="isShowPrograma" :wxappList="wxappList" @change="handleProgramaChange"></ProgramaModal>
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
import liveEmpty from "@/static/images/stream/liveEmpty.png";
import wxappEmpty from "@/static/images/stream/wxappEmpty.png";
import ProgramaModal from "./components/ProgramaModal.vue";
import Tabbar from "@/components/Tabbar/index.vue"
import { useSearchData } from "./hooks/useSearchData";
import Tabs from "./components/Tabs.vue";
import StreamCard from "./components/StreamCard.vue";
import { useWxappData } from "./hooks/useWxappData"
import { TabEnum } from "./types";
const { setSelectedTabKey, setTabbarDisplay } = useTabbar();
const { customStyle, jumpToUrl } = useCommon();
const initParams = {
    tab: TabEnum.Recommend,
    wxappEntityId: "",
    name: "",
    img: '',
    wxappId: "",
}
const modal = ref({ ...initParams });
const { loadData, reloadData, setToken, isLoading, liveData, getLink } =
    useSearchData(modal);
const { wxappList, getWxData } = useWxappData(modal);
const isShowPrograma = ref<boolean>(false);
const handleClickSwitch = () => {
    isShowPrograma.value = !isShowPrograma.value;
};
const handleProgramaChange = (item) => {
    modal.value.wxappEntityId = item.id;
    modal.value.name = item.name;
    modal.value.wxappId = item.wxappid;
};
const handleClick = (item) => {
    if(item.playStatus == 2){
        uni.showToast({
            title: '直播已结束',
            icon: 'none',
            mask: true,
        })
        return
    }
    getLink(item.courseId)
}
watch(() => modal.value.tab, (newVal) => {
    if (modal.value.wxappEntityId) {
        reloadData();
    }
})
watch(() => modal.value.wxappEntityId, () => {
    if(modal.value.wxappEntityId){
        setToken()
        reloadData()
    }
})
onShow(() => {
    modal.value = { ...initParams };
    getWxData()
    setSelectedTabKey(routesMap[RouteName.Home].path)
    setTabbarDisplay(true);
});
onLoad(() => {
})
</script>

<style scoped lang="scss">
@import '@/components/Tabbar/style.scss';

:deep(.van-popup) {
    overflow: inherit !important;
}

.empty {
    margin-top: 200rpx;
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

            .tip {
                text-align: center;
                color: #666666;
                font-size: 24rpx;
            }
        }

    }
}
</style>