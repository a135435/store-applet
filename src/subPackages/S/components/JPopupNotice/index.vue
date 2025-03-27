<template>
    <view>
        <van-popup 
            :show="props.show"
            round 
            :close-on-click-overlay="false"
            :root-portal="true"
            style="overflow: visible;"
            custom-style="overflow: visible;"
        >
        <view 
        :style="{ 
                padding: '160px' ,
                overflow: 'visible',
            }"
            :class="[
                'bg',
                {'normalBg':isNoramlNoticeMode},
                {'answerSuccessBg':props.type === JPopupNoticeTypeEnum.answerSuccess},
                {'answerErrorBg':props.type === JPopupNoticeTypeEnum.answerError},
                {'hbAlreadyGetBg':props.type === JPopupNoticeTypeEnum.alreadyGetHBToday || props.type === JPopupNoticeTypeEnum.answerSuccessNoHB},
            ]"
        >
        <view :class="['icon-wrapper',{'normalNotice':isNoramlNoticeMode}]"  >
            <image class="img" v-if='isNoramlNoticeMode' :src="iconSrc"></image>    
            <view v-if="isNoramlNoticeMode" class='normal-notice-wrapper'>
                <p class="normal-title">{{ props.title || Notice_Map[props.type].title }}</p>
                <text class="normal-content">{{ props.content || Notice_Map[props.type].content }}</text>
                <slot></slot>
                <view class="userinfo-card">
                    <image class="userinfoAvatar" :src="userStore.userInfo.avatarImg" alt=""></image>
                    <view class="content-wrapper">
                        <van-text-ellipsis class="user-name" :content="userStore.userInfo.name"></van-text-ellipsis>
                        <p class="user-desc">
                            <p>ID:{{ userStore.userInfo.number || userStore.userInfo.id }}</p>
                            <text>{{ dayjs().format('YYYY-MM-DD HH:mm') }}</text>
                        </p>
                    </view>
                </view>
            </view>
            <template v-else>
                <p 
                    :class="[
                        'answer-title',
                        {'success':props.type === JPopupNoticeTypeEnum.answerSuccess || props.type === JPopupNoticeTypeEnum.alreadyGetHBToday || props.type === JPopupNoticeTypeEnum.answerSuccessNoHB},
                        {'error':props.type === JPopupNoticeTypeEnum.answerError}
                    ]"
                >
                    <view class="userinfo" v-if="props.type === JPopupNoticeTypeEnum.answerSuccess || props.type === JPopupNoticeTypeEnum.alreadyGetHBToday || props.type === JPopupNoticeTypeEnum.answerSuccessNoHB">
                        <text>{{dayjs(props.timestamp?props.timestamp:undefined).format('YYYY-MM-DD HH:mm')}} {{userStore.userInfo.name}}</text>
                        <p>{{ userStore.userInfo.id }}</p>
                    </view>
                    <text>{{ Notice_Map[props.type].title }}</text>
                </p>
                <p :class="['answer-content',{'success':props.type === JPopupNoticeTypeEnum.answerSuccess || props.type === JPopupNoticeTypeEnum.alreadyGetHBToday || props.type === JPopupNoticeTypeEnum.answerSuccessNoHB }]">{{ props.content || Notice_Map[props.type].content }}</p>
                <p class="answer-content">{{ props.subContent || Notice_Map[props.type].subContent }}</p>
                <slot name="extra-content"></slot>
            </template>
        </view>
        <view class="btn-wrapper">
            <slot name="btn"></slot>
        </view>
        <view v-if='props.isCanClose' :class="['close-btn',{'normal-close-btn':isNoramlNoticeMode}]">
            <image :src="CloseIconSrc" class="close-btn-img" @click="closePopup"></image>
        </view>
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
import LaughIconSrc from '@/subPackages/S/assets/image/popup/laugh.png'
import {JPopupNoticeTypeEnum} from "./type"
import dayjs from 'dayjs';
import { useUserStore } from '@/stores/S/user';
const userStore= useUserStore()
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
        type:JPopupNoticeTypeEnum.block,
        isCanClose:false,
        title:'',
        content:'',
        subContent:'',
    }
)

const emits = defineEmits<{
    (e:'update:show',value:boolean):void
}>()


