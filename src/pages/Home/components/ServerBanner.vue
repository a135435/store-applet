<template>
    <view class="card-list">
        <view class="card-item" @click="handleNav(item.key)" v-for="(item, index) in serverData" :key="item.key">
            <view class="card-warp">
                <view class="card-left">
                    <view class="card-title" :style="{ color: item.nameColor }">{{ item.name }}</view>
                    <view class="card-desc" :style="{ color: item.subNameColor }">{{ item.subName }}</view>
                </view>
                <image :src="item.icon" mode="widthFix"></image>
            </view>
            <image class="bg-img" :src="item.bgUrl" mode="aspectFit"></image>
            <button v-if="item.key === 'consult'" open-type="contact" @contact="contactUs"></button>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import consult from "@/static/images/home/consult.png";
import selfTest from "@/static/images/home/selfTest.png";
import perferentail from "@/static/images/home/perferentail.png";
import integral from "@/static/images/home/integral.png";
import Group_consult from "@/static/images/home/Group_consult.png";
import Group_test from "@/static/images/home/Group_test.png";
import Group_prefer from "@/static/images/home/Group_prefer.png";
import Group_integral from "@/static/images/home/Group_integral.png";
import { useCommon } from "@/hooks";
type Color = "#3582F6" | "#34CA8F" | "#F85158" | "#3582F7" | "#FFAA56";
export type ServerKeys = "consult" | "selfTest" | "perferentail" | "integral";
interface Server {
    key: ServerKeys;
    name: string;
    subName: string;
    icon: string;
    bgUrl: string;
    nameColor: Color;
    subNameColor: Color;
}
const { contactUs } = useCommon()
const serverData = ref<Server[]>([
    {
        key: "consult",
        name: "用药咨询",
        subName: "药师医师答疑",
        icon: consult,
        bgUrl: Group_consult,
        nameColor: "#3582F6",
        subNameColor: '#3582F7',
    },
    {
        key: "selfTest",
        name: "健康自测",
        subName: "测评问卷易答",
        icon: selfTest,
        bgUrl: Group_test,
        nameColor: "#34CA8F",
        subNameColor: '#34CA8F',
    },
    {
        key: "perferentail",
        name: "领取优惠",
        subName: "在这买真省钱",
        icon: perferentail,
        bgUrl: Group_prefer,
        nameColor: "#F85158",
        subNameColor: '#F85158',
    },
    {
        key: "integral",
        name: "积分换购",
        subName: "不花钱免费拿",
        icon: integral,
        bgUrl: Group_integral,
        nameColor: "#FFAA56",
        subNameColor: '#FFAA56',
    },
])
const handleNav = (key: ServerKeys) => {
    switch (key) {
        case 'consult':
            console.log('用药咨询')
            break;
        case 'integral':
            uni.showToast({
                title: "开发中...",
                icon: 'none',
                mask: true
            })
            break;
        case 'perferentail':
            uni.showToast({
                title: "开发中...",
                icon: 'none',
                mask: true
            })
            break;
        case 'selfTest':
            uni.showToast({
                title: "开发中...",
                icon: 'none',
                mask: true
            })
            break;
        default:
            break;
    }
};
</script>

<style scoped lang="scss">
.card-list {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    box-sizing: border-box;
    justify-content: space-between;

    .card-item {
        position: relative;
        // width: calc(100% / 2.1);
        width: 320rpx;
        height: 160rpx;

        .card-warp {
            display: flex;
            padding: 20rpx;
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
                z-index: 1;
                margin-right: 10rpx;

                .card-title {
                    margin-bottom: 20rpx;
                    font-size: 30rpx;
                    font-weight: bold;
                }

                .card-desc {
                    color: #999;
                    font-size: 24rpx;
                }
            }

            image {
                width: 120rpx;
            }
        }

        button {
            width: 100%;
            height: 100%;
            position: absolute;
            left: 0;
            bottom: 0;
            z-index: 1;
            opacity: 0;
        }

        .bg-img {
            width: 100%;
            height: 100%;
            position: absolute;
            left: 0;
            top: 0;
        }

        &:nth-child(1),
        &:nth-child(2) {
            margin-bottom: 20rpx;
        }
    }
}
</style>