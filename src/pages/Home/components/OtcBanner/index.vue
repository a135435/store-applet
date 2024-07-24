<template>
    <view class="card-list">
        <view class="card-item" v-for="(item) in goodsList" :key="item.id">
            <OtcCard  :card-info="item" :imgWidth="336" :imgHeight="336" ></OtcCard>
        </view>
    </view>
</template>

<script setup lang="ts">
import OtcCard from "./components/Card.vue";
const props = withDefaults(defineProps<{
    goodsList: any[]
}>(), {
    goodsList: () => ([])
})
</script>

<style scoped lang="scss">
.card-list {
    box-sizing: border-box;
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    .card-item{
        margin-bottom: 20rpx;
        // width: calc(50% - 11rpx);
        width: 336rpx;
    }
}
</style>