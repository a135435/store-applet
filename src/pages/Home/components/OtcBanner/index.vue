<template>
    <view class="card-list">
       <OtcCard v-for="(item) in goodsList" :key="item.id" :card-info="item" :custom-style="{ width: '320rpx', marginBottom:'20rpx'}"></OtcCard>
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
}
</style>