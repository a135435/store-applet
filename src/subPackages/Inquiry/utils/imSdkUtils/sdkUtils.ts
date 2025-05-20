
import { ref } from "vue"
// import TIM, { type ChatSDK, type Message } from '@tencentcloud/chat';
import { CustomMessageTypeEnum } from "@/subPackages/Inquiry/types/IM"
// import { CommentTypeEnum,CommentUserEnum} from "@/services/api/comments"
// import { genUserSign,getHistoryComment,imSendComment,getAppInfo,getBannedMemberList,bindUserId} from "@/services/api/imComments"

// import { queryHistoryMessage,getGenUserSign } from "@/services/api/chat"
import { isEmpty } from "@/subPackages/Inquiry/utils/isUtils"
// import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";

import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
import { IMSDK,type SDKConfigType } from './IMSDK';
import { IMLiveEventEnum, IMNetworkStateEnum } from "@/subPackages/Inquiry/types/IM"
import { messageFlowEnum } from "@/subPackages/Inquiry/types/inquiryEnum";

import TIM, { type ChatSDK, type Message } from '@tencentcloud/chat';

export interface CustomMessage extends Message {
    customFlow: messageFlowEnum
}
// const {useSystemStoreWithoutSetup} = await import("@/stores/modules/system");
const systemStore = useSystemStoreWithoutSetup()

type commentDataType = {
    payloadData:any,
    type:CustomMessageTypeEnum,
    toId:string
}

export interface IMChatConfig{
    getIMComment:(res: any) => void,
    userId:string,
    userSig?:string
}

let loadUserSign = 0
// 防止多次触发
const isBindUserId = ref<boolean>(false)
// 无网络
const isNotNetwork = ref<boolean>(false)
export class IMChat extends IMSDK {
    /** IM用户ID */
    private userId:string
    /** IM用户签名 */
    private userSig:string
    /** imSdkAppId */
    private imSdkAppId:number
    /**数据处理 */
    private getIMComment:(res: any) => void;
    /** 登录状态 */
    private loginStatus:boolean = false;

    private static instance:IMChat
    
    constructor(params:IMChatConfig){
        super();
        // this.initAccount()
        if(IMChat.instance){
            return IMChat.instance
        }
        this.userId = params.userId
        this.userSig = params.userSig
        this.imSdkAppId = systemStore.getImSdkAppId
        this.getIMComment = params.getIMComment
        this.onAddListener()
        IMChat.instance = this
        return this
    }

    /**
     * 创建IM实例，初始化账号
     */
    async createIMInstance(){
        try {
            const params:SDKConfigType = this.sdkConfig
            params.SDK_APP_ID  = await this.getAppIdInfo()
            params.userID = this.userId
            if (isEmpty(params.userSig)) {
                console.log(params.userSig , this.userSig);
                params.userSig = this.userSig ? this.userSig : await this.getGenUserSign()
            }
            this.sdkConfigSet(params)
            this._initIM()
        } catch (error) {
            throw new Error(error);
        }
    }

    onAddListener(){
        this.on(IMLiveEventEnum.MESSAGE_RECEIVED,(event)=>{
            console.log(event,"新的消息触发"); 
            this.messageProcessFn(event)
        })
        this.on(IMLiveEventEnum.KICKED_OUT,()=>{
            console.log("账号被挤登出"); 
            this.anewInit(true)
        })
        // this.on(IMLiveEventEnum.SUCCEED_GROUP,()=>{
        //     console.log("登录成功并加入群聊"); 
        //     this.initImSendComment()
        //     this.getMessageList()
        // })
        this.on(IMLiveEventEnum.NET_STATE_CHANGE,(event)=>{
            // 没有网络
            if(event == IMNetworkStateEnum.NET_STATE_DISCONNECTED){
                isNotNetwork.value = true
            }
            // 网络状态发生改变 连接成功
            if(event == IMNetworkStateEnum.NET_STATE_CONNECTED){
                isNotNetwork.value = false
                // 重新初始化
                this.anewInit(false)
            }
        })
    }

    /**登录IMb并加入群聊
     * @param userId IM用户id
     * @param userSig IM用户密钥
     */
    async login():Promise<void>{
        return this._instance.login({
            userID:this.sdkConfig.userID,
            userSig:this.sdkConfig.userSig
        })
    }
    

    // /**初始化保留对应信息 */
    // private async initImSendComment(){
    //     try{
    //         const params = {
    //             data:{
    //                 comment: this.sdkConfig.userID,
    //                 imGroupId:this.sdkConfig.imGroupId,
    //                 courseTplId:this.courseTplId,
    //                 playEndTime:this.playEndTime,
    //                 type:CommentTypeEnum.initStorage,
    //             }
    //         }
    //         await imSendComment(params)
    //     }
    //     catch(e){
    //         console.log("存储异常"+e)
    //     }
    // }
    /**
     * 发送评论
     * @param data:commentDataType 评论相关信息
     */
    sendComment(data:commentDataType):Promise<void>{
        return new Promise(async(resolve, reject) => {
            if(isNotNetwork.value){
                reject("当前网络异常！");
            }
            try {
                const comment =  await this.customSend(data.payloadData,data.toId,data.type)
                this.getIMComment([comment])
                // createMessageSuccess("评论成功")
                resolve()
            } catch (error) {
                reject(error);
            }
        })  
    }

    
     /** 自定义发送
     *  @param data 自定义数据
     *  @param type 消息类型 默认群组TIM.TYPES.CONV_GROUP
     *  @param toId 信息指向ID 默认群聊id
     *  @returns 返回对应发送成功IM评论ID
     */
     protected async customSend(data,toId,type:CustomMessageTypeEnum) {
        const JSONConData = JSON.stringify(data);
        const message = this._instance.createCustomMessage({
            to: toId,
            conversationType:TIM.TYPES.CONV_GROUP,
            payload: {
                data: JSONConData,
                description: type,
                extension: ''
            }
        });
        try {
            const imResponse = await this._instance.sendMessage(message);
            return imResponse
        } catch (error) {
            throw Error(error);  // 这里会把错误抛出，确保捕获
        }
    }

