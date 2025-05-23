
import { ref } from "vue"
// import TIM, { type ChatSDK, type Message } from '@tencentcloud/chat';
import { CustomMessageTypeEnum } from "@/enum/IM"
// import { CommentTypeEnum,CommentUserEnum} from "@/services/api/comments"
// import { genUserSign,getHistoryComment,imSendComment,getAppInfo,getBannedMemberList,bindUserId} from "@/services/api/imComments"

import { queryHistoryMessage,getGenUserSign as getGenUserSignApi } from "@/services/api/chat"
import { isEmpty } from "@/utils/isUtils"
// import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";

import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
import { IMSDK,type SDKConfigType } from '@/utils/imSdkUtils/IMSDK';
import { IMLiveEventEnum, IMNetworkStateEnum } from "@/enum/IM"
import { InquiryStatusEnum, messageFlowEnum } from "@/enum/inquiryEnum";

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
    /** 当前问诊状态 */
    consultationStatus:InquiryStatusEnum;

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

        this.on(IMLiveEventEnum.CONVERSATION_LIST_UPDATED,(event)=>{
            console.log(event,"会话列表变动");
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
                const comment =  await this.customSend(data)
                this.getIMComment([comment.data.message])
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
     protected async customSend(data:commentDataType) {
        console.log(data,'自定义发送消息内容');
        
        const JSONConData = JSON.stringify(data.payloadData);
        const message = this._instance.createCustomMessage({
            to: data.toId,
            conversationType:TIM.TYPES.CONV_C2C,
            payload: {
                data: JSONConData,
                description: data.type,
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
     * 接口返回消息数据
     * content: "4rfdf"
contentJson: "{"data":"{\"fromUserType\":0,\"fromUserId\":\"1925478873509273602\",\"toUserType\":1,\"toUserId\":\"1925468123562778626\",\"conversationId\":\"d53G5ARWPx8ZauA2m9PN5BWbRZ\",\"text\":\"123\"}","desc":"TEXT","ext":"","sound":""}"
conversationId: "d53G5ARWPx8ZauA2m9PN5BWbRZ"
createTime: "2025-05-22 17:35:47"
errorInfo: "send msg succeed"
fromImUserId: "1925478873509273602"
fromUserId: "1925478873509273602"
fromUserType: 0
id: "1925485731951419393"
msgId: "144115247051877523-1747906545-2490815"
msgKey: "1726110003_2490815_1747906546"
msgRandom: "2490815"
msgSeq: "1726110003"
msgTime: 1747906546
sendMsgResult: 0
toImUserId: "1925468123562778626"
toUserId: "1925468123562778626"
toUserType: 1
type: "TEXT"
updateTime: "2025-05-22 17:35:47"
     */

/** 
 * IM自定义消息payload.data
 * {
    "fromUserType": 0,
    "fromUserId": "1925478873509273602",
    "toUserType": 1,
    "toUserId": "1925468123562778626",
    "conversationId": "d53G5ARWPx8ZauA2m9PN5BWbRZ",
    "content": "文本正常了没"
}
 */

    /** 
     * 根据会话id获取历史消息
     * @param ImConversationID IM会话id
     * @param inquiryconversationID 问诊会话id
     * */
    async getHistoryMessage(ImConversationID:string,inquiryconversationID:string){
        
        try {
            const messageList = ref<any[]>([])
            queryHistoryMessage({
                data:{conversationId:inquiryconversationID},
                pageVO:{current: 1,size: 10}
            }).then((res)=>{
                /** 将接口返回的消息列表数据处理IM获取历史消息一致 */
                for(const item of res.records){
                    if (item.conversationId != inquiryconversationID) continue
                    console.log('jinlailem1');
                    
                    const payloadData = {
                        fromUserType:item.fromUserType,
                        toUserType:item.toUserType,
                        fromUserId:item.fromUserId,
                        toUserId:item.toUserId,
                        conversationId:item.conversationId,
                        /** 文本 系统 卡片(包含问诊卡和处方卡)消息内容字段 */
                        content:'',
                        /** 图片消息字段 */
                        origin:'',
                        originCdn:'',
                        /** 系统消息类型字段 */
                        contentType:''
                    }
                    switch (item.type) {
                        case CustomMessageTypeEnum.TEXT:
                            payloadData.content = item.content
                            break
                        case CustomMessageTypeEnum.SYS:
                            payloadData.content = item.content
                            payloadData.contentType = item.contentType
                            break
                        case CustomMessageTypeEnum.FORMULARY_CARD || CustomMessageTypeEnum.PRES_CARD:
                            payloadData.content = item.content
                            break
                        case CustomMessageTypeEnum.IMG:
                            payloadData.origin = item.content
                            payloadData.originCdn = item.contentCdn
                            break
                        default:
                            break
                    }
                    const message = {
                        ID:item.msgId,
                        from:item.fromImUserId,
                        to:item.toImUserId,
                        time:item.msgTime,
                        payload:{
                            data:JSON.stringify(payloadData),
                            description:item.type,
                        }
                    }
                    messageList.value.push(message)
                }
                console.log(messageList.value,'____________++++++++++++++++++________');
                
                setTimeout(async () => {
                    const resp = await this._instance.getMessageList({conversationID:ImConversationID})
                    /** 筛选出 JSON.parse(payload.data).conversationId 与 inquiryconversationID 相同的 */
                    const filterMessageList = resp.data.messageList.filter((item)=>{
                        return JSON.parse(item.payload.data).conversationId === inquiryconversationID
                    })
                    messageList.value.push(...filterMessageList)
                    this.getIMComment(messageList.value)
                }, 10);
            })
            
            
        } catch (error) {
            console.log(error,'获取历史消息异常');
            
        }
    }

    /** 消息加工回显*/
    private messageProcessFn(data) {
        if(this.consultationStatus != InquiryStatusEnum.CONSULTING) return
        let comment = [...data]
        

        this.getIMComment(comment)
    }
    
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
            const resp = await getGenUserSignApi(this.userId)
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