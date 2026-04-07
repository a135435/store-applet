<!--
 * @module components/store/StorePopup/components/ExpressTipModal.vue
 * @description ExpressTipModal 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * ExpressTipModal 功能组件
 -->
<template>
	<van-popup round :show="_show" closeable close-icon="close" position="bottom" :style="customStyle" @close="onClose"
		:safe-area-inset-bottom='safeBottom' lock-scroll>
		<view class="popup-content">
            <view class="content-tip" v-for="(item,index) in tipList" :key="index">
                <view class="tip-title">{{`${index+1}、${ item.title }:`}}</view>
                <view class="tip-content">{{ item.content }}</view>
            </view>
        </view>
	</van-popup>
</template>

<script setup lang="ts">
import { ref,computed,type StyleValue } from "vue";
interface Props {
	show: boolean;
	safeBottom: boolean;
	customStyle: StyleValue;
}
interface Option {
    title:string;
    content:string;
}
const props = withDefaults(defineProps<Props>(), {
	show: false,
	safeBottom: true,
	customStyle: () => ({}),
})
const emits = defineEmits<{
	(e: 'update:show', val: boolean): void;
	(e: 'refresh'): void;
}>()
const _show = computed({
	get: () => props.show,
	set: (val) => emits('update:show', val)
})
const tipList = ref<Option[]>([
    {
        title:"支持物流代收",
        content:"商品的所有费用以及邮寄商品所需的邮费全额在用户签收货物时由物流公司进行收取。"
    },
    {
        title:"支持定金支付",
        content:"先收取定金及邮寄商品所需的邮费，剩余尾款在用户签收货物时由物流公司进行收取。"
    },
])
const onClose = () => {
	_show.value = false
	emits('refresh')
}
</script>

<style lang="scss" scoped>
.popup-content{
    font-size: 28rpx;
	padding: 120rpx 32rpx;
	box-sizing: border-box;
    .content-tip{
    margin-bottom: 16rpx;
        .tip-title{
            margin-bottom: 10rpx;
        }
        .tip-content{
            color: #666666;
        }
    }
}
</style>