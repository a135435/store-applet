<template>
    <view class="card-list">
        <view class="card-item" v-for="(item) in goodsList" :key="item.id">
            <OtcCard  :card-info="item" imgWidth="100%" :imgHeight="344" ></OtcCard>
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
    // display: grid;
    // flex-wrap: wrap;
    // align-items:start;
    // gap: 14rpx;
    // grid-template-columns:repeat(auto-fit, 49%);
    // justify-content: space-between;
    column-count:2;
    column-gap:14rpx;
    .card-item{
        overflow: hidden;
        box-sizing: border-box;
        border-radius: 16rpx;
        background-color: #fff;
        // margin-bottom: 16rpx;
        // width: 50%;
        // width: 344rpx;
        break-inside:avoid;
        margin-bottom:10px;
    }
}
</style>