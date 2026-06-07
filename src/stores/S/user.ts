import {defineStore} from "pinia";
import {StoreName} from "@/enum/S/stores";
import {stores} from "@/stores";
import {createCacheStorage} from "@/utils/cache/storage";
import {CacheConfig} from "@/utils/S/cache/config";
import { isShortLinkState } from "@/utils/JTLive/state";
import { setAegisUserId } from "@/utils/monitor";
interface ListColumnName {
  id:any,
  name:any,
  wxappid:any,
  columnName:any,
  token?:string,
}
interface OfficialAuthConfig {
  config?: {
    isMessage?: boolean
    [key: string]: any
  }
  [key: string]: any
}

interface OfficialState  {
  id: any;
  appId: any;
  wxappImg: any;
  name: any;
  corpId: any;
  agentId: any;
  qwId: any;
  gmName: any;
  courseDto: any;
  dealerId: any;
  gmId: any;
  gmImg: any;
  isShowMgrInfo: any;
  createType:'qw'|"wx",
  /**dp返回的公众号和授权域名map */
  officalAuthMap?:OfficialAuthConfig,
  domain?:string,
  state?:string,
  scene?: number | string,
  isDPMode?: boolean,
  isMessage?: boolean,
  subDomain?: string,
  mixLogin?: boolean,
  qwCode?: string,
  /** 栏目列表 */
  listColumnName:ListColumnName[],
}
export const useUserStore = defineStore(StoreName.User, {
  state: () => {
    return {
      _userInfo: null,
      _token: null,
      _routeConfig: null,
      _redirectUrl:null,
      _courseState:null,
      /** 公众号state */
      _officialState:{} as OfficialState,
      _miniProgramState:null,
      /** 原始短链（QrLink_/sg_），不被解析后的 state 覆盖，用于分享等场景 */
      _rawMiniProgramState:null
    };
  },
  getters: {
    redirectUrl: state => {
      return state._redirectUrl;
    },
    userInfo: state => {
      if (!state._userInfo) {
        try {
          const userConfigStorage = createCacheStorage(CacheConfig.UserInfo);
          const _userInfoCache = userConfigStorage.get();
          state._userInfo = _userInfoCache;
        } catch (e) {
          console.error(e,'获取用户信息失败');
          // 防御性赋值：标记为已读取（避免反复尝试解析损坏数据）
          // 使用空对象而非 null/undefined，确保后续访问不会再次进入此分支
          state._userInfo = {};
        }
      }
      return state._userInfo;
    },
    token: state => {
      if (!state._token) {
        try {
          const authStorage = createCacheStorage(CacheConfig.Token);
          const _tokenCache = authStorage.get('value');
          state._token = _tokenCache;
        } catch (e) {
          console.error(e);
          // 防御性赋值：标记为已读取
          state._token = '';
        }
      }
      return state._token;
    },
    courseState: state => {
      if (!state._courseState) {
        try {
          const courseStateStorage = createCacheStorage(CacheConfig.CourseState);
          const _courseStateCache = courseStateStorage.get();
          state._courseState = _courseStateCache;
        } catch (e) {
          console.error(e);
          state._courseState = '';
        }
      }
      return state._courseState;
    },
    officialState: state => {
      if (!state._officialState) {
        try {
          const officialStateStorage = createCacheStorage(CacheConfig.State);
          const _officialStateCache = officialStateStorage.get();
          state._officialState = _officialStateCache;
        } catch (e) {
          console.error(e);
          // 防御性赋值：使用空对象保持类型一致（OfficialState 类型）
          state._officialState = {} as OfficialState;
        }
      }
      return state._officialState;
    },
    
    routeConfig: state => {
      if (!state._routeConfig) {
        try {
          const routeConfigStorage = createCacheStorage(CacheConfig.RouteConfig);
          const _routeConfigCache = routeConfigStorage.get();
          state._routeConfig = _routeConfigCache;
        } catch (e) {
          console.error(e);
          state._routeConfig = [];
        }
      }
      return state._routeConfig;
    },
    miniProgramState: state => {
      if (!state._miniProgramState) {
        try {
          const miniProgramStateStorage = createCacheStorage(CacheConfig.MiniProgramState);
          const _miniProgramStateCache = miniProgramStateStorage.get();
          state._miniProgramState = _miniProgramStateCache;
        } catch (e) {
          console.error(e);
          state._miniProgramState = '';
        }
      }
      return state._miniProgramState;
    },
    /** 获取原始短链（QrLink_/sg_），不被解析后的 state 覆盖（仅内存，刷新丢失） */
    rawMiniProgramState: state => {
      return state._rawMiniProgramState || '';
    },

  },
  actions: {
    setRedirectUrl(url: string) {
      this._redirectUrl = url;
    },
    setUserInfo(userInfo: any) {
      const userConfigStorage = createCacheStorage(CacheConfig.UserInfo);
      userConfigStorage.set(userInfo);
      this._userInfo = userInfo;
      // 社群登录后关联 Aegis 用户身份（优先 id，兜底 number）
      const aegisUid = userInfo?.id || userInfo?.number
      if (aegisUid) {
        setAegisUserId(String(aegisUid));
      }
    },
    setToken(token: string,wxappid:string) {
      this._token = token;
      const authStorage = createCacheStorage(CacheConfig.Token);
      authStorage.set(token,'value');
      authStorage.set(wxappid,'wxappId');
    },
    setRouteConfig(routeConfig: unknown[]) {
      this._routeConfig = routeConfig;
      const routeConfigStorage = createCacheStorage(CacheConfig.RouteConfig);
      routeConfigStorage.set(routeConfig);
    },
    clearLoginStatus(){
      this._userInfo = null;
      this._token = null;
      // this._routeConfig = null;
      const tokenStorage = createCacheStorage(CacheConfig.Token);
      tokenStorage.remove()
      const userConfigStorage = createCacheStorage(CacheConfig.UserInfo);
      userConfigStorage.remove();
    },
    setCourseState(courseState: string) {
      this._courseState = courseState;
      const courseStateStorage = createCacheStorage(CacheConfig.CourseState);
      courseStateStorage.set(courseState);
    },
    setOfficialState(officialState: OfficialState) {
      this._officialState = officialState;
      const officialStateStorage = createCacheStorage(CacheConfig.State);
      officialStateStorage.set(officialState);
    },
    setMiniProgramState(miniProgramState: string) {
      this._miniProgramState = miniProgramState;
      const miniProgramStateStorage = createCacheStorage(CacheConfig.MiniProgramState);
      miniProgramStateStorage.set(miniProgramState);
      // 如果是短链格式（QrLink_/sg_），额外保存到内存，不被后续覆盖
      if (isShortLinkState(miniProgramState)) {
        this._rawMiniProgramState = miniProgramState;
      }
    },
  },
});

export function useUserStoreWithoutSetup() {
  return useUserStore(stores);
}
