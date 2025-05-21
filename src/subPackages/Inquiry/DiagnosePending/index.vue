<template>
    <van-loading v-if="isLoading" type="spinner" color="#1989fa" style="position: absolute;top:50%;left: 50%;transform: translate(-50%,-50%);"/>
    <view v-else >
        <InquiryCountDown :time="receiveDeadlineTime" :status="InquiryStatusEnum.WAITING" />
        <view class="inquiry-dialogue-content">
            <TimeStamp :time="createTime" />
            <MessageContainer v-for="(item, index) in waitMessageList" :message="item" :key="item.ID" :doctorInfo="inquiryDoctorInfo" />
            <!-- {{ messageList }} -->
            <!-- <button @click="chatInitFn">初始化2</button> -->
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
import { useChat } from "@/subPackages/Inquiry/hooks/useChat";
const { chatInit, inquiryDoctorInfo, getLoginUserID,imLogin } = useChat()
import { getPresCardInfo, getPresStatus } from "@/services/api/inquiry";
import { CustomMessageTypeEnum, SYSMessageTypeEnum } from "@/subPackages/Inquiry/types/IM";
import { RouteName } from "@/routes/enums/routeNameEnum"
import { navigateTo, redirectTo, navigateBack, reLaunch } from "@/routes/utils/navigateUtils"
import { InquiryStatusEnum } from "@/enum/inquiryEnum";
import { CustomMessage } from "@/subPackages/Inquiry/utils/imSdkUtils/sdkUtils";
/** 创建时间 */
const createTime = ref<string>('');
/** 接诊结束时间 */
const receiveDeadlineTime = ref<string>('');
const inquiryId = ref<string>("")
onLoad((options) => {
    console.log(options,'options');
    inquiryId.value = options.inquiryId;
    getPresCardInfoFn();

    // chatInitFn()
})

/** 问诊卡数据 */
const waitMessageList = ref([{
    ID: "cardId",
    payload:{
        data:{},
        description:CustomMessageTypeEnum.PRES_CARD,
    },
    customFlow: messageFlowEnum.out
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
        createTime.value = res.createTime;
        receiveDeadlineTime.value = res.receiveDeadlineTime;
        waitMessageList.value[0].payload.data = JSON.stringify(res);
        getPresStatusFn();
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
    getPresStatus(inquiryId.value).then(res => {
        if(res.consultationStatus === InquiryStatusEnum.WAITING){
            throw new Error('未接诊')
        }
        // TODO
        if(res.consultationStatus === InquiryStatusEnum.CONSULTING){
            Object.assign(inquiryDoctorInfo.value,res)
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


const chatInitFn = async (imUserId:string,userSig:string) => {
    await chatInit(imUserId,userSig)
    imLogin()
}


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