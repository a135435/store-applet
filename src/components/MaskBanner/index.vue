<template>
    <view class="mask" :style="customStyle">
        <template v-if="isUseTypeMask">
            <view class="pres-mask" v-if="type === 'pres'">
                <view>{{ typeMap['pres'] }}</view>
                <view>请在药师指导</view>
                <view>下使用</view>
            </view>
            <view class="stock-mask" v-else-if="type === 'stock'">
                {{ typeMap['stock'] }}
            </view>
            <view class="normal-mask" v-else-if="isNormalType">
                {{ typeMap[type] }}
            </view>
        </template>
        <slot v-else></slot>
    </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { computed } from "vue";
type MaskType = 'stock' | 'pres' | 'shelves' | 'stockPlain' | 'specDeleted'
const props = withDefaults(defineProps<{ isFixed: boolean, isUseTypeMask: boolean, type: MaskType }>(), {
    isFixed: true,
    isUseTypeMask: false,
    type: null,
})
const typeMap: Record<MaskType, string> = {
    'pres': '处方药',
    'stock': '无库存',
    'shelves': '已下架',
    'stockPlain': '无库存',
    'specDeleted': '规格已删除'
}
const normalTypeKeys = ref<string[]>(['stock', 'shelves', 'specDeleted'])
const isNormalType = computed(() => {
    return normalTypeKeys.value.includes(props.type)
})
const customStyle = computed(() => {
    let styles = {};
    if (props.isFixed) {
        styles = {
            position: 'absolute',
            left: 0,
            top: 0,
            zIndex: 1
        }
    }
    return styles
})
</script>

<style scoped lang="scss">
.mask {
    border-radius: 20rpx;
    width: 100%;
    height: 100%;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: rgba(0, 0, 0, .4);
    font-size: 22rpx;

    .pres-mask {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;

        view {
            text-align: center;
        }
    }

    .stock-mask {
        background-color: #FF6864;
        border-radius: 50%;
        color: #fff;
        padding: 35rpx 20rpx;
    }

    .normal-mask {}
}
</style>