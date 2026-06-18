// import { loadRoutes, mergeRoutesConfig, getRoutesMapByConfig, getFirstChildrenRoute } from "./routerUtils";
// import { routesMap } from "@/router/maps/index";
// import { baseRoutesConfig } from "@/router/config/base.config";
// import {AdminRoutesConfig} from "@/router/config/sync/admin.config";
// import {AgentRoutesConfig} from "@/router/config/sync/agent.config";
// import { scrmRoutesConfig } from "@/router/config/sync/scrm.config";
// import { clearStorage, createCacheStorage } from "@/utils/cache/storage";
// import type { Router } from "vue-router";
// import { useUserStoreWithoutSetup } from "@/stores/modules/user";
// import { RoutesName } from "@/enum/routes";
// import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
// import { useMessages } from "@/hooks/useMessage";
// import { RoleTypeEnum } from "@/enum/role";
// import { MemberRoutesConfig } from "@/router/config/sync/member.config";
// import { isProdEnv } from "./envUtils";
// import { getImgUrlPrefix } from "./http/urlUtils";
// import { CacheConfig } from "./cache/config";
// import { getSystemVarValueByList } from "@/services/api/system";
// import { SystemVarEnum } from "@/enum/systemVar";
// import { CloudStreamRoutesConfig } from "@/router/config/sync/cloudStream.config";

import {useTrace} from "@/hooks/S/useTrace";
import {getLoginCode} from "./wxSdkUtils/account";
import {getAuditMode, miniAppLogin} from "@/services/api/S/account";

import {getDealerConfig, refreshUserInfo} from "@/services/api/S";
import {isEmpty} from "../isUtils";
import {getListColumnName} from "@/services/api/S/stream";
import {useUserStoreWithoutSetup} from "@/stores/S/user";
import {createCacheStorage} from "@/utils/cache/storage";
import {CacheConfig} from "@/utils/S/cache/config";

export function afterLogout() {
  clearLoginStatus()
  location.href = location.href.replace(/code=.*&/, '');
}

export function clearLoginStatus() {
  // const userStore = useUserStoreWithoutSetup();
  // const { destoryMessage } = useMessages();
  // destoryMessage();
  // userStore.$reset();
  // clearStorage();
}


type AfterLoginProps = {
  router: any;
};

export async function afterLogin(resp) {
  console.log(resp,'resp__________');
  
  const { traceInstance } = useTrace()
  const userStore = useUserStoreWithoutSetup();
  const { token } = resp
  if (token) {
    const { dealerStatus, unionId = '', isExist = true, token, nickName, type, id = '', groupMgrId = '', dealerId = '', status = 1,encryptMobile='', mobile = '', img, registerTime, gmName = '', dealerName = '', money = 0, number = '', isFirstWatchReward = 1 } = resp;
    userStore.setToken(token, userStore.officialState.appId)
    let dealerConfig = null
    try{
        dealerConfig = {
          shareNewMemberView:0,
          isExamine:0,
          linkRelay:0,
          isNewLink:0,
          isRegistrationPhoneVerify:0,
          isAttendClassPhoneVerify:0,
          isEnableQwPlug:0
        }

      const _dealerId = isEmpty(dealerId) || dealerId === '1000' ? userStore.officialState.dealerId : dealerId
      resp = await Promise.race([
        getDealerConfig(_dealerId),
        new Promise<any>((_, reject) => setTimeout(() => reject(new Error('getDealerConfig 超时(8s)')), 8000))
      ])
      dealerConfig.shareNewMemberView = resp.shareNewMemberView
      dealerConfig.isExamine = resp.isExamine
      dealerConfig.linkRelay = resp.linkRelay
      dealerConfig.isNewLink = resp.isNewLink
      dealerConfig.isAttendClassPhoneVerify = Number(resp.isAttendClassPhoneVerify)
      dealerConfig.isRegistrationPhoneVerify = Number(resp.isRegistrationPhoneVerify)
      dealerConfig.isEnableQwPlug = resp.isEnableQwPlug
      console.log(dealerConfig,'dealerConfig');

    }
    catch(e){
      console.log(e,'dealerConfig error');
    }
    const userInfo = {
      id,
      groupMgrId,
      dealerId,
      name: nickName,
      type,
      status,
      encryptMobile,
      mobile,
      avatarImg: img,
      registerTime,
      gmName: gmName || '',
      dealerName,
      token,
      money: isNaN(Number(money)) ? 0 : Number(money),
      number,
      unionId,
      isFirstWatchReward,
      ...dealerConfig
    }
    userStore.setUserInfo(userInfo)
    // if (type === 2 && (!userStore.officialState?.listColumnName || userStore.officialState.listColumnName.length < 1)){
    //   try {
    //     const data = await Promise.race([
    //       getListColumnName(),
    //       new Promise<any>((_, reject) => setTimeout(() => reject(new Error('getListColumnName 超时(8s)')), 8000))
    //     ])
    //     userStore.officialState.listColumnName = data.wxappList
    //     userStore.officialState.domain = data.domain
    //   }catch (e) {
    //     console.log("课程列表接口报错:", e)
    //   }
    // }
    // if (userStore.officialState?.listColumnName?.length > 0){
    //   userStore.officialState.listColumnName.forEach(e=>{
    //     if (e.wxappid === userStore.officialState.appId){
    //       e.token = token
    //     }
    //   })
    // }
    traceInstance?.setConfig({
      uin: resp.id
    });
    return resp
  }
  else {
    throw new Error('no token return')
  }
}

