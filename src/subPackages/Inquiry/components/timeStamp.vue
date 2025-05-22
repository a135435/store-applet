<template>
    <view class="time-stamp">
        {{ timeStamp }}
    </view>
</template>

<script setup lang="ts">
import dayjs from 'dayjs'
import { computed } from 'vue'
const props = withDefaults(defineProps<{
    time: number
}>(), {
    time: 0
})

const timeStamp = computed(() => {
    if (!props.time) {
        return '--'
    }
    const now = dayjs()
    const time = dayjs.unix(props.time)
    if (time.isSame(now, 'day')) {
        return time.format('HH:mm')
    }
    if (time.isSame(now, 'year')) {
        return time.format('MM月DD日 HH:mm')
    }
    return time.format('YYYY年MM月DD日 HH:mm')
})



</script>

<style lang="scss" scoped>
.time-stamp{
    font-size: 24rpx;
    color: #999999;
    text-align: center;
    width: 100%;
    height: 84rpx;
    line-height: 84rpx;
}
</style>
