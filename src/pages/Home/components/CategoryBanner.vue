<template>
    <view class="cate-banner">
        <view class="cate-list">
            <view class="cate-item" v-for="item in cateList" :key="item.id" @click="handleJump(item)">
                <image :src="item.iconPath" mode="aspectFill"></image>
                <view class="cate-name text-ellipsis">{{ item.name }}</view>
            </view>
        </view>
        <view class="card-list" v-if="false">
            <view class="card-item" @click="handleNav(item.key)" v-for="(item, index) in catePannelData"
                :key="item.key">
                <view class="card-warp">
                    <view class="card-left">
                        <view class="card-line" :style="{ backgroundColor: item.color }"></view>
                        <view class="card-title">{{ item.name }}</view>
                        <view class="card-desc">{{ item.subName }}</view>
                    </view>
                    <image :src="item.icon" mode="aspectFit"></image>
                </view>
                <image class="bg-img" :src="item.bgUrl" mode="aspectFill"></image>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import Group_prefer from "@/static/images/home/Group_prefer.png";
import Group_integral from "@/static/images/home/Group_integral.png";
import Group_prefer_Yang from "@/static/images/home/Group_prefer_Yang.png";
import Group_integral_Yang from "@/static/images/home/Group_integral_Yang.png";
import perferentail from "@/static/images/home/perferentail.png";
import integral from "@/static/images/home/integral.png";
import { useCommon } from "@/hooks";
import { useCateData } from "@/pages/Category/hooks";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
const { jumpToUrl,jumpLaunchUrl, jumpSwitchUrl } = useCommon()
const { token } = storeToRefs(userInfoStore())
interface Pannel {
    key: PannelKeys;
    name: string;
    subName: string;
    icon: string;
    bgUrl: string;
    color: 'rgba(248, 81, 88, 0.7)' | 'rgba(252, 154, 59, 0.7)';
}
const initParams = {
    type: null
}
const modal = ref({ ...initParams })
const { cateList, getCateList } = useCateData({
    isAll: false,
    spliceNum: 8,
    isFilterShow: true,
    modal
})
type PannelKeys = "perferentail" | "integral";
const props = withDefaults(
    defineProps<{
        isShowCard: boolean;
    }>(),
    {
        isShowCard: false
    }
);
const catePannelData = ref<Pannel[]>([
    {
        key: 'integral',
        name: "积分换购",
        subName: "好物不贵",
        icon: integral,
        bgUrl: Group_integral_Yang,
        color: 'rgba(252, 154, 59, 0.7)'
    },
    {
        key: 'perferentail',
        name: "我的订单",
        subName: "在这买真省钱",
        icon: perferentail,
        bgUrl: Group_prefer_Yang,
        color: 'rgba(248, 81, 88, 0.7)'
    },
]);
const handleNav = (key: PannelKeys) => {
    switch (key) {
        case 'integral':
            jumpSwitchUrl('IntegralHome')
            break;
        case 'perferentail':
            if (!token.value) {
                jumpToUrl('Login')
                return
            }
            jumpToUrl('Order')
            break;
        default:
            break;
    }
};
const handleJump = (info: any) => {
    const urlMap: Record<GoodsNamesType, 'Cate' | 'Therapy'> = {
        1: 'Cate',
        2: 'Therapy',
        3: 'Cate',
        4: 'Cate',
    }
    const cateInfo = { parentId: info.parentId, id: info.id, type: info.type,backUrl:'Home' }
    jumpLaunchUrl(urlMap[info.type],cateInfo)
}
onMounted(() => {
    getCateList()
})
</script>

<style scoped lang="scss">
.cate-banner {
    width: 100%;
    box-sizing: border-box;

    .cate-list {
        display: flex;
        flex-wrap: wrap;

        .cate-item {
            width: calc(100% / 4);
            padding: 20rpx 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            margin-bottom: 22rpx;

            image {
                border-radius: 20rpx;
                width: 100rpx;
                height: 100rpx;
                margin-bottom: 10rpx;
            }

            .cate-name {
                font-size: 24rpx;
                color: #333;
                text-align: center;
                padding: 0 8rpx;
            }
        }
    }

    .card-list {
        // margin-top: 30rpx;
        display: flex;
        width: 100%;
        justify-content: space-between;

        .card-item {
            position: relative;
            box-sizing: border-box;
            // width:calc(50% - 11rpx);
            width: 336rpx;
            height: 144rpx;

            .card-warp {
                display: flex;
                padding: 12rpx 24rpx 12rpx 36rpx;
                justify-content: space-between;
                align-items: center;
                width: 100%;
                height: 100%;
                position: absolute;
                box-sizing: border-box;
                left: 0;
                top: 0;
                z-index: 1;

                .card-left {
                    margin-right: 10rpx;
                    position: relative;

                    .card-line {
                        position: absolute;
                        left: 0rpx;
                        top: 30rpx;
                        border-radius: 40rpx;
                        width: 32rpx;
                        height: 10rpx;
                    }

                    .card-title {
                        margin-bottom: 4rpx;
                        font-size: 32rpx;
                        font-weight: bold;
                    }

                    .card-desc {
                        margin-top: 6rpx;
                        color: #999;
                        font-size: 24rpx;
                    }
                }

                image {
                    width: 120rpx;
                    height: 120rpx;
                }
            }

            .bg-img {
                width: 100%;
                height: 100%;
                position: absolute;
                left: 0;
                top: 0;
            }
        }
    }
}
</style>
