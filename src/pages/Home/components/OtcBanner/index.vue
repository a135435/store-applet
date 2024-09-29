<template>
    <view class="card-list">
        <view class="card-item" v-for="(item) in goodsList" :key="item.id">
            <OtcCard  :card-info="item"></OtcCard>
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
    column-count:2;
    column-gap:14rpx;
    break-inside:avoid;
    .card-item{
        overflow: hidden;
        box-sizing: border-box;
        border-radius: 16rpx;
        background-color: #fff;
        margin-bottom:10px;
        break-inside:avoid;
    }
}
</style>