const Notice_Map:Record<JPopupNoticeTypeEnum,{
    title:string,
    content:string,
    subContent:string,
}> = {
    [JPopupNoticeTypeEnum.rejected]:{
        title:'您的申请被拒绝了',
        content:`请您联系管理员询问拒绝理由`,
        subContent:''
    },
    [JPopupNoticeTypeEnum.confirming]:{
        title:'正在查看用户授权信息',
        content:`请您耐心等待`,
        subContent:''
    },
    [JPopupNoticeTypeEnum.confirmed]:{
        title:`您的申请已通过`,
        content:'',
        subContent:''
    },
    [JPopupNoticeTypeEnum.block]:{
        title:'您已被关进小黑屋',
        content:`请联系后台解除限制!`,
        subContent:''
    },
    [JPopupNoticeTypeEnum.noAuth]:{
        title:'您当前无权访问此页面哦',
        content:`请您联系客服解除限制!`,
        subContent:''
    },
    [JPopupNoticeTypeEnum.notConfirm]:{
        title:'您当前无权访问此页面哦',
        content:``,
        subContent:''
    },
    [JPopupNoticeTypeEnum.notMember]:{
        title:'您当前无权访问此页面哦',
        content:`请您联系客服申请!`,
        subContent:''
    },
    [JPopupNoticeTypeEnum.expired]:{
        title:'已结束',
        content:'请查看客服最新发布!',
        subContent:''
    },
    [JPopupNoticeTypeEnum.answerSuccess]:{
        title:'恭喜考核正确',
        content:'',
        subContent:''
    },
    [JPopupNoticeTypeEnum.answerSuccessNoHB]:{
        title:'恭喜考核正确',
        content:'感谢观看',
        subContent:''
    },
    [JPopupNoticeTypeEnum.answerError]:{
        title:'差一点就成功了',
        content:'继续加油！',
        subContent:'争取下次成功考核'
    },
    [JPopupNoticeTypeEnum.courseNotStreaming]:{
        title:'当前还没开始哦',
        content:'请联系客服确认!',
        subContent:''
    },
    [JPopupNoticeTypeEnum.groupMgrDeleted]:{
        title:'已下架',
        content:'请联系客服!',
        subContent:''
    },
    [JPopupNoticeTypeEnum.alreadyGetHBToday]:{
        title:'恭喜考核正确',
        content:'感谢观看',
        subContent:''
    },
}

const iconSrc = computed(()=>{
    switch (props.type) {
        case JPopupNoticeTypeEnum.block:
        case JPopupNoticeTypeEnum.rejected:
        case JPopupNoticeTypeEnum.groupMgrDeleted:
            return BlockIconSrc
        case JPopupNoticeTypeEnum.confirmed:
            return SuccessIconSrc
        case JPopupNoticeTypeEnum.laugh:
            return LaughIconSrc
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
    if(props.type === JPopupNoticeTypeEnum.answerSuccessNoHB || props.type === JPopupNoticeTypeEnum.answerSuccess || props.type === JPopupNoticeTypeEnum.answerError || props.type === JPopupNoticeTypeEnum.alreadyGetHBToday){
        return false
    }
    else return true
})

function closePopup(){
    emits('update:show',false)
}

</script>
<style scoped lang="less">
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
            .img{
                width: 300rpx;
                height: 380rpx;
            }
        }
        .normal-title{
            color: #333333;
            font-size: 22px;
            font-weight: 600;
            line-height: 26px;
            margin-bottom: 12px;
        }
        .normal-content{
            color:#666666;
            font-size: 16px;
            line-height: 24px;
            white-space: pre-wrap;
        }
        .sub-normal-content{
            color:#999999;
            font-size: 14px;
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
    .normal-notice-wrapper{
        .userinfo-card{
            position: absolute;
            background-color: #fff;
            border-radius: 40px 40px 40px 40px;
            // height: 45px;
            display: flex;
            align-items: center;
            padding: 12px;
            width: calc(100% - 32px);
            left: 0px;
            bottom: calc(-40px - 24px - 24px);
            &::before{
                content: '';
                position: absolute;
                width: 0;
                height: 0;
                border-left: 15px solid transparent; /* 左边框透明 */
                border-right: 15px solid transparent; /* 右边框透明 */
                border-bottom: 8px solid #fff; /* 下边框黑色，宽度决定三角形的高度 */
                top: -8px;
                left: 50%;
                transform: translateX(-50%);
            }
            .userinfoAvatar{
                border-radius: 50%;
                height: 45px;
                width: 45px;
                margin-right: 8px;
            }
            .content-wrapper{
                text-align: left;
                display: flex;
                flex-wrap: wrap;
                flex-direction: column;
                height: 100%;
                justify-content: space-between;
                .user-name{
                    font-size: 15px;
                    color: #333333;
                    line-height: 20px;
                    width:100%;
                }
                .user-desc{
                    color: #666666;
                    font-size: 12px;
                    line-height: 14px;
                    width:100%;
                }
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
        .close-btn-img{
            width:100%;
            height:100%;
        }
    }
    :deep(.close-btn.normal-close-btn){
        bottom: -140px;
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
