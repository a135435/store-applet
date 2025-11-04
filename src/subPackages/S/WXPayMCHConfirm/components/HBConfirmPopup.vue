<template>
    <van-popup 
        :show="props.show"
        round
        :close-on-click-overlay="false"
        :style="{ 
            padding: '160px' ,
            overflow: 'visible',
            background: 'transparent'
        }"
        custom-style="background: transparent !important;"
    >
        <view class="HBConfirmPopupWrapper">
           <view class="icon-wrapper">
                <image :src="AnswerCorrectIconSrc" mode="aspectFit"></image>
            </view>
             <view class="normal-notice-wrapper">
                <text class="normal-title">{{ props.title || '恭喜您答题正确' }}</text>
                <text class="normal-content">{{ props.content }}</text>
                <view class="btn-wrapper">
                    <slot></slot>
                </view>
                <view v-if='props.isCanClose' class="close-btn">
                    <image :src="CloseIconSrc" @click="closePopup" mode="aspectFit"></image>
                </view>
            </view>
        </view>
    </van-popup>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import AnswerCorrectIconSrc from "@/static/images/popup/correct.png"
// import CorrectBgSrc from "@/assets/image/popup/correctBg.png"

import CloseIconSrc from "@/subPackages/S/assets/image/popup/closeBtn.png"

type JPopupNoticeProps = {
    show: boolean,
    isCanClose:boolean,
    title:string,
    content:string,
    subContent:string,
    timestamp?:number
}

const props = withDefaults(
    defineProps<JPopupNoticeProps>(),
    {
        show: false,
        isCanClose:false,
        title:'',
        content:'',
        subContent:'',
    }
)

const emits = defineEmits<{
    (e:'update:show',value:boolean):void
}>()




const iconSrc = computed(()=>{
   return ''
})

const isNoramlNoticeMode = computed(()=>{
    return true
})

function closePopup(){
    emits('update:show',false)
}

</script>
<style scoped lang="less">
.HBConfirmPopupWrapper{
    width: 80vw;
    height:60vh;
    background: transparent !important;
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    box-sizing: border-box;
    padding-top: 50px;
    .icon-wrapper{
        width: 200px;
        height: 200px;
        text-align: center;
        position: absolute;
        top: -36px;
        left: 50%;
        transform: translateX(-50%);
        image{
            width: 100%;
            height: 100%;
        }
    }
    .normal-notice-wrapper{
        width: 100%;   
        height: 300px; 
        text-align: center;
        display: flex;
        flex-direction: column;
        border-radius: 14px;
        padding: 90px 24px 24px 24px;
        box-sizing: border-box;
        background: url(../../../../assets/image/popup/correctBg.png);
        background-size: 100% 100%;
        .normal-title{
            color: #333333;
            font-size: 22px;
            font-weight: 600;
            line-height: 24px;
            margin-bottom: 18px;
        }
        .normal-content{
            color: #999999;
            font-size: 16px;
            line-height: 22px;
            white-space: pre-wrap;
            word-break: break-all;
            margin-bottom: 20px;
        }
        .btn-wrapper{
            width: 100%;
            margin-top: auto;
            margin-bottom: 10px;
        }
    }
    .close-btn{
        width: 40px;
        height: 40px;
        position: absolute;
        bottom: 40px;
        left: 50%;
        transform: translateX(-50%);
        image{
            width:100%;
            height:100%;
        }
    }
}
</style>
