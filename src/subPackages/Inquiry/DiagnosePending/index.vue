<template>
    <van-loading v-if="isLoading" type="spinner" color="#1989fa" style="position: absolute;top:50%;left: 50%;transform: translate(-50%,-50%);"/>
    <view v-else >
        <InquiryCountDown :time="receiveDeadlineTime" :status="InquiryStatusEnum.WAITING" @end="getDeadline" />
        <view class="inquiry-dialogue-content">
            <MessageContainer v-for="(item, index) in waitMessageList" :message="item" :key="item.ID" :lastMessageTime="0" />
        </view>
    </view>

</template>
<script setup lang="ts">
import { ref } from "vue";
import InquiryCountDown from "@/subPackages/Inquiry/components/inquiryCountDown.vue";
import MessageContainer from "@/subPackages/Inquiry/components/messageContainer.vue";
import TimeStamp from "@/subPackages/Inquiry/components/timeStamp.vue";
import { messageFlowEnum } from "@/enum/inquiryEnum";
import { onLoad, onHide , onUnload } from "@dcloudio/uni-app";
import { useChat } from "@/hooks/useChat";
const { chatInit, chatConversationDTO, getLoginUserID,getOnlineMessage } = useChat()
import { getPresCardInfo, getPresStatus } from "@/services/api/inquiry";
import { CustomMessageTypeEnum, SYSMessageTypeEnum } from "@/enum/IM";
import { RouteName } from "@/routes/enums/routeNameEnum"
import { navigateTo, redirectTo, navigateBack, reLaunch } from "@/routes/utils/navigateUtils"
import { InquiryStatusEnum } from "@/enum/inquiryEnum";
import dayjs from "dayjs";
import useLogin from "@/hooks/useLogin"
const { login } = useLogin()
/** 接诊结束时间 */
const receiveDeadlineTime = ref<string>('');
/** 医生id */
const doctorId = ref<string>("");
/** 问诊单id */
const inquiryId = ref<string>("");
/** 是否是模板消息进入 */
const isTemplate = ref<number>(0);
onLoad((options) => {
    console.log(options,'options');
    doctorId.value = options.doctorId;
    inquiryId.value = options.inquiryId;
    isTemplate.value = options.isTemplate;
    if (options.isTemplate == 1) {
        login().then(() => {
            getPresCardInfoFn();
        })
    }else{
        getPresCardInfoFn();
    }
});

const getDeadline = () => {
    console.log('待接诊计时结束');
    if (isTemplate.value == 1) return;
    redirectTo({
        url: RouteName.MedicalConsultationFormDetail,
        props:{
            id:doctorId.value,
        }
    })
}

/** 问诊卡数据 */
const waitMessageList = ref([{
    ID: "cardId",
    payload:{
        data:{},
        description:CustomMessageTypeEnum.PRES_CARD,
    },
    customFlow: messageFlowEnum.out,
    time: 0
},{
    ID: "systemId",
    payload:{
        data:JSON.stringify({
            "content": "",
            "type": SYSMessageTypeEnum.PRESCRIPTION_WAITING
        }),
        description:CustomMessageTypeEnum.SYS,
    },
    customFlow: messageFlowEnum.system
}])

const isLoading = ref<boolean>(false)
/** 获取问诊卡信息 */
const getPresCardInfoFn = async () => {
    isLoading.value = true;
    getPresCardInfo(inquiryId.value).then(res => {
        receiveDeadlineTime.value = res.receiveDeadlineTime;
        waitMessageList.value[0].payload.data = JSON.stringify(res);
        waitMessageList.value[0].time = dayjs(res.createTime).unix();
        if(res.consultationStatus == InquiryStatusEnum.WAITING){
            getPresStatusFn();
        }
    }).catch(err => {
        uni.showToast({
            title: `获取问诊信息失败：${err}`,
            icon: 'none'
        })
        setTimeout(async () => {
            try {
                await navigateBack()
            } catch (error) {
                reLaunch({
                    url: RouteName.Home,
                })
            }
        }, 1000);
    }).finally(() => {
        isLoading.value = false;
    })
}


/** 轮询问诊状态 */
const getPresStatusFn = async () => {
    
    getPresStatus(doctorId.value).then(res => {
        if(res.consultationStatus === InquiryStatusEnum.WAITING){
            throw new Error('未接诊')
        }
        if(res.consultationStatus === InquiryStatusEnum.CONSULTING){
            Object.assign(chatConversationDTO.value,res)
            chatInitFn(res.imUserId,res.imUserSig)
        }
        
    }).catch(err => {
        console.log(err,'err');
        
        setTimeout(() => {
            getPresStatusFn()
        }, 3000);
    }).finally(() => {
        
    })
}


const chatInitFn = async (imUserId:string,userSig?:string) => {
    await chatInit(imUserId,userSig)
    getOnlineMessage().then(() => {
        redirectTo({
            url: RouteName.InquiryChat,
            props:{
                doctorId:doctorId.value,
            }
        })
    }).catch(err => {
        uni.showToast({
            title: `IM登录失败：${err}`,
            icon: 'none'
        })
    })
}

/** 退出页面取消轮询 */
onUnload(() => {
})

onLoad(() => {
    console.log("onLoad1");
})

onUnload(() => {
    /* 此处告诉后端最后一条消息id */
    console.log("onHidepending1");
})

</script>

<style lang="scss" scoped>
@import "../css/dialogueStyle.scss";


</style>
<style>
page{
    background-color: #F8F8F8;
}
</style>