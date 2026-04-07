/**
 * 权限控制 Hook
 *
 * @description
 * JTLive 页面侧的轻量权限判断。
 * 这里不重新维护一套用户源，只读取 S 端用户信息，并按直播业务口径输出权限结论。
 *
 * @version 1.0.0
 * @date 2026-04-02
 */

import { computed } from 'vue'
import { RoleTypeEnum } from '../types/role'
import { useUserStoreWithoutSetup } from '@/stores/S/user'

/**
 * 权限控制 Hook
 *
 * @description
 * 提供直播页展示和互动所需的基础权限判断，包括：
 * - 当前身份归类
 * - 观看权限
 * - 发言 / 管理权限
 */
export function usePermission() {
  const userStore = useUserStoreWithoutSetup()

  /**
   * 当前用户类型
   */
  const userType = computed(() => {
    return Number(userStore.userInfo?.type || RoleTypeEnum.Member)
  })

  /**
   * 是否为会员
   */
  const isMember = computed(() => {
    return userType.value === RoleTypeEnum.Member
  })

  /**
   * 是否为管理员（助教）
   */
  const isAdmin = computed(() => {
    return userType.value === RoleTypeEnum.StreamMgr
  })

  /**
   * 是否为经销商
   */
  const isDealer = computed(() => {
    return userType.value === RoleTypeEnum.Dealer
  })

  /**
   * 是否为主播
   */
  const isStreamer = computed(() => {
    return userType.value === RoleTypeEnum.Streamer
  })

  /**
   * 是否为游客
   */
  const isGuest = computed(() => {
    return !userStore.userInfo || !userStore.userInfo.id
  })

  /**
   * 是否已登录
   */
  const isLoggedIn = computed(() => {
    return !!userStore.userInfo && !!userStore.userInfo.id
  })

  /**
   * 是否可以发言
   * @description
   * 按当前直播业务口径，会员、助教、经销商、主播都允许发送评论。
   */
  const canSpeak = computed(() => {
    return isMember.value || isAdmin.value || isDealer.value || isStreamer.value
  })

  /**
   * 是否可以管理评论
   * @description 只有管理员和主播可以管理评论
   */
  const canManageComment = computed(() => {
    return isAdmin.value || isStreamer.value
  })

  /**
   * 是否可以踢人
   * @description 只有管理员和主播可以踢人
   */
  const canKickUser = computed(() => {
    return isAdmin.value || isStreamer.value
  })

  /**
   * 是否可以禁言
   * @description 只有管理员和主播可以禁言
   */
  const canMuteUser = computed(() => {
    return isAdmin.value || isStreamer.value
  })

  /**
   * 检查是否有观看权限
   * @param permission 直播权限设置：0=公开，1=会员
   *
   * @description
   * 文档口径里经销商视同可观看角色，因此会员场也允许 dealer 进入。
   */
  function hasViewPermission(permission?: 0 | 1): boolean {
    // 公开直播，所有人都可以观看
    if (permission === 0 || permission === undefined) {
      return true
    }

    // 会员直播，会员、管理员、经销商、主播可以观看
    if (permission === 1) {
      return isMember.value || isAdmin.value || isDealer.value || isStreamer.value
    }

    return false
  }

  /**
   * 检查是否可以参与互动
   * @param isMuted 是否被禁言
   *
   * @description
   * 页面常用在评论输入框和互动按钮显隐控制。
   */
  function canInteract(isMuted: boolean): boolean {
    return isLoggedIn.value && canSpeak.value && !isMuted
  }

  return {
    // 状态
    userType,
    isMember,
    isAdmin,
    isDealer,
    isStreamer,
    isGuest,
    isLoggedIn,

    // 权限判断
    canSpeak,
    canManageComment,
    canKickUser,
    canMuteUser,

    // 方法
    hasViewPermission,
    canInteract,
  }
}
