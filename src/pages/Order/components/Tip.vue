<template>
    <van-dialog use-slot  :title="props.title" :show="_show" :show-confirm-button="false"  :show-cancel-button="false"
        @close="onClose" >
        <view class="content">
            <view class="tip">{{ props.desc }}</view>
            <van-button v-if="!props.type" type="default" round @click="handleClick" custom-style="width: 100%;"
                    color='linear-gradient(to right, #FF8A00 35%, #FF4D00 100%)'>{{ props.btn_2 }}</van-button>
            <van-button v-if="props.type" type="default" round @click="handleClick"
                        custom-style="width: 40%;background-color: #F8F8F8;margin:0 10% 0 5%"
                        >{{ props.btn_1 }}</van-button>
            <van-button v-if="props.type" type="default" round @click="Ok" custom-style="width: 40%; margin-right:5%"
                        color='linear-gradient(to right, #FF8A00 35%, #FF4D00 100%)'>{{ props.btn_2 }}</van-button>
        </view>
    </van-dialog>
</template>

<script setup lang="ts">
import { computed,ref } from "vue";
interface Props {
    show: boolean;
    //标题
    title: string;
    //展示内容
    desc: string;
    //按钮类型
    type: number;
    //按钮内容
    btn_1: string;
    btn_2: string;
}
const props = withDefaults(defineProps<Props>(),{
    show:false,
    title:'温馨提示',
    desc:'',
    type:0,
    btn_1: '取消',
    btn_2: '确定',
})
const emits = defineEmits<{
    (e:"update:show",val:boolean):void;
    (e:"onClose"):void;
    (e:"onOk"):void;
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
const Ok = () => {
  emits('onOk')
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