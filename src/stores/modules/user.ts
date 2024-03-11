import { defineStore } from "pinia";
import { stores } from "@/stores";
import { StoreNamesEnum } from "@/enum/storeNamesEnum";
import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/cache/config";

export const userInfoStore = defineStore(StoreNamesEnum.userInfo, {
  state: () => {
    return {
      info: {},
      _token: null,
    };
  },
  getters: {
    token: state => {
      if (!state._token) {
        try {
          const authStorage = createCacheStorage(CacheConfig.Token);
          const _tokenCache = authStorage.get();
          state._token = _tokenCache;
        } catch (e) {
          console.error(e);
        }
      }
      return state._token;
    },
  },
  actions: {
    setToken(token: string) {
      this._token = token;
      const authStorage = createCacheStorage(CacheConfig.Token);
      authStorage.set(token);
    },
  },
});

export function useUserInfoStoreWithoutSetup() {
  return userInfoStore(stores);
}
