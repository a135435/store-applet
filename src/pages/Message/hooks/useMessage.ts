import {computed, ref} from 'vue'
import type {imUserDTODate, pageDTODate} from "@/pages/Message/hooks/type";
import {storeToRefs} from "pinia";
import {userInfoStore} from "@/stores/modules/user";
import {pageConversation} from "@/services/api/message";
import {LastContentTypeEnum} from "@/enum/userTypeEnum";
import {useChat} from "@/hooks/useChat";
const { imChatInstance, chatInit} = useChat()
import { IMLiveEventEnum } from "@/enum/IM"
import {getPresStatus} from "@/services/api/inquiry";
import {InquiryStatusEnum} from "@/enum/inquiryEnum";
// 消息列表
const messageList = ref<pageDTODate[]>([] as pageDTODate[])
const MessageLoading = ref<boolean>(false)
// 消息列表分页
const messagePageVO = {
    current:1,
    size:20,
    total:1
}
function formatTimeToCommentDisplay(_inputTime) {
    const date = new Date(_inputTime * 1000);
    // 获取日期的各个部分
    const year = date.getFullYear();
    const month = date.getMonth() + 1; // 月份从 0 开始，所以需要加 1
    const day = date.getDate();
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const seconds = date.getSeconds();

    const formattedDate = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
    const formattedTime = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    return `${formattedDate} ${formattedTime}`
}
// 当天时间
const now = new Date();
const title_list = ["主任医师" ,"副主任医师" ,"主治医师" ,"住院医师" ,"医士"]
const { info,token } = storeToRefs(userInfoStore())
const watchImChatInstanceInit = ref<boolean>(false)
const watchImChatInstance = () => {
    if (!watchImChatInstanceInit.value){
        imChatInstance.value.on(IMLiveEventEnum.CONVERSATION_LIST_UPDATED, (event)=>{
            console.log(event[0])
            let messageData = {
                lastMsgType:event[0].lastMessage.payload.description,
                lastContent:JSON.parse(event[0].lastMessage.payload.data).content,
                lastContentTime:formatTimeToCommentDisplay(event[0].lastMessage.lastTime),
                contactUserId:event[0].conversationID.slice(3)
            }
            let index = messageList.value.findIndex(e=>e.contactUserId == messageData.contactUserId)
            if (index == -1){
                getPresStatus(messageData.contactUserId).then(async res => {
                    Object.assign(messageData, res)
                    messageList.value.unshift(messageData as pageDTODate)
                    console.log("====================")
                    console.log(messageList.value)
                })
            }else {
                messageList.value[index] = {
                    ...messageList.value[index],
                    ...messageData
                }
                console.log(messageList.value)
            }
        });
        watchImChatInstanceInit.value = true
    }
}
// 消息列表
export default function UserMessage() {
    // 获取消息列表
    const getMessageList = async () => {
        MessageLoading.value = true;
        try {
            let data = {
                userId:info.value.id,
                interviewStatus:null,
                userType:0
            }
            let res = await pageConversation({
                data:data,
                pageVO: messagePageVO,
            })
            if(res){
                const _tempList = messageList.value
                messageList.value = [
                    ..._tempList,...res.pageDTO.records
                ]
                messagePageVO.current = Number(res.pageDTO.current)
                messagePageVO.size = Number(res.pageDTO.size)
                messagePageVO.total = Number(res.pageDTO.total)
                if (res.imUserSig && res.imUserDTO.imUserId){
                    await chatInit(res.imUserDTO.imUserId, res.userSig)
                    watchImChatInstance()
                }
            }
            MessageLoading.value = false;
        } catch (e) {
            await uni.showToast({
                title: `获取失败：${e}`,
                icon: "none",
                mask: true,
            });
        } finally {
            MessageLoading.value = false;
        }
    };
    // 加载下一页消息
    const handleLoad = async () => {
        console.log("=====添加消息=====")
        let currentSize = messagePageVO.current * messagePageVO.size
        let shouldIncrement = currentSize < messagePageVO.total;
        if(shouldIncrement){
            messagePageVO.current++
            await getMessageList()
        }
    }
    // 更新消息列表
    function updateMessage(item:pageDTODate) {
        messageList.value.unshift(item)
        SortMessage()
    }
    // 消息列表排序
    function SortMessage() {
        messageList.value.sort((a, b) => {
            const dateA = new Date(a.lastContentTime.replaceAll('-', '/')).getTime();
            const dateB = new Date(b.lastContentTime.replaceAll('-', '/')).getTime();
            return dateB - dateA; // 升序排序
        });
    }
    // 消息列表展示
    const DisplayMessage = computed(() => {
        let current = ''
        return(val:{type:string,value:string})=>{
            switch (val.type) {
                case LastContentTypeEnum.TEXT:
                    current = val.value
                    break
                case LastContentTypeEnum.IMG:
                    current = '[图片]'
                    break
                case LastContentTypeEnum.INTERROGATION_CARD:
                    current = '[问诊卡]'
                    break
                case LastContentTypeEnum.FORMULARY_CARD:
                    current = '[处方笺]'
                    break
                case LastContentTypeEnum.SYS:
                    current = `[系统]${val.value}`
                    break
            }
            console.log(current)
            return current;
        }
    })
    // 消息时间展示
    const Message_time = computed(() => {
        return(val:string)=>{
            return formatDate(val);
        }
    })
    function formatDate(dateString:string) {
        const date = new Date(dateString.replaceAll('-', '/'));
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const yesterday = new Date(today);
        yesterday.setDate(today.getDate() - 1);
        const diffTime = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays === 0) {
            // 当天时间展示时和分
            return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        } else if (diffDays === 1) {
            // 昨天时间展示“昨天”标识
            return '昨天';
        } else {
            // 昨天以前展示年月日
            return date.toLocaleDateString('zh-CN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            });
        }
    }
    return {
        messageList,
        messagePageVO,
        MessageLoading,
        getMessageList,
        handleLoad,
        DisplayMessage,
        Message_time,
        title_list,
        watchImChatInstance,
    }
}