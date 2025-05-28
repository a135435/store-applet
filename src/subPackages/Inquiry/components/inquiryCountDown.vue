<template>
    <view class="inquiry-count-down">
        <view class="inquiry-count-down-time" v-if="diffRef > 0 && ( props.status === InquiryStatusEnum.CONSULTING || props.status === InquiryStatusEnum.WAITING ) ">
            <view class="inquiry-count-down-text" v-if="props.status === InquiryStatusEnum.CONSULTING">问诊中，</view>
            <span v-if="countDownHours > 0" class="time-item">
                <span class="time-number">{{ String(countDownHours).padStart(2, '0') }}</span>
                <span class="time-unit">小时</span>
            </span>
            <span v-if="showMinutes" class="time-item">
                <span class="time-number">{{ String(countDownMinutes).padStart(2, '0') }}</span>
                <span class="time-unit">分钟</span>
            </span>
            <span class="time-item">
                <span class="time-number">{{ String(countDownSeconds).padStart(2, '0') }}</span>
                <span class="time-unit">秒</span>
            </span>
        </view>
        <view class="inquiry-count-down-text"  v-if="props.status === InquiryStatusEnum.CONSULTING" >后结束</view>
        <view class="inquiry-count-down-text"  v-if="props.status === InquiryStatusEnum.COMPLETED" >问诊已结束</view>
        <view class="inquiry-count-down-text" v-if="props.status === InquiryStatusEnum.WAITING">未接诊自动退</view>
    </view>
</template>
<script lang="ts" setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import dayjs from 'dayjs';
import duration from 'dayjs/plugin/duration';
import { InquiryStatusEnum } from '@/enum/inquiryEnum';
dayjs.extend(duration);

const props = withDefaults(defineProps<{
    /** 倒计时时间字符串  */
    time: string,
    /** 问诊状态 */
    status: number
}>(), {
    time: '',
    status: InquiryStatusEnum.PENDING
})

/** 倒计时结束 */
const emits = defineEmits<{
    (e: 'end'): void
}>()

const countDownHours = ref(0);
const countDownMinutes = ref(0);
const countDownSeconds = ref(0);
const diffRef = ref(0);

const showMinutes = computed(() => {
    // 如果倒计时时间小于1小分钟，则不显示分钟
    return diffRef.value > 60 * 1000;
});


let timer = null;

/** 倒计时计算 */
const countDown = () => {
    const now = dayjs();
    const end = dayjs(props.time);
    diffRef.value = end.diff(now);

    if (diffRef.value <= 0) {
        emits('end');
        resetCountDown();
        return;
    }

    const durationTime = dayjs.duration(diffRef.value);
    countDownHours.value = durationTime.hours() + durationTime.days() * 24;
    countDownMinutes.value = durationTime.minutes();
    countDownSeconds.value = durationTime.seconds();
}

/** 重置倒计时 */
const resetCountDown = () => {
    countDownHours.value = 0;
    countDownMinutes.value = 0;
    countDownSeconds.value = 0;
    if (timer) {
        clearInterval(timer);
        timer = null;
    }
}

onMounted(() => {
    countDown();
    timer = setInterval(countDown, 1000);
});

onUnmounted(() => {
    if (timer) {
        clearInterval(timer);
        timer = null;
    }
});
</script>
<style lang="scss" scoped>
.inquiry-count-down {
    background-color: #fff;
    width: 100%;
    font-size: 24rpx;
    display: flex;
    align-items: center;
    gap: 8rpx;
    justify-content: center;
    padding-bottom: 4rpx;
    box-sizing: border-box;
    &-time {
        display: flex;
        align-items: center;
        .time-item {
            display: flex;
            align-items: center;
            
            .time-number {
                padding: 4rpx 8rpx;
                border-radius: 4rpx;
                color: #FF4D4D;
            }
            
            .time-unit {
                margin-left: 4rpx;
                color: #666;
            }
        }
    }
    &-text{
        color: #666;
    }
}
</style>
