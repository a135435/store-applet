/**
 * S平台(社群) Token 管理模块
 *
 * 核心设计：社群 Token 依赖 商城 Token 作为中间凭证
 *
 * 链路：wx.login(code) → accountLogin → 商城Token → getMallUserInfo({token:商城token}) → 社群Token
 *
 * 使用场景：
 * 1. 登录时：Check.vue / useSgLogin 调用 refreshSgToken()
 * 2. 401刷新时：request/index.ts 的 handleTokenExpired 调用 refreshSgToken()
 */

import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { getLoginCode } from "@/utils/wxSdkUtils/account";
import { accountLogin } from "@/services/api/account";
import { getMallUserInfo, getIsOpenMallAuth } from "@/services/api/S/account";
import { afterLogin } from "./accountUtils";
import { isEmpty } from "@/utils/isUtils";
import { DPScene } from "@/services/api/S/dp";
import { retryOn429 } from "@/utils/retryOn429";

/**
 * 401 静默刷新链路的 429 重试次数。
 *
 * 与 useSgLogin（Check 页登录）不同：此处用户通常已在直播间/商城页，
 * 弹倒计时遮罩会打断当前操作，因此只静默重试，不传 countdownSeconds/loadingText。
 */
const SILENT_429_MAX_RETRIES = 5

/** 带超时的 Promise 包装 */
function withTimeout<T>(promise: Promise<T>, ms: number, msg: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(msg)), ms))
  ]);
}

const delay = (ms: number) => new Promise(r => setTimeout(r, ms));

// ============================================================
// 第一层：确保商城 Token 可用
// ============================================================

/**
 * 获取/刷新商城 Token
 *
 * 流程：
 * 1. 检查商城 store 中是否已有有效 token（有用户id视为有效）
 * 2. 若无 → wx.login() 获取 code → accountLogin 换取新商城 token
 * 3. 写入商城用户 store
 *
 * @param retryCount 内部重试计数，外部无需传
 * @returns 商城 token 字符串
 * @throws 无用户id、code获取失败、登录接口报错等
 */
