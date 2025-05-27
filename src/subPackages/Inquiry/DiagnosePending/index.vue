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
import { messageFlowEnum } from "@/enum/inquiryEnum";
import { onLoad, onHide , onUnload } from "@dcloudio/uni-app";
import { useChat } from "@/hooks/useChat";
const { chatInit, chatConversationDTO, getLoginUserID,getOnlineMessage, getOfflineMessage } = useChat()
import { getPresCardInfo, getPresStatus } from "@/services/api/inquiry";
import { CustomMessageTypeEnum, SYSMessageTypeEnum } from "@/enum/IM";
import { RouteName } from "@/routes/enums/routeNameEnum"
import { navigateTo, redirectTo, navigateBack, reLaunch } from "@/routes/utils/navigateUtils"
import { InquiryStatusEnum } from "@/enum/inquiryEnum";
import dayjs from "dayjs";
import useLogin from "@/hooks/useLogin"
const { login } = useLogin()

// 定义页面参数类型
interface PageOptions {
    doctorId: string;
    inquiryId: string;
    isTemplate: string;
}

/** 接诊结束时间 */
const receiveDeadlineTime = ref<string>('');
/** 医生id */
const doctorId = ref<string>("");
/** 问诊单id */
const inquiryId = ref<string>("");
/** 是否是模板消息进入 */
const isTemplate = ref<number>(0);
/** 轮询定时器 */
const pollingTimer = ref<number | null>(null);
/** 是否正在轮询 */
const isPolling = ref<boolean>(false);

onLoad((options: PageOptions) => {
    try {
        doctorId.value = options.doctorId;
        inquiryId.value = options.inquiryId;
        isTemplate.value = Number(options.isTemplate) || 0;
        
        if (isTemplate.value === 1) {
            login().then(() => {
                getPresCardInfoFn();
            }).catch(err => {
                uni.showToast({
                    title: `登录失败：${err}`,
                    icon: 'none'
                });
            });
        } else {
            getPresCardInfoFn();
        }
    } catch (error) {
        console.error('页面初始化失败:', error);
        uni.showToast({
            title: '页面初始化失败',
            icon: 'none'
        });
    }
});

const getDeadline = () => {
    if (isTemplate.value === 1) return;
    
    // 停止轮询
    stopPolling();
    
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
        data:{
        },
        description:CustomMessageTypeEnum.PRES_CARD,
    },
    customFlow: messageFlowEnum.out,
    time: 0
},{
    ID: "systemId",
    payload:{
        data:JSON.stringify({
            "content": "",
            "contentType": SYSMessageTypeEnum.PRESCRIPTION_WAITING
        }),
        description:CustomMessageTypeEnum.SYS,
    },
    customFlow: messageFlowEnum.system
}])

const isLoading = ref<boolean>(false)

/** 获取问诊卡信息 */
const getPresCardInfoFn = async () => {
    isLoading.value = true;
    
    try {
        const res = await getPresCardInfo(inquiryId.value);
        receiveDeadlineTime.value = res.receiveDeadlineTime;
        waitMessageList.value[0].payload.data = JSON.stringify({content:JSON.stringify(res)});
        waitMessageList.value[0].time = dayjs(res.createTime).unix();
        
        startPolling();
        
        console.log(waitMessageList.value,'问诊卡数据');
        
    } catch (err) {
        console.error('获取问诊信息失败:', err);
        uni.showToast({
            title: `获取问诊信息失败：${err}`,
            icon: 'none'
        });
        
        setTimeout(async () => {
            try {
                await navigateBack();
            } catch (error) {
                reLaunch({
                    url: RouteName.Inquiry,
                });
            }
        }, 1000);
    } finally {
        isLoading.value = false;
    }
}

/** 已完成问诊单处理 */
const handleCompleted = (res:any) => {
    stopPolling();
    chatConversationDTO.value.doctorId = doctorId.value
    Object.assign(chatConversationDTO.value, res);
    getOfflineMessage().then((res) => {
        redirectTo({
            url: RouteName.InquiryChat,
            props:{
                doctorId: doctorId.value,
            }
        });
    })
}

/** 开始轮询 */
const startPolling = () => {
    if (isPolling.value) return;
    isPolling.value = true;
    getPresStatusFn();
}

/** 停止轮询 */
const stopPolling = () => {
    if (pollingTimer.value) {
        clearTimeout(pollingTimer.value);
        pollingTimer.value = null;
    }
    isPolling.value = false;
}

/** 轮询问诊状态 */
const getPresStatusFn = async () => {
    if (!isPolling.value) return;
    
    try {
        const res = await getPresStatus(doctorId.value);
        
        if(res.consultationStatus === InquiryStatusEnum.WAITING){
            throw new Error('未接诊');
        }
        
        if(res.consultationStatus === InquiryStatusEnum.CONSULTING){
            stopPolling();
            chatConversationDTO.value.doctorId = doctorId.value
            Object.assign(chatConversationDTO.value, res);
            await chatInitFn(res.imUserId, res.imUserSig);
        }

        if (res.consultationStatus === InquiryStatusEnum.COMPLETED) {
            handleCompleted(res);
        }
    } catch (err) {
        // 如果仍在轮询状态，继续下一次轮询
        if (isPolling.value) {
            pollingTimer.value = setTimeout(() => {
                getPresStatusFn();
            }, 3000);
        }
    }
}

const chatInitFn = async (imUserId: string, userSig?: string) => {
    try {
        await chatInit(imUserId, userSig);
        await getOnlineMessage();
        
        redirectTo({
            url: RouteName.InquiryChat,
            props:{
                doctorId: doctorId.value,
            }
        });
    } catch (err) {
        console.error('IM初始化失败:', err);
        uni.showToast({
            title: `IM登录失败：${err}`,
            icon: 'none'
        });
    }
}

/** 页面卸载时清理资源 */
onUnload(() => {
    console.log("页面卸载，清理轮询定时器");
    stopPolling();
});

</script>

<style lang="scss" scoped>
@import "../css/dialogueStyle.scss";


</style>
<style>
page{
    background-color: #F8F8F8;
}
</style>