<template>
    <view class="tabs">
        <view class="tab-item" :class="{ active: curTab === item.value }" v-for="item in tabs" :key="item.value"
            @click="handleClick(item.value)">{{ item.name }}</view>
    </view>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { TabEnum } from "../types";
const props = withDefaults(defineProps<{
    curTab: TabEnum
}>(), {
    curTab: TabEnum.Recommend
})
const emits = defineEmits<{
    'update:curTab': [TabEnum]
}>()
const tabs = [
    {
        name: '推荐直播',
        value: TabEnum.Recommend
    },
    // {
    //     name: '看过的直播',
    //     value: TabEnum.Watch
    // }
]
const handleClick = (value: TabEnum) => {
    console.log('=====');
    emits('update:curTab', value)
}
</script>

<style scoped lang="scss">
.active {
    background-color: #fff;
    box-shadow: 0rpx 4rpx 11rpx -4rpx rgba(0, 0, 0, 0.2);
    border-radius: 8rpx;
}

.tabs {
    width: min-content;
    padding: 8rpx;
    display: flex;
    align-items: center;
    border-radius: 16rpx;
    background: #ECECEC;

    .tab-item {
        white-space: nowrap;
        padding: 10rpx 16rpx;
    }
}
</style>