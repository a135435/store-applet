import {computed, ref} from 'vue'
import type {imUserDTODate, pageDTODate} from "@/pages/Message/hooks/type";
import {storeToRefs} from "pinia";
import {userInfoStore} from "@/stores/modules/user";
import {pageConversation} from "@/services/api/message";
import {LastContentTypeEnum} from "@/enum/userTypeEnum";
// 消息列表
const messageList = ref<pageDTODate[]>([] as pageDTODate[])
// 用户签名
const imUserSig = ref<string>("")
const MessageLoading = ref<boolean>(false)
// 消息列表分页
const messagePageVO = {
    current:1,
    size:20,
    total:1
}
// 当天时间
const now = new Date();
// IM用户信息
const imUserDTO = ref<imUserDTODate>(<imUserDTODate>{
    id: "",
    createTime: "",
    updateTime: "",
    imUserId: "",
    userId: "",
    userType: 0,
    onlineStatus: 'PushOnline',
    platforms: "",
    isInConversation: 0,
    conversationBeginTime: "",
    conversationEndTime: "",
    registrationState: 1,
    registrationTime: "",
})
const title_list = ["主任医师" ,"副主任医师" ,"主治医师" ,"住院医师" ,"医士"]
const { info,token } = storeToRefs(userInfoStore())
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
                imUserSig.value = res.imUserSig
                imUserDTO.value = res.imUserDTO
                messagePageVO.current = Number(res.pageDTO.current)
                messagePageVO.size = Number(res.pageDTO.size)
                messagePageVO.total = Number(res.pageDTO.total)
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
        imUserDTO,
        messagePageVO,
        MessageLoading,
        getMessageList,
        handleLoad,
        DisplayMessage,
        Message_time,
        imUserSig,
        title_list
    }
}