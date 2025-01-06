<template>
    <view class="orderList" >
        <orderCard v-for="item in 3" @click="jumpTo(item )" ></orderCard>
    </view>
</template>
<script setup lang="ts">
import orderCard from "./orderCard.vue";
import { ref } from "vue";
import { navigateTo , switchTab } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';
const jumpTo = (code) => {
    navigateTo({
        url: RouteName.DistributeOrderDetail,
        props:{
            code: code
        }
    });
}
</script>
<style lang="scss" >
    .orderList{
        padding: 24rpx;
        box-sizing: border-box;   
    }
</style>