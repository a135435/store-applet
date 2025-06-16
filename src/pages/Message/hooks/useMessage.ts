import {computed, ref} from 'vue'
import type {imUserDTODate, pageDTODate, videoMessage} from "@/pages/Message/hooks/type";
import {storeToRefs} from "pinia";
import {userInfoStore} from "@/stores/modules/user";
import {pageConversation, pageMessage} from "@/services/api/message";
import {LastContentTypeEnum} from "@/enum/userTypeEnum";
import {useChat} from "@/hooks/useChat";
const { imChatInstance, chatInit, IM_static} = useChat()
import {IMLiveEventEnum, SYSMessageTypeEnum} from "@/enum/IM"
import {getContact, getPresStatus} from "@/services/api/inquiry";
import {InquiryStatusEnum} from "@/enum/inquiryEnum";
// 消息列表
const messageList = ref<pageDTODate[]>([] as pageDTODate[])
// 预约问诊消息列表
const videoMessageList = ref<videoMessage[]>([] as videoMessage[])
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
// 消息时间展示
function formatDate(date) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    date = date.replaceAll('-', '/')
    const givenDate = new Date(date)
    if (givenDate >= today && givenDate <= now) {
        // 当天时间，显示时和分
        return givenDate.getHours() + ":" + (givenDate.getMinutes() < 10 ? '0' : '') + givenDate.getMinutes();
    } else if (givenDate >= yesterday && givenDate < today) {
        // 昨天的时间，显示“昨天”
        return "昨天";
    } else {
        // 昨天以前的时间，显示年月日
        return givenDate.getFullYear() + "-" + (givenDate.getMonth() + 1) + "-" + givenDate.getDate();
    }
}
const title_list = ["主任医师" ,"副主任医师" ,"主治医师" ,"住院医师" ,"医士"]
const { info,token } = storeToRefs(userInfoStore())
const watchImChatInstanceInit = ref<boolean>(false)
const triggered = ref<boolean>(false)
const watchImChatInstance = () => {
    if (!watchImChatInstanceInit.value && !IM_static.value){
        console.log('========开启监听========')
        imChatInstance.value.on(IMLiveEventEnum.CONVERSATION_LIST_UPDATED, async (event) => {
            console.log("========event========")
            console.log(event[0])
            if (!IM_static.value){
                IM_static.value = true
                return
            }
            if(!watchImChatInstanceInit.value) {
                watchImChatInstanceInit.value = true
                return
            }
            let data = JSON.parse(event[0].lastMessage.payload.data)
            let messageData = {
                lastMsgType: event[0].lastMessage.payload.description,
                lastContent: data.content,
                lastContentTime: formatTimeToCommentDisplay(event[0].lastMessage.lastTime),
                contactUserId: event[0].conversationID.slice(3),
                // 为true未读
                unreadCount:(data.fromUserType == 1 && event[0].lastMessage.isPeerRead)?'':'1',
            }
            // 过滤药师审方不通过,开出处方的系统消息
            if (data.contentType == SYSMessageTypeEnum.PRESCRIPTION_AUDIT_NOT_PASSED ||
                data.contentType == SYSMessageTypeEnum.PRESCRIPTION_OPEN
            ){
                return
            }
            let index = messageList.value.findIndex(e => e.contactUserId == messageData.contactUserId)
            if (index == -1) {
                // 先插入以防同步触发回调
                messageList.value.unshift(messageData as pageDTODate)
                await getContact({
                    conversationId:data.conversationId,
                    contactUserId:data.fromUserType == 0 ? data.fromUserId : data.toUserId,
                }).then(async res => {
                    res.img = res.doctorImg
                    Object.assign(messageData, res)
                    messageList.value[messageList.value.findIndex(e => e.contactUserId == messageData.contactUserId)] = (messageData as pageDTODate)
                }).catch(e=>{
                    messageList.value.shift()
                })
            } else {
                if (index != 0){
                    let temp = messageList.value[index]
                    messageList.value.slice(index)
                    messageList.value.unshift({
                        ...temp,
                        ...messageData
                    })
                }else {
                    messageList.value[0] = {
                        ...messageList.value[0],
                        ...messageData
                    }
                }

            }
        });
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
            let video_res = await pageMessage({
                pageVO: {
                    current:1,
                    size:20,
                    total:5
                },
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
                    await chatInit(res.imUserDTO.imUserId, res.imUserSig)
                    watchImChatInstance()
                }
            }
            if (video_res){
                const _tempList = videoMessageList.value
                videoMessageList.value = [
                    ..._tempList,...video_res.records
                ]
            }
            console.log(videoMessageList.value)
            MessageLoading.value = false;
        } catch (e) {
            await uni.showToast({
                title: `获取失败：${e}`,
                icon: "none",
                mask: true,
            });
        } finally {
            MessageLoading.value = false;
            triggered.value = false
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
                case LastContentTypeEnum.PRES_CARD:
                    current = '[问诊卡]'
                    break
                case LastContentTypeEnum.FORMULARY_CARD:
                    current = '[处方笺]'
                    break
                case LastContentTypeEnum.SYS:
                    current = `[系统]${val.value}`
                    break
            }
            return current;
        }
    })
    return {
        messageList,
        messagePageVO,
        MessageLoading,
        getMessageList,
        handleLoad,
        DisplayMessage,
        formatDate,
        title_list,
        watchImChatInstance,
        videoMessageList,
        triggered
    }
}