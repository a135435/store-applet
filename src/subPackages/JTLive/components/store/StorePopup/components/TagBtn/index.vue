<!--
 * @module components/TagBtn
 * @description TagBtn 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * TagBtn 功能组件
 -->
<template>
    <div class="tag-btn" :class="_class">
        <slot></slot>
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
type BtnType = 'primary' | 'success' | 'warning' | 'danger';
const props = withDefaults(defineProps<{
    active: boolean;
    type?: BtnType;
    disabled: boolean;
}>(), {
    active: false,
    type: 'warning',
    disabled: false
})
const _class = computed(() => {
    return {
        'disabled': props.disabled,
        [`${props.type}-active`]: props.active
    }
})
</script>

<style scoped lang="scss">

.primary-active {
    border-color: var(--primary-color) !important;
    background-color: #f5faff !important;
    color: var(--primary-color) !important;
}

.success-active {
    border-color: var(--success-color) !important;
    background-color: #f5faff !important;
    color: var(--success-color) !important;
}

.warning-active {
    border-color: var(--warming-color) !important;
    background-color: #f5faff !important;
    color: var(--warming-color) !important;
}

.danger-active {
    border-color: var(--error-color) !important;
    background-color: #f5faff !important;
    color: var(--error-color) !important;
}

.disabled {
    filter: opacity(50%);
    cursor: not-allowed;
    pointer-events: none;
    background-color: #f5faff !important;
}

.tag-btn {
    color: #999;
    font-size: 24rpx;
    padding: 8rpx 32rpx;
    border-radius: 80rpx;
    border: 2rpx solid #EEEEEE;
    cursor: pointer;
    white-space: nowrap;
}
</style>