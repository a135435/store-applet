import TencentCloudChat, { type ChatSDK } from '@tencentcloud/lite-chat'
// import TIMUploadPlugin from 'tim-upload-plugin';
import { isArray, isFunction, isNullOrUnDef } from "@/utils/isUtils"

import { IMServiceStatusEnum,IMNetworkStateEnum,IMLiveEventEnum } from "@/subPackages/S/services/api/IM"

export type SDKConfigType = {
    SDK_APP_ID:number,
    userID:string,
    userSig:string,
    imGroupId:string;
}

export class IMSDK{
    private _instance:ChatSDK;
    // SDK初始化状态
    private IMS_status:{
        status:IMServiceStatusEnum
    }
    /**SDK_ID*/
    protected sdkConfig:SDKConfigType;
    /** 自定义事件方法 */
    private eventMap: Map<IMLiveEventEnum, Function[]>;

    constructor(sdkConfig?:SDKConfigType){
        if(sdkConfig?.imGroupId){
            this.sdkConfig = sdkConfig
            this._initIM()
        }else{
            this.sdkConfig = {
                imGroupId:'',
                SDK_APP_ID:0,
                userID:'',
                userSig:'',
            }  
        }
        this.eventMap = new Map()
    }
    /**初始化 */
    protected async _initIM(){
        this.IMS_status = { status: IMServiceStatusEnum.isNotReady };
        this._instance = TencentCloudChat.create({ SDKAppID:this.sdkConfig.SDK_APP_ID })
        // this._instance.registerPlugin({'tim-upload-plugin': TIMUploadPlugin})
        this.bindIMSDkEvent()
       await this.login(this.sdkConfig.userID,this.sdkConfig.userSig)
    }
    /**登录IMb并加入群聊
     * @param userId IM用户id
     * @param userSig IM用户密钥
     */
    async login(userID,userSig){
        try{
            await this._instance.login({userID,userSig});
            if(!this.sdkConfig.imGroupId){
                return console.log("imGroupId为空");
            }
            this.joinGroup(this.sdkConfig.imGroupId)
        }
        catch(err){
            console.log('登录异常'+err); 
        }
    }
    /**修改sdkConfig配置信息 **/
    protected sdkConfigSet(sdkConfig:SDKConfigType){
        this.sdkConfig = sdkConfig
    }

    /**退出IM **/
    async logout(){
        try{
            this._instance.off(TencentCloudChat.EVENT.SDK_READY,()=>{} );
            this._instance.off(TencentCloudChat.EVENT.SDK_NOT_READY,()=>{} );
            this._instance.off(TencentCloudChat.EVENT.KICKED_OUT,()=>{} );
            this._instance.off(TencentCloudChat.EVENT.MESSAGE_RECEIVED,()=>{});
            this._instance.off(TencentCloudChat.EVENT.NET_STATE_CHANGE,()=>{});
            await this._instance.destroy();
            // 清除自定义监听事件
            this.eventMap.clear();
            this._instance = null
        }
        catch(err){
            console.log('登出异常'+err); 
        } 
    }
    /**加入频道
     * @param groupID 群聊ID
     */
    async joinGroup(groupID){
        try{
            await this._instance.joinGroup({groupID});
            this.emits(IMLiveEventEnum.SUCCEED_GROUP);
        }
        catch(e){
            console.log("加入群组失败"+e)
        }
    }

    /** 自定义发送
     *  @param data 自定义数据
     *  @param type 消息类型 默认群组TIM.TYPES.CONV_GROUP
     *  @param toId 信息指向ID 默认群聊id
     *  @returns 返回对应发送成功IM评论ID
     */
    protected async customSend(data,type?,toId?) {
        const JSONConData = JSON.stringify(data);
        const message = this._instance.createCustomMessage({
            to: toId?toId:this.sdkConfig.imGroupId,
            conversationType: type?type:TencentCloudChat.TYPES.CONV_GROUP,
            payload: {
                data: JSONConData,
                description: '',
                extension: ''
            }
        });
        try {
            const imResponse = await this._instance.sendMessage(message);
            return imResponse.data.message.ID
        } catch (error) {
            throw Error(error);  // 这里会把错误抛出，确保捕获
        }
    }

    /**初始事件监听 */
    private bindIMSDkEvent(){
        this._instance.on(TencentCloudChat.EVENT.SDK_READY,()=>{
            this.IMS_status.status = IMServiceStatusEnum.Ready
            this.emits(IMLiveEventEnum.SDK_READY);
        } );
        this._instance.on(TencentCloudChat.EVENT.SDK_NOT_READY,()=>{
            this.IMS_status.status = IMServiceStatusEnum.isNotReady
            this.emits(IMLiveEventEnum.SDK_NOT_READY);
        } );
        this._instance.on(TencentCloudChat.EVENT.MESSAGE_RECEIVED,(event)=>{
            this.emits(IMLiveEventEnum.MESSAGE_RECEIVED, [event.data]);
        });
        this._instance.on(TencentCloudChat.EVENT.KICKED_OUT,(event)=>{
            this.emits(IMLiveEventEnum.KICKED_OUT);
        });
        this._instance.on(TencentCloudChat.EVENT.NET_STATE_CHANGE, (event: any) => {
            const state  = event.data.state === TencentCloudChat.TYPES.NET_STATE_DISCONNECTED ? IMNetworkStateEnum.NET_STATE_DISCONNECTED 
            : event.data.state === TencentCloudChat.TYPES.NET_STATE_CONNECTED ? IMNetworkStateEnum.NET_STATE_CONNECTED:'';
            this.emits(IMLiveEventEnum.NET_STATE_CHANGE, [state]);
        });
    }
    /** 添加事件监听 */
    on(event:IMLiveEventEnum,callback:Function){
        const _temp = this.eventMap.get(event)
        if(isArray(_temp)){
            if(!_temp.includes(callback)){
                _temp.push(callback)
                this.eventMap.set(event,_temp)
            }
        }
        else{
            this.eventMap.set(event,[callback])
        }
    }
    /** 解除事件绑定回调 */
    removeListener(event:IMLiveEventEnum,callback?:Function){
      const _temp = this.eventMap.get(event)
      if(_temp){
          if(isNullOrUnDef(callback)){
              this.eventMap.delete(event)
          }
          else{
              if(isArray(_temp)){
                  const index = _temp.findIndex(item=>item===callback)
                  index && _temp.splice(index,1)
                  this.eventMap.set(event,_temp)
              }
              else{
                  this.eventMap.delete(event)
              }
          }
      }
    }
    /** 触发事件绑定回调 */
    private emits(event:IMLiveEventEnum,args:Array<any>=[]){
        const _temp = this.eventMap.get(event)
        if(_temp && isArray(_temp) && _temp.length){
            _temp.forEach(fn=>{
                isFunction(fn) && fn(...args)
            })
        }
    }
}