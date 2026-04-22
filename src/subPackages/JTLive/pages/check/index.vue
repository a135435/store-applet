<!--
  JTLive 直播入口中转页（重构版）

  @description
  负责把短链/scene/state 登录链路和直播页解耦，统一处理：
  1. 入口 state 解析（短链 → 实际 state → 水合 officialState）
  2. Token 获取（商城 Token → 社群 Token，全部原生 API，不依赖 WebView）
  3. 会员区域限制检查
  4. 跳转到目标页面（JTLive 原生直播 / Demo 录播 / 用户中心）

  @version 2.0.0
  @date 2026-04-16
-->
<template>
  <View
    class="onboarding-wrapper"
    :style="{ background: '#fff' }"
  >
    <van-loading vertical>
      <p style="word-break: break-all;">
        {{ errorInfoRef }}
      </p>
    </van-loading>
  </View>
</template>

<script setup lang="ts">
import { onLoad } from "@dcloudio/uni-app"
import { useUserStoreWithoutSetup } from "@/stores/S/user"
import { switchTab, navigateTo } from "@/routes/utils/navigateUtils"
import { RouteName } from "@/routes/enums/routeNameEnum"
import { getOfficialState } from "@/services/api/S"
import { getUserIpInfo } from "@/services/api/S/system"
import { checkMemberLoginBan } from "@/utils/S/memberLoginBanUtils"
import { useJTLiveLogin } from "@/subPackages/JTLive/hooks/useJTLiveLogin"
import { RoleTypeEnum } from "@/subPackages/JTLive/types/role"
import { isShortLinkState, isWebCourseState } from "@/utils/JTLive/state"
import { DPScene } from "@/services/api/S/dp"

const {
  ensureCommunityToken,
  handleAfterLogin,
  sgLogin,
  isShowCourseDetailRef,
  errorInfoRef,
} = useJTLiveLogin()

const userStore = useUserStoreWithoutSetup()

// 将内部 errorInfoRef 暴露给模板
errorInfoRef.value = "正在加载中..."

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------

onLoad(async (options: any) => {
  console.log("[JTLiveCheck] 页面加载，参数:", options)

  try {
    // ── Step 1: 解析入口 state ──
    const entryState = extractEntryState(options)
    await resolveEntryState(entryState, options)

    // sgLogin 可能已处理跳转（短链登录时设置了 isShowCourseDetailRef=false）
    if (!isShowCourseDetailRef.value) {
      console.log("[JTLiveCheck] sgLogin 已处理跳转，停止后续流程")
      return
    }

    // ── Step 2: 确保社群 Token 有效 ──
    await ensureCommunityToken(entryState)

    // ── Step 3: 会员区域限制检查 ──
    // await ensureMemberCanAccess()

    // ── Step 4: 跳转到目标页面 ──
    await redirectToTarget(options)
  } catch (error) {
    handleError(error)
  }
})

// ---------------------------------------------------------------------------
// Step 1: 解析入口 state
// ---------------------------------------------------------------------------

/**
 * 提取入口 state（优先级：options.state > options.scene > miniProgramState）
 */
function extractEntryState(options: any): string {
  return options?.state
    ? String(options.state)
    : options?.scene
      ? String(options.scene)
      : userStore.miniProgramState || ""
}

/**
 * 根据入口 state 类型分发处理
 */
async function resolveEntryState(entryState: string, options: any) {
  if (!entryState) return

  userStore.setMiniProgramState(entryState)

  // 短链 state（sg_/QrLink_）→ 需要解析实际 state + 登录
  if (isShortLinkState(entryState)) {
    await sgLogin(entryState)
    return
  }

  // 录播/Web 课程 state → 直接水合 officialState，后续走统一 Token 流程
  await hydrateOfficialState(entryState)
  isShowCourseDetailRef.value = true
}

/**
 * 水合 officialState（录播/Web 课程场景）
 */
async function hydrateOfficialState(state: string) {
  const current: any = userStore.officialState || {}
  const currentState = current?.state ? String(current.state) : ""
  const currentAppId = current?.appId ? String(current.appId).trim() : ""

  // 已有匹配的 officialState，跳过
  if (currentState === state && currentAppId) return

  const stateResp: any = await getOfficialState(state)
  if (!stateResp || typeof stateResp !== "object") {
    throw new Error("课程已过期，请重新进入")
  }

  const {
    id,
    wxappid,
    wxappImg,
    name,
    corpId,
    agentId,
    qwId,
    gmName,
    courseDto,
    dealerId,
    gmId,
    gmImg,
    isShowMgrInfo,
    scene,
  } = stateResp

  userStore.setOfficialState({
    ...current,
    id,
    appId: String(wxappid || "").trim(),
    wxappImg,
    name,
    corpId,
    agentId,
    qwId,
    gmName,
    courseDto,
    dealerId,
    gmId,
    gmImg,
    isShowMgrInfo,
    scene: scene ?? current.scene ?? DPScene.Course,
    state,
  } as any)
  userStore.setCourseState(state)
}

// ---------------------------------------------------------------------------
// Step 3: 会员区域限制检查
// ---------------------------------------------------------------------------

/**
 * 检查会员是否有权限观看（IP 限制）
 */
async function ensureMemberCanAccess() {
  if (userStore.userInfo?.type !== RoleTypeEnum.Member) return

  try {
    const ipInfo = await getUserIpInfo()
    const isBanned = await checkMemberLoginBan(userStore.userInfo, ipInfo, true)
    if (isBanned) {
      throw new Error("当前区域暂不支持观看该直播")
    }
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "当前区域暂不支持观看该直播"
    ) {
      throw error
    }
    console.warn("[JTLiveCheck] 登录禁用校验失败，按允许进入处理:", error)
  }
}

// ---------------------------------------------------------------------------
// Step 4: 跳转到目标页面
// ---------------------------------------------------------------------------

/**
 * 登录完成后的统一跳转出口
 */
async function redirectToTarget(options: any) {
  // 跳转到用户中心
  if (options?.userColumn === "true") {
    await switchTab({ url: RouteName.User })
    return
  }

  // 短链课程 → handleAfterLogin 处理（含 playType 判断、权限检查、参数解析）
  const entryState = extractEntryState(options)
  if (!isWebCourseState(entryState)) {
    await handleAfterLogin()
    return
  }

  // Web 课程 state：根据 playType 决定跳转目标
  const courseDto = userStore.officialState?.courseDto || {}
  if (courseDto.playType === 1) {
    // 直播 → 原生 JTLive
    await navigateTo({
      url: RouteName.JTLive,
      props: { state: entryState },
    })
  } else {
    // 录播/伪直播 → Demo 课程详情页
    await navigateTo({ url: RouteName.Demo })
  }
}

// ---------------------------------------------------------------------------
// 错误处理
// ---------------------------------------------------------------------------

function handleError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  console.error("[JTLiveCheck] 错误:", message)

  errorInfoRef.value = message
  uni.showToast({ title: message, icon: "none", duration: 3000 })
}
</script>

<style lang="less" scoped>
.onboarding-wrapper {
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  height: 100vh;
  width: 100vw;
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
