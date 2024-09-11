<template>
    <view class="collapse-box">
        <view class="collapse-header">
            <view class="header-left">
                <slot name="left">
                    {{ title }}
                </slot>
            </view>
            <view class="header-right" v-if="list.length > 3" @click="handleCollapse">
                <view class="right-text">{{ `${!isShow?'展开':'收起'}分类` }}</view>
                <van-icon :name="isShow ? 'arrow-up' : 'arrow-down'" size="24rpx" />
            </view>
        </view>
        <view class="collapse-content" v-if="list.length > 1" :style="customStyle">
            <view class="content-item" :class="{ active: cateId === item.id }" @click="handleClick(item.id)"
                v-for="item in list" :key="item.id">
                <image mode="aspectFit" :src="item.iconPath" class="logo"></image>
                <view class="content-item_text">{{ item.name }}</view>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, getCurrentInstance, computed, nextTick, watch, reactive,StyleValue } from "vue";
interface Props {
    title: string;
    list: any[];
    cateId: string;
}
const props = withDefaults(defineProps<Props>(), {
    title: "全部",
    list: () => ([]),
    cateId: null,
});
const emits = defineEmits<{
    (e: 'update:cateId', cateId: string): void;

}>()
const instance = getCurrentInstance()
const query = uni.createSelectorQuery().in(instance)
const productViewH = ref<number>(0);
const ProductDropH = ref<number>(0);
const row = ref<number>(1);
const column = ref<number>(3);
const isShow = ref(false);
const customStyle = computed<StyleValue>(() => {
    const statusH = isShow.value ? `${productViewH.value}px` : `${ProductDropH.value}px`
    return {
        height: props.list.length > row.value && productViewH.value ? statusH : 'auto',
    }
})
const handleCollapse = () => {
    isShow.value = !isShow.value;
};
const handleClick = (id: string) => {
    isShow.value = false
    emits('update:cateId', id)
}
const getViewH = async (selector: string): Promise<number> => {
    return new Promise<number>((resolve, reject) => {
        query
            .select(selector)
            .boundingClientRect((res: any) => {
                if (res) {
                    resolve(<number>res.height)
                } else {
                    reject('获取失败')
                }
            })
            .exec();
    })
}
watch(() => props.list, () => {
    isShow.value = false
    productViewH.value = 0
    ProductDropH.value = 0
    if (!props.list.length) {
        return
    }
    nextTick(async () => {
        try {
            const rows = Math.ceil(props.list.length / column.value)
            const childH = await getViewH('.collapse-content .content-item')
            productViewH.value = childH * rows  + (10*rows)
            ProductDropH.value = childH * row.value
        } catch (error) {
            console.log(error)
        }
    })
}, {
    deep: true,
    immediate: true
})
</script>

<style lang="scss" scoped>
.active {
    color: var(--primary-color) !important;
    border: 2rpx solid var(--primary-color) !important;
}

.collapse-box {
    width: 100%;
    margin-bottom: 32rpx;

    .collapse-header {
        display: flex;
        align-items: center;
        justify-content: space-between;

        .header-left {
            font-size: 32rpx;
            font-weight: bold;
            margin-right: 10rpx;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        .header-right {
            display: flex;
            align-items: center;
            cursor: pointer;

            .right-text {
                color: #666666;
                margin-right: 10rpx;
            }
        }
    }

    .collapse-content {
        display: grid;
        margin-top: 32rpx;
        grid-template-columns: repeat(3, 32%);
        gap: 10rpx;
        box-sizing: border-box;
        overflow: hidden;
        transition: all 0.3s;

        .content-item {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            font-size: 28rpx;
            padding: 12rpx;
            color: #333333;
            border-radius: 16rpx;
            border: 2rpx solid transparent;

            image {
                width: 72rpx;
                height: 72rpx;
                margin-bottom: 16rpx;
            }

            .content-item_text {
                text-overflow: ellipsis;
                overflow: hidden;
                white-space: nowrap;
                max-width: 100%;
            }
        }
    }
}
</style>
