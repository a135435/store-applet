<template>
    <view>
        <van-popup 
            :show="props.show"
            round 
            :style="{ 
                padding: '100px 150px' ,
                overflow: 'visible',
            }"
            :class="[
                'bg',
                {'normalBg':isNoramlNoticeMode},
            ]"
            @click-overlay="closePopup"
            teleport="body"
        >
        <view :class="['icon-wrapper',{'normalNotice':isNoramlNoticeMode}]">
            <img :src="iconSrc">
            <p class="normal-title">{{ props.title }}</p>
            <span class="normal-content">{{ props.content}}</span>
        </view>
        <view class="btn-wrapper">
            <slot name="btn"></slot>
        </view>
        <view v-if='props.isCanClose' class="close-btn">
            <img :src="CloseIconSrc" @click="closePopup">
        </view>
        </van-popup>
    </view>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import BlockIconSrc from "@/subPackages/S/assets/image/popup/block.png"
import ConfirmIconSrc from "@/subPackages/S/assets/image/popup/confirm.png"
import NoAuthIconSrc from "@/subPackages/S/assets/image/popup/noAuth.png"
import ExpireIconSrc from "@/subPackages/S/assets/image/popup/expire.png"
import CloseIconSrc from "@/subPackages/S/assets/image/popup/closeBtn.png"
import SuccessIconSrc from "@/subPackages/S/assets/image/popup/success.png"
import {JPopupNoticeTypeEnum} from "./type"
import { useUserStore } from '@/stores/modules/user';
type JPopupNoticeProps = {
    show: boolean,
    type:JPopupNoticeTypeEnum,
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
        type:JPopupNoticeTypeEnum.confirmed,
        isCanClose:true,
        title:'',
        content:'',
        subContent:'',
    }
)

const emits = defineEmits<{
    (e:'update:show',value:boolean):void
}>()

const iconSrc = computed(()=>{
    switch (props.type) {
        case JPopupNoticeTypeEnum.block:
        case JPopupNoticeTypeEnum.rejected:
        case JPopupNoticeTypeEnum.groupMgrDeleted:
            return BlockIconSrc
        case JPopupNoticeTypeEnum.confirmed:
            return SuccessIconSrc
        case JPopupNoticeTypeEnum.confirming:
            return ConfirmIconSrc
        case JPopupNoticeTypeEnum.noAuth:
        case JPopupNoticeTypeEnum.notMember:
        case JPopupNoticeTypeEnum.courseNotStreaming:
        case JPopupNoticeTypeEnum.notConfirm:
            return NoAuthIconSrc
        case JPopupNoticeTypeEnum.expired:
            return ExpireIconSrc
        default:
            return ''
    }
})

const isNoramlNoticeMode = computed(()=>{
    if(props.type === JPopupNoticeTypeEnum.answerSuccess || props.type === JPopupNoticeTypeEnum.answerError || props.type === JPopupNoticeTypeEnum.alreadyGetHBToday){
        return false
    }
    else return true
})

function closePopup(){
    emits('update:show',false)
}

</script>
<style scoped lang="less">
@import "@/styles/defaultVar.less";
     :deep(.bg){
        background-size: 100% 100%;
    }
    :deep(.normalBg){
        background-image: url("@/subPackages/S/assets/image/popup/normalBg.png") !important;
    }
    :deep(.answerSuccessBg){
        background-image: url("@/subPackages/S/assets/image/popup/answerCorrectBg.png") !important;
    }
    :deep(.hbAlreadyGetBg){
        background-image: url("@/subPackages/S/assets/image/popup/hbAlreadyGetBg.png") !important;
    }
    :deep(.answerErrorBg){
        background-image: url("@/subPackages/S/assets/image/popup/answerErrorBg.png") !important;
    }
    :deep(.icon-wrapper){
        position: absolute;
        left: 0;
        top:0;
        width: 100%;
        box-sizing: border-box;
        padding: 16px;
        height:100%;
        &.normalNotice{
            top: -60px;
            left: 50%;
            height:calc(100% + 60px);
            transform: translateX(-50%);  
            text-align: center;
            img{
                width: 150px;
            }
        }
        .normal-title{
            color: #FF4D00;
            font-size: 22px;
            font-weight: 600;
            line-height: 20px;
            margin-bottom: 12px;
        }
        .normal-content{
            color:#666666;
            font-size: 16px;
            line-height: 24px;
        }
        .userinfo{
            color:#666;
            font-size: 14px;
            font-weight: 400;
            margin-bottom: 5px;
            line-height: 18px;
        }
        .answer-title{
            margin: 10px 0px 15px;
            font-size: 26px;
            font-weight: 600;
            &.success{
                color:#003887;
            }
            &.error{
                color:#FF4747;
            }
        }
        .answer-content{
            color:#666666;
            margin-bottom: 10px;
            font-size: 17px;
            &.success{
                color:#1677FF
            }
        }
      
    }
    :deep(.close-btn){
        width: 40px;
        height: 40px;
        position: absolute;
        bottom: -60px;
        left: 50%;
        transform: translateX(-50%);
        img{
            width:100%;
            height:100%;
        }
    }
    :deep(.btn-wrapper){
        position: absolute;
        width: 100%;
        bottom: 16px;
        left: 0;
        padding: 0px 16px;
        box-sizing: border-box;
    }
</style>
