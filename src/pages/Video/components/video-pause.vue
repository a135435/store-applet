<template>
    <view v-if="props.show" class="mask">
        <image :src="pause" class="pause" />
    </view>
</template>

<script lang="ts" setup>
/** 静态资源 */
import pause from "@/static/svg/pause.svg"

/** props */
const props = defineProps<{
    show: boolean
}>()

</script>


<style lang="scss" scoped>
.mask {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(0, 0, 0, 0.1);
    display: flex;
    justify-content: center;
    align-items: center;
    .pause {
        width: 120rpx;
        height: 120rpx;
    }
}
</style>