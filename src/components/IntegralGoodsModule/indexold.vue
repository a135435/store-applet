<template>
    <view class="card-list">
        <view class="card-item" v-for="(item) in goodsList" :key="item.id">
            <goods-card  :goodsData="item"  ></goods-card>
        </view>
    </view>
    <van-empty description="暂无商品" :image='empty' v-if="goodsList.length == 0" />

</template>

<script setup lang="ts">
import goodsCard from "./components/card.vue";
import empty from "@/static/images/category/empty.png"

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