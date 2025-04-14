<template>
    <van-dialog title="温馨提示" :message="tipContext" messageAlign="left" :showConfirmButton="false" use-slot
            :show="show">
            <view class="dialog-contanier">
                <view class="context">
                    {{ tipContext }}
                </view>
                <view class="dialog-button">
                    <van-button type="primary" @click="dialogAffirm" round block>{{dialogBtnText}}</van-button>
                </view>
            </view>
        </van-dialog>
</template>
<script setup lang="ts">
import { ref, computed } from 'vue';

const props = withDefaults(defineProps<{
    tipContext?: string;
    show?: boolean;
    dialogBtnText?: string;
}>(), {
    tipContext: '医生将根据您提交的复诊信息开具处方，请仔细阅读药品说明书，谨遵医嘱用药。',
    show: false,
    dialogBtnText: '知道了',
});

const dialogAffirm = () => {
    emit('onConfirm');
}

const emit = defineEmits<{
    (e: 'update:show', value: boolean): void
    (e: 'onConfirm'): void
}>();

const _show = computed({
    get: () => props.show,
    set: (val: boolean) => emit('update:show', val)
});
</script>
<style scoped lang="scss">
.dialog-contanier {
    padding: 16rpx 32rpx 48rpx 32rpx;

    .context {
        font-size: 28rpx;
        line-height: 44rpx;
        color: #666666;
        margin-bottom: 32rpx;
        text-align: center;
    }

    .dialog-button {
        ::v-deep button {
            width: 100%;
        }
    }
}
</style>