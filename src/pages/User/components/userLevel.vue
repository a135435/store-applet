<template>
    <view class="level-view" @click="toIntegral" :style="{background:`url(${vipBg})` ,backgroundSize: '100% 100%' }"  >
        <!-- <image
        class="logo"
            :src="vipLogo"
            mode="scaleToFill"
        /> -->
        <view class="LVInfo" >
            <view class="LVTitle" >{{presentLevel.title}}</view>
            <view class="line" ></view>
            <view class="LVNeedNext" >{{presentLevel.needIntegral}}</view>
        </view>
        <view class="rightBtn" ><view class="text" :data-content="'LV'+presentLevel.sort" >LV{{presentLevel.sort}}</view></view>
    </view>
</template>

<script setup lang="ts">
import { navigateTo , switchTab } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';
import vipLogo from "@/static/images/user/vipLogo.png"
import vipBg from "@/static/images/user/VIPBG.png"

const toIntegral = ()=>{
    navigateTo({
        url:RouteName.IntegralHome,
    })
}

const props = defineProps<{ presentLevel: any }>()
</script>
<style scoped lang="scss">
@import '@/static/css/fonts.scss';

.level-view {
    position: relative;
    width: 100%;
    height: 100rpx;
    // margin-top: 32rpx ;
    display: flex;
    align-items: center;
    padding: 0rpx 20rpx;
    box-sizing: border-box;
    justify-content: space-between;
    background-repeat: no-repeat;
    gap: 10rpx;
    .logo{
        width: 40rpx;
        height: 40rpx;
    }
    .LVInfo{
        flex: 1;
        display: flex;
        align-items: center;
        width: 80%;
        color: white;
        gap: 16rpx;
        .LVTitle{
            font-size: 40rpx;
            font-family:"yousheziti" ;
            // 渐变
            color: #E9CDB9 ;
        }
        .LVNeedNext{
            font-size: 16rpx;
            letter-spacing: 3rpx;
            color: #DBC4AC;
        }
        .line{
            height: 28rpx;
            width: 2rpx;
            background: linear-gradient( 270deg, rgba(255,255,255,0.3) 0%, #E9CDB9 50%, rgba(255,255,255,0.3) 100%);
        }
    }
    .rightBtn{
        padding: 10rpx 36rpx;
        font-size: 32rpx;
        text-align: center;
        box-sizing: border-box;
        font-family: "yousheziti";
        background:linear-gradient(90deg, #FFFFFF, #FFBA7D) ;
        height: 48rpx;
        border-radius: 48rpx;
        border:#FFD2B5 1px solid ;
        .text{
            // background: white;
            // -webkit-background-clip: text;
            // -webkit-text-stroke: 1rpx white;
            line-height: 28rpx;
            color: #333333;
            // position: relative;
            // &::after {
            //     content: attr(data-content);
            //     background: linear-gradient(to right, #FF532F, #FF9E2F);
            //     -webkit-background-clip: text;
            //     text-align: center !important;
            //     -webkit-text-stroke: 0;
            //     position: absolute;
            //     top: 0;
            //     left: 0;
            // }
        }
    }
}
</style>