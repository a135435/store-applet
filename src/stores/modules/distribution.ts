import { defineStore } from "pinia";
import { stores } from "@/stores";
import { StoreNamesEnum,StoreQualityEnum , StorePayMode , StoreFyPayMode,StoreTypeEnum , NowOrderType } from "@/enum/storeNamesEnum";
export interface SystemInterface{
    /** 是否分销二维码进入场景 */
    isDistributionScene:boolean
    /**分销员id */
    distributorId:string
}
export const distributionStore = defineStore(StoreNamesEnum.Distribution, {
    state: ():SystemInterface => {
      return {
        isDistributionScene:false,
        distributorId:''
      };
    },
    actions: {
      setDistributionScene(value:boolean){
        this.isDistributionScene = value
      },
      setDistributorId(id:string){
        this.distributorId = id
      }
    },
    getters:{}
  });
  
  export function useDistributionStoreWithoutSetup() {
    return distributionStore(stores);
  }
  