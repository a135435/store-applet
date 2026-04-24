<!--
 * @module components/store/StorePopup/pages/EditAddress/components/buttonGroup.vue
 * @description buttonGroup 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * buttonGroup 功能组件
 -->
<template>
    <view class="buttonGroup" :style="customStyle">
        <van-button  style="width: 48%;" round type="default" @click="$emit('cancel')" block>取消</van-button>
        <van-button style="width: 48%;" color="linear-gradient(90deg, #FF8A00 0%, #FF4D00 100%)"
            @click="$emit('confirm')" type="primary" round block>{{ title }}
        </van-button>
    </view>
</template>

<script lang="ts" setup>
import { computed } from 'vue'

defineEmits<{
    (e: 'cancel'): void;
    (e: 'confirm'): void;
}>()

// 距离底部距离
const customStyle = computed(() => {
    return {
        marginBottom: `0px`,
    }
})

const props = defineProps<{
    title: string;
}>()

</script>

<style lang="scss" scoped>
.buttonGroup {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #fff;
    padding: 10rpx 20rpx;
    box-sizing: border-box;
}
</style>