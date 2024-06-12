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
        content:"购买商品线上不收取费用，发货到达目的地后，用户收货时由物流公司收取商品费用。"
    },
    {
        title:"支持订单支付",
        content:"线上收取定金费用，除定金以外费用发货到达目的地后，用户收货时由物流公司收取剩余商品费用。"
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