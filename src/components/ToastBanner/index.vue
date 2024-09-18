<template>
   <view class="toast-box" :style="customStyle" v-if="_show">
    <view class="content">
        <slot>{{ message }}</slot>
    </view>
   </view>
</template>

<script setup lang="ts">
import { ref ,computed,watch,onUnmounted,type StyleValue} from "vue";
const props = withDefaults(defineProps<{
    message?: string,
    show?: boolean,
    duration?: number;
    mask?: boolean;
}>(), {
    message:'',
    show:false,
    duration: 2000,
    mask: true
})
const emit = defineEmits<{
    (e: 'update:show', val: boolean): void
}>()
const timer = ref<number>(null)
const _show = computed({
    get: () => props.show,
    set: (val) =>  emit('update:show', val)
})
const duration = computed(()=>{
    return props.duration || 2000
})
watch(()=>props.show, (val) => {
    if(val){
        timer.value = setTimeout(() => {
            _show.value = false
        }, duration.value)
        return
    }
    timer.value && clearTimeout(timer.value)
})
const customStyle = computed<StyleValue>(()=>{
    const result:StyleValue = {}
    result.pointerEvents = props.mask ? 'auto' : 'none'
    return result
})
onUnmounted(()=>{
    clearTimeout(timer.value)
})
</script>

<style scoped lang="scss">
.toast-box{
    position: fixed;
    left: 0;
    top: 0;
    z-index: 1000001 !important;
    width: 100vw;
    height: 100vh;
    .content{
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background-color: rgba(0, 0, 0, 0.5);
        max-width: 80vw;
        max-height: 80vh;
        border-radius: 8rpx;
        padding: 20rpx;
        word-break: break-all;
        color: #fff;
        font-size: 28rpx;
    }
}
</style>