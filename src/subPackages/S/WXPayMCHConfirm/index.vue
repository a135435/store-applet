<template>
    <view class="WXPayMCHConfirm-wrapper">
        <img class='icon' @click='redirectToConfirmPage' :src="MchConfirm" alt="">
    </view>
</template>
<script setup lang="ts">    
import MchConfirm from "@/assets/image/MCHConfirm/mchConfirm.png"
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";

async function redirectToConfirmPage(){
    // 显示二次确认弹框
    uni.showModal({
        content: '是否前往奖励中心领取奖励？',
        confirmText: '确定',
        cancelText: '取消',
        success: (res) => {
            if (res.confirm) {
                navigateTo({
                    url: RouteName.RewardCenter,
                });
            }
        }
    }); 
    return
}

</script>
<style scoped lang="less">
.WXPayMCHConfirm-wrapper{
    .icon{
        width: 60px;
        height: 60px;
    }
}
.popup-title {
    text-align: center;
    font-size: 16px;
    line-height: 40px;
    font-weight: 600;
    color: #333333;
    position: relative;
    .closeBtn{
        position: absolute;
        right: 15px;
        top: 50%;
        transform: translate(0px, -50%);
        cursor: pointer;
    }
}
.result-container{
    width: 100%;
    height: calc(100% - 40px);
}

</style>