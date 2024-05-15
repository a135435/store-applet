<template>
    <view class="mask" :style="customStyle">
        <template v-if="isUseTypeMask">
            <view class="pres-mask" v-if="type==='pres'">
                <view>处方药</view>
                <view>请在药师指导</view>
                <view>下使用</view>
            </view>
            <view class="stock-mask" v-if="type==='stock'">
                无库存
            </view>
            <view class="normal-mask" v-if="type==='stockPlain'">
                无库存
            </view>
            <view class="normal-mask" v-if="type==='shelves'">
                已下架
            </view>
        </template>
        <slot v-else></slot>
    </view>
</template>

<script setup lang="ts">
import { computed } from "vue";
type MaskType = 'stock'|'pres'|'shelves'|'stockPlain'
const props = withDefaults(defineProps<{ isFixed: boolean,isUseTypeMask:boolean,type:MaskType }>(), {
    isFixed: true,
    isUseTypeMask:false,
    type:null,
})
const customStyle = computed(() => {
    let styles = {};
    if(props.isFixed){
        styles = {
            position:'absolute',
            left:0,
            top:0,
            zIndex:1
        }
    }
  return styles
})
</script>

<style scoped lang="scss">
.mask {
    border-radius: 20rpx;
    width: 100%;
    height: 100%;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: rgba(0, 0, 0, .4);
    font-size: 22rpx;
    .pres-mask{
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        view{
            text-align: center;
        }
    }
    .stock-mask{
        background-color: #FF6864;
        border-radius: 50%;
        color: #fff;
        padding: 35rpx 20rpx;
    }
    .normal-mask{

    }
}
</style>