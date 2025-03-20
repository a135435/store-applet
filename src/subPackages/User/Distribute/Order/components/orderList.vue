<template>
    <view class="orderList" >
        <orderCard  v-for="(item,index) in list" :key="item.id" @click.stop="jumpTo(item.code )" :orderInfo="item" ></orderCard>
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
            orderCode: code
        }
    });
}

const props = defineProps<{
    list: any[];
}>();

</script>
<style lang="scss" >
    .orderList{
        padding: 24rpx;
        box-sizing: border-box;   
    }
</style>