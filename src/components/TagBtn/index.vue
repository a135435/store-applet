<template>
    <view class="tag-btn" :class="{ [`${props.type}-active`]: active }" :style="_customStyle">
        <slot></slot>
    </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { StyleValue } from "vue";
type BtnType = "primary" | "success" | "warning" | "danger";
const props = withDefaults(
    defineProps<{
        active: boolean;
        customStyle?: StyleValue;
        type?: BtnType;
        isUseBorder?: boolean;
    }>(),
    {
        active: false,
        customStyle: "",
        type: "primary",
        isUseBorder: true,
    }
);
const _customStyle = computed(() => {
    return [
        props.customStyle,
        {
            borderColor: props.isUseBorder ? props.active ? `var(--${props.type}-color) !important` : '#eeeeee !important' : "transparent !important",
        },
    ];
});
</script>

<style scoped lang="scss">
.primary-active {
    border-color: var(--primary-color) !important;
    background-color: var(--primary-color-fill-color) !important;
    color: var(--primary-color) !important;
}

.success-active {
    border-color: var(--success-color) !important;
    background-color: var(--success-color-fill-color) !important;
    color: var(--success-color) !important;
}

.warning-active {
    border-color: #ff6864 !important;
    background-color: #f5faff !important;
    color: #ff6864 !important;
}

.danger-active {
    border-color: var(--error-color) !important;
    background-color: var(--error-color-fill-color) !important;
    color: var(--error-color) !important;
}

.tag-btn {
    color: #999;
    font-size: 24rpx;
    padding: 6rpx 16rpx;
    border-radius: 80rpx;
    border: 2rpx solid #eeeeee;
    white-space: nowrap;
}
</style>