    /** 
     * 根据会话id获取历史消息
     * */
    async getHistoryMessage(conversationID:string){
        
        try {
            const {queryHistoryMessage} = await import("@/services/api/chat")
            const { messageList  } = await queryHistoryMessage({
                data:{
                    conversationID,
                },
                pageVO:{
                    current: 1,
                    size: 10,
                  }
            })
            const resp = await this._instance.getMessageList({conversationID})
            console.log(resp,'历史消息');

            
        } catch (error) {
            console.log(error,'获取历史消息异常');
            
        }
    }

    /** 消息加工回显*/
    private messageProcessFn(data) {
        let comment = [data]
        


        this.getIMComment(comment)
    }
    // /**相干功能操作 比如 禁言 删除
    //  * @param msgData 自定义相关信息对象
    //  */
    // async operateIMSendComment(msgData):Promise<void>{
    //     return new Promise(async(resolve, reject) => {
    //         if(isNotNetwork.value){
    //             reject("当前网络异常！");
    //         }
    //         try {
    //             const params = {
    //                 data:{
    //                     courseTplId:this.courseTplId,
    //                     imGroupId:this.sdkConfig.imGroupId,
    //                     type:msgData.type,
    //                     comment:msgData.comment,
    //                 }
    //             }
    //             if(msgData.type == CommentTypeEnum.delete || msgData.type == CommentTypeEnum.deleteAndBlock){
    //                 if(msgData.id) params.data["id"] =  msgData.id.includes("-") ? "": msgData.id
    //                 if(msgData.imCommentId) params.data["imCommentId"] =  msgData.imCommentId ?? msgData.id
    //             }
    //             if(msgData.type == CommentTypeEnum.deleteAndBlock) params.data["comment"] =  msgData.memberId
    //             await imSendComment(params)
    //             createMessageSuccess("操作成功")
    //             resolve()
    //         } catch (error) {
    //             reject(error);
    //         }
    //     }) 
    // }
    // /** 邀请/拒绝连麦
    //  *  @param type CommentTypeEnum
    //  *  @param memberId 会员Id
    //  */
    // async linkMicrophoneSend(type:CommentTypeEnum.inviteLink|CommentTypeEnum.rejectLink,memberId:string){
    //     if(isNotNetwork.value){
    //         createMessageError("当前网络异常！");
    //     }
    //     try {
    //         const params = {
    //             type,
    //             memberId,
    //             comment:CommentTypeEnum.inviteLink == type ? '邀请连麦':'拒接连麦'
    //         }
    //         await this.customSend(params)
    //         createMessageSuccess(CommentTypeEnum.inviteLink == type ? '已邀请,等待对方同意':'拒接连麦')
    //     } catch (error) {
    //         createMessageError(error)
    //     }
    // }
    // /** 获取禁言成员列表 */
    // async getMuteStatusByUserIdList(){
    //     try {
    //         const resp = await getBannedMemberList(this.courseTplId,this.liveType)
    //         return resp
    //     } catch (error) {
    //         throw new Error(error);
    //     }
    // }
    /**重新初始化IM账号
     * @param isout? 是否要走退出 
     * **/
    private async anewInit(isout?){
        // 重新初始化
        try {
            if(isout){
                await this.logout()
            }
            await this.createIMInstance()
        } catch (error) {
            console.log(error);
            // createMessageError(error)
        }
    }
    /**获取IMSDK */
    private async getAppIdInfo(){
        try{
            return systemStore.getImSdkAppId
        }
        catch(e){
            // createMessageError('获取SDK_ID异常'+e); 
            throw new  Error('获取SDK_ID异常'+e); 
        }

    }
    /**获取IM密钥 **/
    private async getGenUserSign(){
        try{
            const {getGenUserSign} = await import("@/services/api/chat")
            const resp = await getGenUserSign(this.userId)
            //重置请求次数
            loadUserSign = 0
            return resp
        }
        catch(e){
            loadUserSign++
            if(loadUserSign >= 3){
                this.refreshPageDialog(e)
                // createMessageError('IM密钥异常'+e);
                throw new  Error('IM密钥异常'+e);
            }else{
                this.getGenUserSign()
            }
        }
    } 
    /**刷新并提示 */
    private async refreshPageDialog(res){
        try{
            // const resp = await showDialog({
            //     message:res || "资源正在分配中，请重新刷新！",
            //     confirmButtonText:'刷新',
            //     cancelButtonDisabled:true,
            // })
            // if(resp){
            //     userStore.setUserInfo(null)
            //     location.reload()
            // }
        }
        catch(e){}
    }
}