import { defineStore } from "pinia";
import { stores } from "@/stores";
import { StoreNamesEnum,StoreQualityEnum , StorePayMode , StoreFyPayMode,StoreTypeEnum } from "@/enum/storeNamesEnum";

export interface SystemInterface{
    /** 版本 */
    version:string,
    /** 是否限制显示健康板块内容 */
    isLimit:boolean,
    /** 是否开启积分商城 */
    isShowIntegralStore:boolean,
    /**商城性质 */
    storeQuality:StoreQualityEnum.public,
    /** 导航配置 */ 
    navigationConfigList?:[],
    /** 支付方式  */
    payMode:StorePayMode,
    /** 富友支付方式 */
    fyPayMode:StoreFyPayMode,
    /** 商城类型 */
    storeType:number,
}
export const systemStore = defineStore(StoreNamesEnum.system, {
    state: ():SystemInterface => {
      return {
        version:'1.0.4',
        isLimit: true,
        isShowIntegralStore:true,
        storeQuality:StoreQualityEnum.public,
        payMode:StorePayMode.weChatPay,
        fyPayMode:StoreFyPayMode.currentApp,
        storeType:StoreTypeEnum.medicine,
      };
    },
    actions: {
      setLimit(limit: boolean) {
        this.isLimit = limit;
      },
      setVersion(version: string) {
        this.version = version;
      },
      setIsShowIntegralStore(value:boolean){
        this.isShowIntegralStore = value;
      },
      setStoreQuality(quality: number) {
        this.storeQuality = quality;
      },
      setNavigationConfigList(config){
        this.navigationConfigList = config
      },
      setPayMode(type){
        this.payMode = type
      },
      setFyPayMode(type){
        this.fyPayMode = type
      },
      setStoreType(type){
        this.storeType = type
      }
    },
    getters:{
      getIsShowIntegralStore:state=>{
        return state.isShowIntegralStore
      },
      getStoreType:(state):boolean=>{
        if(state.storeType == StoreTypeEnum.medicine&&state.isLimit){
          return true
        }
        return false
      },
    }
  });
  
  export function useSystemStoreWithoutSetup() {
    return systemStore(stores);
  }
  