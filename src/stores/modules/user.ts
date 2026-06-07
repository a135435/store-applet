import { defineStore } from "pinia";
import { stores } from "@/stores";
import { StoreNamesEnum } from "@/enum/storeNamesEnum";
import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/cache/config";
import { UserType, IsDistributor, isBindPhysType } from "@/enum/userTypeEnum";
import { getIsPayMember } from "@/services/api/user";
import { setAegisUserId } from "@/utils/monitor";

// ==================== 接口定义 ====================
export interface UserInfoInterface {
  img: string;
  nickname: string;
  mobile: string;
  idNo: string;
  name: string;
  gender: string;
  isAuth: boolean;
  id: string;
  /** 当前登录用户的type，默认为会员 */
  type: UserType;
  /** 群管id */
  mgrId?: string;
  /** 是否是分销员 */
  isDistributor: IsDistributor;
  encryptUnionId?: string;
  isBindPhys: isBindPhysType;
  isPayMember?: boolean;
  mobileEncrypt?:string;//加密手机号
}

interface UserInfoState {
  userInfo: UserInfoInterface;
  _token: string | null;
  isBindGroup: boolean;
  defaultChannelId: string;
  _openId: string | null;
  _unionId: string | null;
  _isPayMember: boolean;
}

export const userInfoStore = defineStore(StoreNamesEnum.userInfo, {
  state: (): UserInfoState => {
    return {
      userInfo: {
        img: "",
        nickname: "",
        mobileEncrypt:"",
        mobile: "",
        idNo: "",
        name: "",
        gender: "",
        id: "",
        isAuth: false,
        type: UserType.Member,
        isDistributor: IsDistributor.No,
        encryptUnionId: "",
        isBindPhys: isBindPhysType.UNBOUND,
        
      },
      _unionId: null,
      _token: null,
      isBindGroup: true,
      /** 默认公众号EntityId */
      defaultChannelId: "",
      /** openId(后端加密后) */
      _openId: null,
      /** 是否是付费会员 */
      _isPayMember: false,
    };
  },

  getters: {
    /**
     * 获取 UnionId
     */
    unionId: (state) => {
      if (!state._unionId) {
        try {
          const authStorage = createCacheStorage(CacheConfig.UnionId);
          const _tokenCache = authStorage.get();
          state._unionId = _tokenCache;
        } catch (e) {
          console.error(e);
        }
      }
      return state._unionId;
    },

    /**
     * 获取 Token
     */
    token: (state) => {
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

    /**
     * 获取 OpenId
     */
    openId: (state) => {
      if (!state._openId) {
        try {
          const authStorage = createCacheStorage(CacheConfig.OpenId);
          const _openIdCache = authStorage.get();
          state._openId = _openIdCache;
        } catch (e) {
          console.error(e);
        }
      }
      return state._openId;
    },

    /**
     * 获取用户信息
     */
    info: (state): UserInfoInterface => {
      if (!state.userInfo.id) {
        try {
          const userInfoStorage = createCacheStorage(CacheConfig.UserInfo);
          const _userInfoCache = userInfoStorage.get();
          if (_userInfoCache) {
            state.userInfo = _userInfoCache;
          }
        } catch (e) {
          console.error(e);
        }
      }
      return state.userInfo;
    },

    /**
     * 是否是付费会员
     */
    isVip: (state): boolean => {
      if (!state.userInfo?.id) {
        try {
          const isPaidMemberStorage = createCacheStorage(CacheConfig.isPaidMember);
          const _isPaidMemberStorageCache = isPaidMemberStorage.get();
          if (_isPaidMemberStorageCache) {
            state._isPayMember = _isPaidMemberStorageCache;
          }
        } catch (e) {
          console.error(e);
        }
      };
      return state._isPayMember;
    }
  },

  actions: {
    /**
     * 设置付费会员
     */
    setIsVip(isVip: boolean) {
      this._isPayMember = isVip;
      const isPaidMemberStorage = createCacheStorage(CacheConfig.isPaidMember);
      isPaidMemberStorage.set(isVip);
    },
    /**
     * 设置 Token
     */
    setToken(token: string) {
      this._token = token;
      const authStorage = createCacheStorage(CacheConfig.Token);
      authStorage.set(token);
    },

    /**
     * 设置 UnionId
     */
    setUnionId(unionId: string) {
      this._unionId = unionId;
      const authStorage = createCacheStorage(CacheConfig.UnionId);
      authStorage.set(unionId);
    },

    /**
     * 设置 OpenId
     */
    setOpenId(openId: string) {
      this._openId = openId;
      const authStorage = createCacheStorage(CacheConfig.OpenId);
      authStorage.set(openId);
    },

    /**
     * 设置用户信息
     */
    setUserInfo(info: any) {
      const data = {
        ...info,
        isAuth: !!(info.name && info.idNo),
      };
      this.userInfo = data;
      const userInfoStorage = createCacheStorage(CacheConfig.UserInfo);
      userInfoStorage.set(data);
      // 登录成功后关联 Aegis 用户身份
      if (data.id) {
        setAegisUserId(String(data.id));
      }
    },

    /**
     * 设置是否绑定群组
     */
    setBindGroup(isBind: boolean) {
      this.isBindGroup = isBind;
    },

    /**
     * 设置默认渠道ID
     */
    setDefaultChannelId(channelId: string) {
      this.defaultChannelId = channelId;
    },
  },
});

export function useUserInfoStoreWithoutSetup() {
  return userInfoStore(stores);
}
