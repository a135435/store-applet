
import { ref } from "vue"
import { IMChat , type IMChatConfig } from "@/subPackages/Inquiry/utils/imSdkUtils/sdkUtils"
// import { RouteName } from "@/routes/enums/routeNameEnum"
// import { navigateTo, redirectTo } from "@/routes/utils/navigateUtils";

const inquiryDoctorInfo = ref<any>({})

let imChatInstance:IMChat

const messageList = ref<any[]>([])

export const useChat = () => {

    /**
     * 初始化IM
     * @param userId 用户id
     * @param userSig 用户签名（可选）
     */
    const chatInit = async (userId:string,userSig?:string) => {
        const params:IMChatConfig = {
            getIMComment:(res: any) => {
                console.log(res,'接收到消息在这里拼接');
                messageList.value.push(...res)
            },
            userId,
            userSig
        }
        
        // if(!imChatInstance){
            imChatInstance = new IMChat(params)
            await imChatInstance.createIMInstance()
            imLogin()
        // }else{
        //     imLogin()
        // }
    }

    const getLoginUserID = ():String => {
        return imChatInstance.getLoginUserID()
    }

    /** 登录 */
    const imLogin = () => {
        imChatInstance.login().then(async()=>{
            console.log('登录成功');
            console.log(getLoginUserID(),'用户ID');
            imChatInstance.getHistoryMessage("C2Cadmin")
            const { RouteName } = await import("@/routes/enums/routeNameEnum")  
            const {  redirectTo } = await import("@/routes/utils/navigateUtils") ;
            redirectTo({
                url: RouteName.InquiryChat,
            })
            
        }).catch((err:any)=>{
            console.log(err,'登录失败');
        })
    }

    /** 跳转会话页 */
    const toChatPage = () => {

    }
 
    return {
        chatInit,
        messageList,
        toChatPage,
        inquiryDoctorInfo,
        getLoginUserID
    }
}
