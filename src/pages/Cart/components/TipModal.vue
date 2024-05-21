<template>
    <van-dialog use-slot  title="温馨提示" :show="_show" :show-confirm-button="false"  :show-cancel-button="false" 
        @close="onClose" >
        <view class="content">
            <view class="tip">{{ text }}</view>
            <van-button type="primary" round @click="handleClick" custom-style="width: 100%;">{{ btnText }}</van-button>
        </view>
    </van-dialog>
</template>

<script setup lang="ts">
import { computed,ref } from "vue";
interface Props {
    show: boolean;
    text:string;
    btnText:string;
}
const props = withDefaults(defineProps<Props>(),{
    show:false,
    text:'',
    btnText:'我知道了'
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