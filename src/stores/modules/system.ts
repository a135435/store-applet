import { defineStore } from "pinia";
import { stores } from "@/stores";
import { StoreNamesEnum,StoreQualityEnum } from "@/enum/storeNamesEnum";

export interface SystemInterface{
    /** 版本 */
    version:string,
    /** 是否限制显示健康板块内容 */
    isLimit:boolean,
    /**商城性质 */
    storeQuality:StoreQualityEnum.public,
}
export const systemStore = defineStore(StoreNamesEnum.system, {
    state: ():SystemInterface => {
      return {
        version:'1.0.3',
        isLimit: true,
        storeQuality:StoreQualityEnum.public,
      };
    },
    actions: {
      setLimit(limit: boolean) {
        this.isLimit = limit;
      },
      setVersion(version: string) {
        this.version = version;
      },
      setStoreQuality(quality: number) {
        this.storeQuality = quality;
      },
    },
  });
  
  export function useSystemStoreWithoutSetup() {
    return systemStore(stores);
  }
  