<template>
    <view class="navigation" :style="customStyle">
        <view class="nav">
            <view class="left" :style="{paddingLeft:rectInfo.mLSize+'px'}" >
                <view v-if="showLeft" @click="arrowLeftHander
                " >
                    <slot name="left" v-if="useLeft" ></slot>
                    <view v-else >
                        <van-icon name="arrow-left" size="40rpx" custom-style="color: #000000"/>
                    </view>
                </view>
            </view>
            <view class="center">
                <slot name="center"></slot>
            </view>
            <view class="right"></view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted, computed } from 'vue'
import { useRectInfo } from "@/hooks"
const { rectInfo } = useRectInfo();
const props = withDefaults(defineProps<{
    navBackgroundColor?: string;     // 背景色
    useLeft?:boolean;                // 是否使用左侧插槽 默认不适用
    showLeft?:boolean;               // 是否显示左侧区域（包括插槽） 默认显示
}>(), {
    navBackgroundColor: "#FFFFFF",
    useLeft:false,
    showLeft:true
})

const emits = defineEmits<{
    (e: "arrowLeftHander"): void;
}>()

const arrowLeftHander = ()=>{
    emits('arrowLeftHander')
}

const customStyle = computed(() => {
    const { mBSize, rectbtnHeight, mTSize } = rectInfo.value
    return {
        height: `${mBSize + rectbtnHeight + mTSize}px`,
        paddingTop: `${mTSize}px`,
        background:props.navBackgroundColor
    }
})

// interf

// const props = 

</script>
<style scoped lang="scss">
.navigation {
    box-sizing: border-box;
    text-align: center;
    position: fixed;
    top: 0rpx;
    left: 0rpx;
    z-index: 99;
    width: 100%;
    transition: background 0.5s ease-in-out;
    background-color: #FFF9D9;
    background-size:100% auto !important;
    background-repeat:no-repeat !important;
    .nav {
        font-size: 30rpx;
        height: 100%;
        display: flex;
        justify-content: space-between;
        align-items: center;

        .left{
            width: 100rpx;
            text-align: left;
            box-sizing: border-box
        }

        .right {
            width: 100rpx;
        }
    }
}
</style>