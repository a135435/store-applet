<template>
    <view class="card-list">
        <CureCard :cardInfo="item" :custom-style="{ width: '320rpx', marginBottom:'20rpx'}" v-for="item in cureData" :key="item.id" />
    </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import CureCard from "./components/Card.vue";
const props = withDefaults(defineProps<{
    cureData:any[]
}>(), {
    cureData: ()=>([])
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