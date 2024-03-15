<template>
    <van-dialog use-slot  title="温馨提示" :show="_show" :show-confirm-button="false"  :show-cancel-button="false" 
        @close="onClose" >
        <view class="content">
            <view class="tip">按照政策规定，处方药不能与其他商品一起下单，请重新勾选</view>
            <van-button type="default" round @click="handleClick" custom-style="width: 100%;"
                    color='linear-gradient(to right, #FF8A00 35%, #FF4D00 100%)'>我知道了</van-button>
        </view>
    </van-dialog>
</template>

<script setup lang="ts">
import { computed,ref } from "vue";
interface Props {
    show: boolean;
}
const props = withDefaults(defineProps<Props>(),{
    show:false
})
const emits = defineEmits<{
    (e:"update:show",val:boolean):void;
    (e:"onClose"):void;
}>()
const _show = computed({
    get:()=>props.show,
    set:(val:boolean)=>emits('update:show',val)
})
const onClose = ()=>{
  _show.value = false
}
const handleClick = ()=>{
    _show.value = false
    emits('onClose')
    console.log('确认')
}
</script>

<style scoped lang="scss">
.content{
    color: #666666;
    padding: 20rpx;
    .tip{
        font-size: 28rpx;
        margin: 0 20rpx 50rpx;
    }
}
</style>