<template>
    <view class="card-list">
        <view class="card-item" @click="handleNav(item.key)" v-for="(item, index) in serverData" :key="item.key">
            <view class="card-warp">
                <view class="card-left">
                    <view class="card-title" :style="{ color: item.nameColor }">{{ item.name }}</view>
                    <view class="card-desc" :style="{ color: item.subNameColor }">{{ item.subName }}</view>
                </view>
                <image :src="item.icon" mode="aspectFit"></image>
            </view>
            <image class="bg-img" :src="item.bgUrl" mode="aspectFill"></image>
            <button v-if="item.key === 'consult'" open-type="contact" @contact="contactUs"></button>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import consult from "@/static/images/home/consult.png";
import selfTest from "@/static/images/home/selfTest.png";
import Group_consult from "@/static/images/home/Group_consult.png";
import Group_test from "@/static/images/home/Group_test.png";
import cureIcon from "@/static/images/home/cure.png";
import Group_cure from "@/static/images/home/Group_cure.png";
import Group_store from "@/static/images/home/Group_store.png";
import storeIcon from "@/static/images/home/store.png";
import { useCommon } from "@/hooks";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
import {systemStore} from "@/stores/modules/system";
const { token } = storeToRefs(userInfoStore())
const { isMedicalModuleShow } = storeToRefs(systemStore());
type Color = "#3582F6" | "#34CA8F" | "#F85158" | "#9695FF" | '#3582F7';
export type ServerKeys = "consult" | "selfTest" | "ContentArticle" | "Cate";
interface Server {
    key: ServerKeys;
    name: string;
    subName: string;
    icon: string;
    bgUrl: string;
    nameColor: Color;
    subNameColor: Color;
}
const { contactUs, jumpToUrl,jumpLaunchUrl } = useCommon()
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
        name: "我的处方",
        subName: "快速提交订单",
        icon: selfTest,
        bgUrl: Group_test,
        nameColor: "#34CA8F",
        subNameColor: '#34CA8F',
    },
    {
      key: 'ContentArticle',
      name: "内容文章",
      subName: "专业知识内容",
      icon: cureIcon,
      bgUrl: Group_cure,
      nameColor: '#9695FF',
      subNameColor: '#9695FF',
    },
    {
        key: 'Cate',
        name: "健康商城",
        subName: "好物不贵",
        icon: storeIcon,
        bgUrl: Group_store,
        nameColor: "#F85158",
        subNameColor: '#F85158',
    },
]).value.filter(item => (isMedicalModuleShow.value || (item.key !== 'consult' && item.key !== 'selfTest')));
const handleNav = (key: ServerKeys) => {
    switch (key) {
        case 'consult':
            console.log('用药咨询')
            break;
        case 'ContentArticle':
            jumpLaunchUrl(key,{backUrl:'Home'})
            break;
        case 'Cate':
            jumpLaunchUrl(key,{type:1,backUrl:'Home'})
            break;
        case 'selfTest':
            // uni.showToast({
            //     title: "开发中...",
            //     icon: 'none',
            //     mask: true
            // })
            if(!token.value) {
                jumpToUrl('Login')
                return
            }
            jumpToUrl('PrescriptionList')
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
        // width:calc(50% - 11rpx);
        width: 336rpx;
        height: 160rpx;

        .card-warp {
            display: flex;
            padding: 18rpx 24rpx;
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
                    font-size: 28rpx;
                    font-weight: bold;
                }

                .card-desc {
                    color: #999;
                    font-size: 24rpx;
                }
            }

            image {
                width: 130rpx;
                height: 148rpx;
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