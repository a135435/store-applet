<template>
    <view class="visitor-info-wrapper">
        <view class="info-wrapper">
            <image class='user-avatar' :src="userStore.userInfo.avatarImg" alt=""></image>
            <view>
                <view class="user-info">
                    <p class="user-name">{{ userStore.userInfo.name }}</p>
                    <p class="user-id"> ID:{{ userStore.userInfo.number || userStore.userInfo.id}}</p>
                </view>
            </view>
        </view>
        <!-- 不知道统计什么，先注释 -->
        <!-- <view class="statistics-wrapper">
            <view v-if="courseMinVirtualNum && courseMaxVirtualNum" class="statistics-label" style='background: #ECEEFF;'>
                <image :src="CountSrc" alt="">
                <p>{{ randomUserCountRef }}</p>
            </view>
        </view> -->
    </view>
</template>

<script setup lang="ts">
// import { useUserStore } from '@/stores/modules/user';
// import { useCourseVirtualNumber } from '@/pages/S/Demo/components/VirtualNumber/hooks/useCourseVirtualNumber';
import { onBeforeUnmount, onMounted, ref } from 'vue';
// import CountSrc from "@/assets/image/course/count.png"
// const userStore = useUserStore()

const userStore = ref({
    userInfo: {
        avatarImg: "https://thirdwx.qlogo.cn/mmopen/vi_32/n2Ru77WgLduicntDUqDxLGKsKHGCCzr6l2UgPfhxLK9AbsPiaVqGE56IpzltCqgeJaKia7ysz7xTMWnIRrGM4arlA/132",
        canExport: false,
        dealerId: "1792485112580407297",
        dealerName: "Z·H",
        gmName: "人民币.",
        groupMgrId: "1792485609131347970",
        id: "1898977443679961089",
        isAttendClassPhoneVerify: 0,
        isEnableQwPlug: 0,
        isExamine: 0,
        isExemptionVerification: 0,
        isFirstWatchReward: 1,
        isNewLink: 0,
        isRegisterNumber: 0,
        isRegistrationPhoneVerify: 0,
        linkRelay: 0,
        mobile: "",
        money: 0,
        name: "嘟嘟",
        number: "11161327",
        registerTime: "2025-03-10 14:01:22",
        shareNewMemberView: 1,
        status: 1,
        token: "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJSSzoiOiIxOTAwMTU3Mjk3NTg2NjAxOTg1IiwiZXhwIjoxNzQyNDY4OTc3LCJpYXQiOjE3NDE4Njc3Nzd9.vZrRO5QC63kF_zt1OkJB8mj4nMHme_SxLypuuxfqhJU",
        type: 1,
        unionId: ""
    }
})

// const {
//     startCalcCourseVirtualNumberTimer,
//     stopCalcCourseVirtualNumberTimer,
//     randomUserCountRef,
//     courseMinVirtualNum,
//     courseMaxVirtualNum
// } = useCourseVirtualNumber()
// onMounted(()=>{
//     startCalcCourseVirtualNumberTimer()
// })
// onBeforeUnmount(()=>{
//     stopCalcCourseVirtualNumberTimer()
// })


</script>

<style scoped lang="scss">
 .visitor-info-wrapper {
    display: flex;
    margin-bottom: 12px;
    justify-content: space-between;
    align-items: center;
    .info-wrapper {
        display: flex;
        .user-avatar {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            margin-right: 8px;
        }
        .user-info {
            line-height: 24px;
            .user-name {
                color: #333333;
                font-size: 14px;
                font-weight: 600;
                line-height: 18px;
            }
            .user-id {
                color: #999999;
                font-size: 10px;
                line-height: 14px;
            }
        }
    }
    .statistics-wrapper{
        .statistics-label{
            display: flex;
            align-items: center;
            justify-content: center;
            min-width: 52px;
            height: 20px;
            border-radius: 43px;
            padding: 0px 6px;
            font-size: 12px;
            .share-img{
                width: 12px;
            }
            p{
                font-size: 10px;
                font-weight: 400;
                color: #4051FF;
                line-height: 16px;
                margin-left: 4px;
            }
        }
    }
}


</style>