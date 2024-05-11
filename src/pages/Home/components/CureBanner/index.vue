<template>
    <view class="card-list">
        <view class="card-item" v-for="item in cureData" :key="item.id">
            <Card :cardInfo="item" />
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import Card from "./components/Card.vue";
import { queryGoodslistSearch } from "@/services/api/product";
const cureData = ref<any>([])
const loading = ref<boolean>(false)
const getCureData = async () => {
    try {
        loading.value = true;
        const params = {
            data: {
                type: 2
            },
            pageVO: {
                current: 1,
                size: 10,
            },
        };
        const { records } = await queryGoodslistSearch(params);
        cureData.value = records;
    } catch (error) {
        uni.showToast({
            title: `获取失败：${error}`,
            mask: true,
            icon: "none",
        });
    } finally {
        loading.value = false
    }
}
onMounted(() => {
    getCureData()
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
        width: calc(100% / 2.1);
        margin-bottom: 20rpx;
    }
}
</style>