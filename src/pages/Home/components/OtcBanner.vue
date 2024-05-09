<template>
    <view class="card-list">
        <view class="card-item" v-for="item in list" :key="item.id">
            <view class="header-box">
                <MaskBanner v-if="item.stock == 0">
                    无库存
                </MaskBanner>
                <van-image width="100%" height="350rpx" :src="item.img" :lazy-load="true" />
            </view>
            <view class="content-box">
                【{{item.commonName}}】{{ item.name }} {{ item.sku }}
            </view>
            <view class="footer-box">
                <view class="price">
                    <text>￥</text>
                    <text>{{ item.price }}</text>
                </view>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import MaskBanner from "@/components/MaskBanner/index.vue";
const props = withDefaults(defineProps<{ list: any[] }>(), {
    list: () => ([])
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
        box-sizing: border-box;
        width: calc(100% / 2.1);
        margin-bottom: 20rpx;

        .header-box {
            position: relative;
        }

        .content-box {
            margin: 20rpx 0;
            display: -webkit-box;
            -webkit-box-orient: vertical;
            -webkit-line-clamp: 2;
            overflow: hidden;
            text-overflow: ellipsis;
            font-size: 28rpx;
            font-weight: bold;
        }

        .footer-box {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 24rpx;

            .price {
                font-size: 24rpx;
                font-weight: bold;
                color: var(--primary-color);
                text{
                    &:nth-child(2){
                        font-size: 30rpx;
                        font-weight: bold;
                    }
                }
            }
        }
        &:nth-last-child(-n+2) {
            margin-bottom: 0;
        }
    }
}
</style>