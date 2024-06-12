<template>
    <van-dialog :use-slot="useSlot" :title="title" :message="message" :confirm-button-text="confirmButtonText"
        :cancel-button-text="cancelButtonText" :confirm-button-color="confirmButtonColor"
        :cancel-button-color="cancelButtonColor" @confirm="onConfirm" @cancel="onCancel" :before-close="beforeClose"
        :show-confirm-button="showConfirmButton" :show-cancel-button="showCancelButton" :use-title-slot="useTitleSlot"
        :show="_show" @close="onClose">
        <view class="content">
            <view class="content-title">
                <slot name="title"></slot>
            </view>
            <view class="content-warp">
                <slot></slot>
            </view>
            <van-button v-if="isShowContentSlotBtn" type="primary" round @click="handleClick"
                custom-style="width: 100%;">{{ btnText }}</van-button>
        </view>
    </van-dialog>
</template>

<script setup lang="ts">
import { computed, ref, useAttrs } from "vue";
interface Props {
    show: boolean;
    btnText: string;
    title: string;
    message: string;
    useTitleSlot: boolean;
    useSlot: boolean;
    showCancelButton?: boolean;
    showConfirmButton?: boolean;
    isShowContentSlotBtn: boolean;
    confirmButtonText: string;
    cancelButtonText: string;
    confirmButtonColor: string;
    cancelButtonColor: string;
    beforeClose?: (action: string) => boolean | Promise<boolean>;
}
console.log(useAttrs());
const props = withDefaults(defineProps<Props>(), {
    show: false,
    message: '',
    title: '温馨提示',
    btnText: '我知道了',
    useTitleSlot: false,
    useSlot: true,
    showCancelButton: false,
    showConfirmButton: false,
    isShowContentSlotBtn: true,
    confirmButtonText: '确定',
    cancelButtonText: "取消",
    confirmButtonColor: 'var(--primary-color)',
    cancelButtonColor: '#333',
    beforeClose: () => true,
})
const emits = defineEmits<{
    (e: "update:show", val: boolean): void;
    (e: "onClose"): void;
    (e: "onConfirm"): void;
    (e: "onCancel"): void;
}>()
const _show = computed({
    get: () => props.show,
    set: (val: boolean) => emits('update:show', val)
})
const onClose = () => {
    _show.value = false
}
const handleClick = () => {
    _show.value = false
    emits('onClose')
}
const onConfirm = () => {
    emits('onConfirm')
}
const onCancel = () => {
    emits('onCancel')
}
</script>

<style scoped lang="scss">
.content {
    color: #666666;
    padding: var(--dialog-header-padding-top, 24px) 32rpx;
    padding-top: 0;

    .content-title {
        margin-bottom: 12rpx;
    }

    .content-warp {
        font-size: 28rpx;
        margin-bottom: 12rpx;
        max-height: 40vh;
        overflow-y: scroll;
        box-sizing: border-box;
        word-break: break-all;
    }
}
</style>