<template>
    <view class="card-list">
        <view class="card-item" v-for="item in cureData" :key="item.id" :style="{width: cardWidth + 'rpx'}">
            <CureCard :cardInfo="item" :imgWidth="cardWidth" :imgHeight="336" />
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import CureCard from "./components/Card.vue";
const props = withDefaults(defineProps<{
    cureData:any[];
    cardWidth?:number;
}>(), {
    cureData: ()=>([]),
    cardWidth: 336,
})
</script>

<style scoped lang="scss">
.card-list {
    box-sizing: border-box;
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    .card-item {
        // width: calc(50% - 11rpx);
        width: 336rpx;
        margin-bottom: 18rpx;
    }
}
</style>