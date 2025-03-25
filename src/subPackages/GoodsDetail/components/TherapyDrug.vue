<template>
    <view class="therapy-box">
        <template v-for="item in list" :key="item.key">
            <view class="therapy-item" v-if="item.isShow">
                <view class="lebel">{{ item.label }}</view>
                <view class="content" v-if="item.key === 'productList'">
                    <ProductList :list="productList" :remark="remark"/>
                </view>
                <view class="content" v-else>
                    {{ item.value }}
                </view>
            </view>
        </template>
    </view>
</template>

<script setup lang="ts">
import { ref, watch, computed } from "vue";
import ProductList from "./ProductList.vue";
import { isObject } from "@/utils/isUtils";
const props = withDefaults(defineProps<{
    state: any,
    remark:string,
    productList?: any[]
}>(), {
    state: () => ({}),
    productList: () => ([]),
    remark:''
})
const excludeKeys = ['productList']
const list = ref([
    {
        key: "productList",
        label: "产品列表",
        value: "",
        isShow: true,
    },
    {
        key: "uses",
        label: "功能主治",
        value: "",
        isShow: true,
    },
    {
        key: "dosage",
        label: "服用方式",
        value: "",
        isShow: true,
    },
    {
        key: "appropriateCrowd",
        label: "适宜人群",
        value: "",
        isShow: true,
    },
    {
        key: "contraindications",
        label: "禁忌人群",
        value: "",
        isShow: true,
    },
    {
        key: "combination",
        label: "配搭优势",
        value: "",
        isShow: true,
    },
])
watch(() => props.state, (newVal) => {
    if (isObject(newVal)) {
        list.value.forEach(item => {
            item.value = newVal[item.key] || ''
            if (!excludeKeys.includes(item.key) && !item.value) {
                item.isShow = false
            }
        })
    }
}, { deep: true, immediate: true })
</script>

<style scoped lang="scss">
.therapy-box{
    font-size: 24rpx;
    color: #666;
    .therapy-item{
        display: flex;
        margin-bottom: 32rpx;
        .lebel{
            margin-right: 32rpx;
            width: 48rpx;
            line-height: 40rpx;
            font-weight: 400;
        }
        .content{
            flex: 1;
            word-break: break-all;
            font-size: 28rpx;
            color: #333333;
            line-height: 44rpx;
        }
    }
}
</style>