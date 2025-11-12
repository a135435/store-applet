
import { ref } from "vue"
import { CommentTypeEnum,CommentUserEnum} from "@/services/api/S/comments"
import { genUserSign,
    getHistoryComment,
    imSendComment,
    getAppInfo,
    getBannedMemberList,
    // bindUserId,
    IMLiveEventEnum,
    IMNetworkStateEnum 
} from "@/subPackages/S/services/api/IM"
import { useMessages } from '@/hooks/S/useMessage';
// import { showDialog } from "vant";
// import {useUserStoreWithoutSetup} from "@/stores/S/user";
import { IMSDK,type SDKConfigType } from '@/subPackages/S/Demo/hooks/useIMSDK';
// const userStore = useUserStoreWithoutSetup()
const {createMessageSuccess,createMessageError,createMessageWarning} = useMessages()
type commentDataType = {
    id:''
    comment:string,
    img:string,
    groupMgrId:CommentUserEnum|string,
    nickName:string,
}
let loadUserSign = 0
// 防止多次触发
const isBindUserId = ref<boolean>(false)
// 无网络
const isNotNetwork = ref<boolean>(false)
export class IMLiveInstance extends IMSDK {
    /**课程库ID*/
    private courseTplId:string;
    /**群聊id*/
    private imGroupId:string;
    /**数据处理 */
    private getIMComment:(res: any) => void;
    /**课程结束时间 */
    private playEndTime:string;
    /**直播类型*/
    private liveType:0|1;
    
