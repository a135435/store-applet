<template>
    <div class="j-loading-wrapper">
        <van-config-provider :theme-vars="themeVars">
            <van-overlay :show="props.show">
                <div class="loading-wrapper">
                    <van-loading color="#1677FF" :size="45"/>
                </div>
            </van-overlay>
        </van-config-provider>
        <div :class="[{'content-opacity':props.show},'j-loading-wrapper-content']" :id="props.contentId">
            <slot></slot>
        </div> 
    </div>
</template>
<script setup lang="ts">
import { reactive } from 'vue';


type JLoadingWrapperProps = {
    show: boolean;
    contentId?:string
};

const props = withDefaults(
    defineProps<JLoadingWrapperProps>(),
    {
        show: false
    }
);
const themeVars = reactive({
    overlayBackground:"rgba(0, 0, 0, 0.1)"
});
</script>
<style lang="less" scoped>
    .j-loading-wrapper{
        height:100%;
        width:100%;
    }
    .loading-wrapper{
        height:100%;
        width:100%;
        display: flex;
        justify-content: center;
        align-items: center;
    }
   
    .j-loading-wrapper-content{
        position: relative;
        height:100%;
        width:100%;
        opacity:1;
        transition:opacity 0.3s linear;
        overflow: auto;
        &.content-opacity{
            opacity: 0.3;
        }
    }

</style>