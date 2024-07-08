import { defineStore } from "pinia";
import { stores } from "@/stores";
import { StoreNamesEnum } from "@/enum/storeNamesEnum";

export interface SystemInterface{
    /** 版本 */
    version:string,
    /** 是否限制显示健康板块内容 */
    isLimit:boolean,
    /** 是否开启积分商城 */
    isShowIntegralStore:boolean | string
}
export const systemStore = defineStore(StoreNamesEnum.system, {
    state: ():SystemInterface => {
      return {
        version:'1.0.0',
        isLimit: true,
        isShowIntegralStore:true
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
      }
    },
  });
  
  export function useSystemStoreWithoutSetup() {
    return systemStore(stores);
  }
  