    constructor(courseTplId:string,imGroupId:string,playEndTime:string,liveType:0|1 = 0,getIMComment:(res: any) => void){
        super();
        this.courseTplId = courseTplId
        this.imGroupId = imGroupId
        this.playEndTime = playEndTime
        this.liveType = liveType
        this.getIMComment = getIMComment
        this.onAddListener()
        this.initAccount()
    }
    /**初始化账号
     * @param isSdkid 是否请求sdkid 默认true
     */
    private async initAccount(isSdkid:boolean=true){
        try {
            const params:SDKConfigType = this.sdkConfig
            params.imGroupId = this.imGroupId
            if(isSdkid){
                params.SDK_APP_ID  = await this.getAppIdInfo()
            }
            const { imUserId,userSig } = await this.getGenUserSign()
            params.userID = imUserId
            params.userSig = userSig
            params.imGroupId = this.imGroupId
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
            console.log("账号登出"); 
            this.logout()
            // this.anewInit(true)
        })
        this.on(IMLiveEventEnum.SUCCEED_GROUP,()=>{
            console.log("登录成功并加入群聊"); 
            this.initImSendComment()
            this.getMessageList()
        })
        this.on(IMLiveEventEnum.NET_STATE_CHANGE,(event)=>{
            // 没有网络
            if(event == IMNetworkStateEnum.NET_STATE_DISCONNECTED){
                isNotNetwork.value = true
            }
            // 网络状态发生改变 连接成功
            if(event == IMNetworkStateEnum.NET_STATE_CONNECTED){
                isNotNetwork.value = false
                // 重新初始化
                this.anewInit()
            }
        })
    }
    /**初始化保留对应信息 */
    private async initImSendComment(){
        try{
            const params = {
                data:{
                    comment: this.sdkConfig.userID,
                    imGroupId:this.sdkConfig.imGroupId,
                    courseTplId:this.courseTplId,
                    playEndTime:this.playEndTime,
                    type:CommentTypeEnum.initStorage,
                }
            }
            await imSendComment(params)
        }
        catch(e){
            console.log("存储异常"+e)
        }
    }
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
                if(data.comment == '') return createMessageWarning('请输入聊天信息内容')
                const commentId =  await this.customSend(data)
                this.getIMComment([{ ...data, id: commentId,imCommentId: commentId }])
                createMessageSuccess("评论成功")
                resolve()
            } catch (error) {
                createMessageError("评论失败"+error)
                console.log("评论失败"+error);
                // reject(error);
            }
        })  
    }
    /**初始化评论 ***/
    private async getMessageList() {
        try {
            const resp = await getHistoryComment(this.courseTplId,this.sdkConfig.imGroupId);
            const _temp = resp.filter(item => item.type == CommentTypeEnum.comment && !item.isDeleted && item.comment)
            this.getIMComment(_temp)
        } catch (error) {
            let err = "评论失败"+error
            console.log(error)
            if(err.includes('secure check error')){
                createMessageError("评论包含敏感字符")
            }else{
                createMessageError("评论失败"+error)
            }
            createMessageError("获取评论异常"+error) 
        }
    }
    /** 评论加工回显*/
    private messageProcessFn(data) {
        let comment = []
        data.forEach(async (item) => {
            let newItem;
            // 评论相关
            if(item.payload?.data){
                newItem = JSON.parse(item.payload.data)
                comment.push({ id: item.ID, ...newItem })
            }
            //系统广播
            else if(item.payload?.userDefinedField){ 
                newItem = JSON.parse(item.payload.userDefinedField)
                comment.push({ id: item.ID, ...newItem })
            }
            // else if(item.payload?.text){ 
            //     let newText = JSON.parse(item.payload.text)
            //     if(newText.type == CommentTypeEnum.imLoginNotify && newText.imUserId == this.sdkConfig.userID && !isBindUserId.value && this.liveType == 1){
            //         isBindUserId.value = true
            //         try {
            //             await bindUserId(this.sdkConfig.userID,this.liveType)
            //         } catch (error) {  
            //             createMessageError("绑定失败"+error)               
            //         }finally{
            //             isBindUserId.value = false
            //         }
            //     }
            // }
        });
        this.getIMComment(comment)
    }
    /**相干功能操作 比如 禁言 删除
     * @param msgData 自定义相关信息对象
     */
    async operateIMSendComment(msgData):Promise<void>{
        return new Promise(async(resolve, reject) => {
            if(isNotNetwork.value){
                reject("当前网络异常！");
            }
            try {
                const params = {
                    data:{
                        courseTplId:this.courseTplId,
                        imGroupId:this.sdkConfig.imGroupId,
                        type:msgData.type,
                        comment:msgData.comment,
                    }
                }
                if(msgData.type == CommentTypeEnum.delete || msgData.type == CommentTypeEnum.deleteAndBlock){
                    if(msgData.id) params.data["id"] =  msgData.id.includes("-") ? "": msgData.id
                    if(msgData.imCommentId) params.data["imCommentId"] =  msgData.imCommentId ?? msgData.id
                }
                if(msgData.type == CommentTypeEnum.deleteAndBlock) params.data["comment"] =  msgData.memberId
                await imSendComment(params)
                createMessageSuccess("操作成功")
                resolve()
            } catch (error) {
                reject(error);
            }
        }) 
    }
    /** 邀请/拒绝连麦
     *  @param type CommentTypeEnum
     *  @param memberId 会员Id
     */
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
    /** 获取禁言成员列表 */
    async getMuteStatusByUserIdList(){
        try {
            const resp = await getBannedMemberList(this.courseTplId,this.liveType)
            return resp
        } catch (error) {
            throw new Error(error);
        }
    }
    /**重新初始化IM账号
     * @param isout? 是否要走退出 
     * **/
    private async anewInit(){
        // 重新初始化
        try {
            await this.logout()
            this._initIM()
        } catch (error) {
            console.log(error);
            createMessageError(error)
        }
    }
    /**获取IMSDK */
    private async getAppIdInfo(){
        try{
            const { appId } = await getAppInfo()
            return appId
        }
        catch(e){
            createMessageError('获取SDK_ID异常'+e); 
            throw new  Error('获取SDK_ID异常'+e); 
        }

    }
    /**获取IM密钥 **/
    private async getGenUserSign(){
        try{
            const resp = await genUserSign()
            const {imUserId,userSig} = resp
            //重置请求次数
            loadUserSign = 0
            return {imUserId,userSig}
        }
        catch(e){
            loadUserSign++
            if(loadUserSign >= 3){
                // this.refreshPageDialog(e)
                createMessageError('IM密钥异常'+e);
                throw new  Error('IM密钥异常'+e);
            }else{
                this.getGenUserSign()
            }
        }
    } 
    /**刷新并提示 */
    // private async refreshPageDialog(res){
    //     try{
    //         const resp = await showDialog({
    //             message:res || "资源正在分配中，请重新刷新！",
    //             confirmButtonText:'刷新',
    //             cancelButtonDisabled:true,
    //         })
    //         if(resp){
    //             userStore.setUserInfo(null)
    //             location.reload()
    //         }
    //     }
    //     catch(e){}
    // }
}