export async function ensureMallToken(retryCount = 0): Promise<string> {
  console.log('[SgTokenManager] ensureMallToken 开始 | retryCount=', retryCount);

  const storeUserInfo = useUserInfoStoreWithoutSetup();

  try {
    console.log('[SgTokenManager] 正在获取微信登录 code...');
    const loginCode = await withTimeout(getLoginCode(), 10000, '获取微信登录码超时');

    console.log('[SgTokenManager] 正在调用 accountLogin...');
    const userInfo: any = await retryOn429(
      () => withTimeout(
        accountLogin({ code: loginCode, sharingType: 1 }),
        10000,
        '商城登录接口超时'
      ),
      { maxRetries: SILENT_429_MAX_RETRIES }
    );

    if (!userInfo?.token) {
      throw new Error('accountLogin 返回无 token');
    }

    // 写入商城 store
    storeUserInfo.setUserInfo(userInfo);
    if (userInfo.encryptUnionId) {
      storeUserInfo.setUnionId(userInfo.encryptUnionId);
    }
    storeUserInfo.setToken(userInfo.token);

    console.log(`[SgTokenManager] 商城 token 获取成功 | userId=${userInfo.id}`);
    return userInfo.token;

  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[SgTokenManager] 商城 token 获取失败 | retryCount=${retryCount} | error=`, error);

    // 证书错误或微信登录异常 → 重试一次
    const isRetryable = errorMsg.includes('ERR_CERT_AUTHORITY_INVALID') || errorMsg.includes('微信小程序登录登录出错');
    if (isRetryable && retryCount < 1) {
      console.warn('[SgTokenManager] 检测到可重试错误，1s后重试...');
      await delay(1000);
      return ensureMallToken(retryCount + 1);
    }

    throw error;
  }
}

// ============================================================
// 第二层：用商城 Token 换取 社群 Token
// ============================================================

/**
 * 用商城 Token 向 S 平台接口换取 社群 Token
 *
 * 流程：
 * 1. 检查 S 平台前置条件（miniProgramState、appId）
 * 2. 检查商城授权开关
 * 3. 构造参数调用 getMallUserInfo({ token: mallToken })
 * 4. 调用 afterLogin 写入社群用户 store（含社群 token）
 *
 * @param mallToken 商城 token（若不传则内部自动获取）
 * @returns getMallUserInfo 接口响应
 * @throws 前置条件缺失、授权未开启、接口报错、无社群token返回
 */
export async function exchangeForSgToken(mallToken?: string): Promise<any> {
  console.log('[SgTokenManager] exchangeForSgToken 开始');

  const sUserStore = useUserStoreWithoutSetup();

  // --- 前置条件检查 ---
  const miniProgramState = sUserStore.miniProgramState;
  if (!miniProgramState) {
    throw new Error('[SgTokenManager] miniProgramState 不存在，无法换取社群token');
  }

  const appId = sUserStore.officialState?.appId;
  if (!appId) {
    throw new Error('[SgTokenManager] 公众号 appId 不存在，无法换取社群token');
  }

  // --- 检查商城授权开关 ---
  console.log('[SgTokenManager] 检查商城授权开关...');
  const authResult = await Promise.race([
    getIsOpenMallAuth(),
    new Promise<{ value: string }>(resolve => setTimeout(() => resolve({ value: 'false' }), 10000))
  ]);

  if (!authResult.value || authResult.value === 'false') {
    throw new Error('[SgTokenManager] 商城授权未开启，无法换取社群token');
  }

  // --- 获取商城 Token（若未传入） ---
  const token = mallToken || await ensureMallToken();
  console.log('[SgTokenManager] 商城 token 已就绪，开始换取社群身份...');

  // --- 构造请求参数 ---
  const scene = sUserStore.officialState?.scene;
  const loginParams: Record<string, any> = {
    type: 'wx',
    appId,
    token,
  };

  if (scene == DPScene.Course) {
    loginParams.stateType = 'course';
    loginParams.state = sUserStore.officialState.state;
  } else if (scene == DPScene.MemberSignup) {
    loginParams.stateType = 'link';
    loginParams.state = sUserStore.officialState.state;
  } else if (scene == DPScene.DealerSignup || scene == DPScene.MgrSignup) {
    loginParams.stateType = 'notVerify';
  }

  // --- 调用 S 平台接口换取社群 Token ---
  console.log('[SgTokenManager] 调用 getMallUserInfo...', { appId, scene });
  const resp = await retryOn429(
    () => getMallUserInfo(loginParams as any),
    { maxRetries: SILENT_429_MAX_RETRIES }
  );

  if (!resp?.token) {
    throw new Error('[SgTokenManager] getMallUserInfo 返回无社群token');
  }

  // --- 写入社群 Store（afterLogin 内部完成 setToken + setUserInfo）---
  console.log('[SgTokenManager] getMallUserInfo 成功，写入社群 store...');
  await afterLogin(resp);

  console.log(`[SgTokenManager] 社群 token 换取成功 | sgUserId=${resp.id}`);
  return resp;
}

// ============================================================
// 第三层：组合入口（登录 & 401 刷新 通用）
// ============================================================

/**
 * 刷新/获取 社群 Token（完整流程）
 *
 * 组合 ensureMallToken + exchangeForSgToken，供以下场景使用：
 * - 登录流程：Check.vue / useSgLogin 的 sgLogin 完成后的 token 获取
 * - 401 刷新：request/index.ts 的 handleTokenExpired 中 refreshSToken 替代
 *
 * @param existingMallToken 已有的商城 token（可选，传入可跳过 ensureMallToken）
 * @returns getMallUserInfo 响应（含新社群 token 等）
 */
export async function refreshSgToken(existingMallToken?: string): Promise<any> {
  console.log('[SgTokenManager] ===== refreshSgToken 开始 =====');

  try {
    // Step 1: 确保商城 也需要更新，以防商城 token 过期
    let mallToken  = await ensureMallToken();

    // Step 2: 用商城 token 换取社群 token
    const resp = await exchangeForSgToken(mallToken);

    console.log('[SgTokenManager] ===== refreshSgToken 完成 =====');
    return resp;

  } catch (error) {
    console.error('[SgTokenManager] ===== refreshSgToken 失败 =====', error);
    throw error;
  }
}
