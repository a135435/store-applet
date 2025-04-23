<template>
    <view class="prescription-type-container" :class="infoMap[status].class">
        {{ infoMap[props.status].name }}
    </view>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { PrescriptionStatus } from '@/enum/orderTypesEnum'
const props = withDefaults(defineProps<{
    status?: PrescriptionStatus
}>(), {
    status: PrescriptionStatus.Pending
})

const infoMap = {
    [PrescriptionStatus.Pending]: {
        name: '购买处方药，请问诊开方后再付款',
        class: 'prescription-type-wait'
    },
    [PrescriptionStatus.Issued]: {
        name: '医生已开方，请尽快付款',
        class: 'prescription-type-success'
    }
}
</script>
<style scoped lang="scss">
.prescription-type-container {
    width: 100%;
    border-radius: 8rpx;
    padding: 10rpx 20rpx;
    font-size: 24rpx;
    box-sizing: border-box;
    text-align: center;
    margin-bottom: 10rpx;
}
.prescription-type-wait {
    color: #FF6864;
    background: #FFF0EF;
}
.prescription-type-success {
    color: #3ED485;
    background: #EDFCF4;
}
</style>