/**
 * validateCommunityToken - 验证社群 Token 有效性
 *
 * @description
 * 通过 refreshUserInfo API 验证缓存的社群 Token 是否真正有效。
 * - Token 有效：调用 afterLogin 更新用户信息，返回 true
 * - Token 过期/无效：清除 code 和 token 缓存，返回 false
 *
 * @returns true=Token 有效且已刷新用户信息；false=Token 无效已清除缓存，需重新登录
 */
export async function validateCommunityToken(): Promise<boolean> {
  const userStore = useUserStoreWithoutSetup()
  const authStorage = createCacheStorage(CacheConfig.Token)
  const codeStorage = createCacheStorage(CacheConfig.Code)
  const _token = authStorage.get("value")
  const _wxappid = authStorage.get("wxappId")

  if (!_token || _wxappid !== userStore.officialState.appId) {
    return false
  }

  const MAX_RETRIES = 1
  let lastError: any

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const resp = await Promise.race([
        refreshUserInfo(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('刷新用户信息超时(10s)')), 10000)
        )
      ])
      await afterLogin(resp)
      return true
    } catch (e) {
      lastError = e
      const errorMsg = e instanceof Error ? e.message : String(e)
      // Token 过期/无效类错误 → 不重试，直接清除缓存
      if (errorMsg.includes('令牌') || errorMsg.includes('token') || errorMsg.includes('Token')
        || errorMsg.includes('失效') || errorMsg.includes('过期') || errorMsg.includes('no token')) {
        break
      }
      // 网络抖动等瞬态异常 → 重试一次
      if (attempt < MAX_RETRIES) {
        console.warn(`[validateCommunityToken] 第${attempt + 1}次验证失败，正在重试:`, e)
        continue
      }
    }
  }

  // 所有重试耗尽或 Token 确认无效
  console.warn("[validateCommunityToken] 社群 Token 无效，已清除缓存:", lastError)
  codeStorage.remove()
  authStorage.remove()
  return false
}

export function logoutHandler(resp) {

}

export async function miniAppLoginFn(miniProgramState) {
  let isAuditMode = true
  isAuditMode = await getAuditMode()
  try {

    if (isAuditMode == 'true' || !miniProgramState) {
      throw new Error('madeFalse')
    }
    const loginCode = await getLoginCode()
    const params = {
      code: loginCode,
      miniProgramState: miniProgramState
    }
    const resp = await miniAppLogin(params)

    const userStore = useUserStoreWithoutSetup();
    const { token } = resp
    if (token) {
      const { dealerStatus, unionId = '', isExist = true, token, nickName, type, id = '', groupMgrId = '', dealerId = '', status = 1, mobile = '', img, registerTime, gmName = '', dealerName = '', money = 0, number = '', isFirstWatchReward = 1 } = resp;

      userStore.setToken(token, userStore.officialState.appId)
      let dealerConfig = null
      try{
        const _dealerId = isEmpty(dealerId) || dealerId === '1000' ? userStore.officialState.dealerId : dealerId
        dealerConfig = await getDealerConfig(_dealerId)
        console.log(dealerConfig,'dealerConfig');

      }
      catch(e){
        console.log(e,'dealerConfig error');
      }
      const userInfo = {
        id,
        groupMgrId,
        dealerId,
        name: nickName,
        type,
        status,
        mobile,
        avatarImg: img,
        registerTime,
        gmName: gmName || '',
        dealerName,
        token,
        money: isNaN(Number(money)) ? 0 : Number(money),
        number,
        unionId,
        isFirstWatchReward,
        isAttendClassPhoneVerify:Number(dealerConfig?.isAttendClassPhoneVerify),
        isRegistrationPhoneVerify:Number(dealerConfig?.isRegistrationPhoneVerify),
        isExamine:dealerConfig?.isExamine
      }
      userStore.setUserInfo(userInfo)
      traceInstance?.setConfig({
        uin: resp.id
      });
      return resp
    }
    else {
      throw new Error('no token return')
    }
  }
  catch (e) {
    throw new Error(`${e}`)
  }
}

