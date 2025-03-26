<template>
    <van-popup round :show="props.show" position="bottom" @click-overlay="closePopup" :style="style" teleport="body">
        <slot></slot>
        <van-button round @click="closePopup" class="more-btn" type="default" color="#F8F8F8" size="large">取消</van-button>
    </van-popup>
</template>
<script setup lang="ts">
type JPopupMoreProps = {
    show: boolean,
    isCanClose?:boolean,
    style?: string | object;
}
const props = withDefaults(
    defineProps<JPopupMoreProps>(),
    {
        show: false,
        isCanClose:false,
        style:()=>({ height: '30%',padding:'12px'})
    }
)
const emits = defineEmits<{
    (e:'update:show',value:boolean):void
}>()

function closePopup(){
    emits('update:show',false)
}
</script>
<style scoped lang="less">
.more-btn{
    margin-top:8px;
    color:#333333 !important;
    font-size:14px !important;
}
</style>
