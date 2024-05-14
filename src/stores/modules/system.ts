import { defineStore } from "pinia";
import { stores } from "@/stores";
import { StoreNamesEnum } from "@/enum/storeNamesEnum";

export interface SystemInterface{
    /** 版本 */
    version:string,
    /** 是否限制显示健康板块内容 */
    isLimit:boolean
}
export const systemStore = defineStore(StoreNamesEnum.system, {
    state: ():SystemInterface => {
      return {
        version:'1.0.0',
        isLimit: true,
      };
    },
    actions: {
      setLimit(limit: boolean) {
        this.isLimit = limit;
      },
      setVersion(version: string) {
        this.version = version;
      }
    },
  });
  
  export function useSystemStoreWithoutSetup() {
    return systemStore(stores);
  }
  