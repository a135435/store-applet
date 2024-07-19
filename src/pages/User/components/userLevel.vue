<template>
    <view class="level-view" :style="{ color: presentLevel.color }" @click="toIntegral" >
        <image class="level-view-Bg" :src="presentLevel.bgImg" mode="scaleToFill" />
        <view class="level-view-type"> {{ presentLevel.type }} </view>
        <view class="level-view-title"> {{ presentLevel.title }} </view>
        <view class="level-propgress">
            <view class="propgress-title"> {{ presentLevel.needIntegral }} </view>
            <van-progress :percentage="presentLevel.progressNum" stroke-width="5" track-color="#ffffff" :show-pivot="false"
                :color="presentLevel.progressColor" />
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted } from 'vue';
// import { useSystemStoreWithoutSetup } from '@/stores/modules/system';
// const {navigationConfigList} = useSystemStoreWithoutSetup();
import { navigateTo , switchTab } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';
// import { routesMap } from '@/routes/maps';

const toIntegral = ()=>{
    // console.log(navigationConfigList,'当前tabbar');
    // const isTabbar = navigationConfigList.some(item=>item.pagePath == routesMap[RouteName.IntegralHome].path )
    // console.log(isTabbar);
    // const jumpWay = isTabbar ? switchTab : navigateTo;
    switchTab({
        url:RouteName.IntegralHome,
    })
    
}

const props = defineProps<{ presentLevel: any }>()

</script>
<style scoped lang="scss">
.level-view {
    position: relative;
    width: 100%;
    height: 380rpx;
    margin-top: -30rpx;
    // border: 1px solid red;
    .level-view-Bg {
        width: 100%;
        height: 100%;
        position: absolute;
        top: 0px;
        left: 0px;
        z-index: -1;
    }

    .level-view-type {
        font-size: 25rpx;
        position: absolute;
        top: 33%;
        left: 32rpx;
    }

    .level-view-title {
        text-align: center;
        width: 100rpx;
        font-size: 22rpx;
        position: absolute;
        top: 15.5%;
        left: 15rpx;
        color: white;
    }

    .level-propgress {
        width: 90%;
        position: absolute;
        bottom: 12%;
        left: 32rpx;

        .propgress-title {
            font-size: 22rpx;
            margin: 20rpx 0rpx;
            display: flex;
            align-items: center;

            .customer-icon {
                width: 20rpx;
                height: 20rpx;
            }
        }
    }
}
</style>