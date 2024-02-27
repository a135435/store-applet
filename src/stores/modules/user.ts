import { defineStore } from "pinia";
import { stores } from "@/stores";
import { StoreNamesEnum } from "@/enum/storeNamesEnum";

export const userInfoStore = defineStore(StoreNamesEnum.userInfo, {
  state: () => {
    return {
      info: {},
    };
  },
  getters: {},
  actions: {},
});

export function useUserInfoStoreWithoutSetup() {
  return userInfoStore(stores);
}
