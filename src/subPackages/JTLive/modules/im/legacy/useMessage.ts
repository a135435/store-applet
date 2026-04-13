/**
 * @module modules/im/legacy/useMessage
 * @description 消息提示 Hook - 封装 uni.showToast 用于直播场景
 * @author JTLive Team
 * @date 2026-04-02
 * @version 1.0.0
 *
 * @description
 * JTLive 独立版本的消息提示 Hook，封装 uni.showToast。
 * 提供统一的消息提示接口，支持多种消息类型。
 *
 * @features
 * - 成功提示：createMessageSuccess
 * - 主要提示：createMessagePrimary
 * - 危险提示：createMessageDanger
 * - 信息提示：createMessageInfo
 * - 错误提示：createMessageError
 * - 警告提示：createMessageWarning
 * - 导出成功：createMessageExportSuccess
 * - 销毁消息：destoryMessage
 *
 * @function useMessages
 * @returns 消息提示方法集合
 *
 * @example
 * ```ts
 * import { useMessages } from '@/subPackages/JTLive/modules/im/legacy/useMessage'
 *
 * const { createMessageSuccess, createMessageError } = useMessages()
 *
 * // 成功提示
 * createMessageSuccess('操作成功')
 *
 * // 错误提示
 * createMessageError('操作失败')
 *
 * // 销毁提示
 * destoryMessage()
 * ```
 */

/**
 * 消息提示 Hook
 * @description 封装 uni.showToast，用于直播场景
 */
export function useMessages() {
  return {
    /**
     * 成功提示
     */
    createMessageSuccess: (props: string) => {
      uni.showToast({
        title: props,
        icon: 'none',
        duration: 1500,
      })
    },

    /**
     * 主要提示
     */
    createMessagePrimary: (props: string) => {
      uni.showToast({
        title: props,
        icon: 'none',
        duration: 1500,
      })
    },

    /**
     * 危险提示
     */
    createMessageDanger: (props: string) => {
      uni.showToast({
        title: props,
        icon: 'none',
        duration: 2000,
      })
    },

    /**
     * 信息提示
     */
    createMessageInfo: (props: string) => {
      uni.showToast({
        title: props,
        icon: 'none',
        duration: 1500,
      })
    },

    /**
     * 错误提示
     */
    createMessageError: (props: string) => {
      uni.showToast({
        title: props,
        icon: 'none',
        duration: 2000,
      })
    },

    /**
     * 警告提示
     */
    createMessageWarning: (props: string) => {
      uni.showToast({
        title: props,
        icon: 'none',
        duration: 2000,
      })
    },

    /**
     * 导出成功提示
     */
    createMessageExportSuccess: (msg: string) => {
      uni.showToast({
        title: msg,
        icon: 'none',
        duration: 1500,
      })
    },

    /**
     * 销毁消息
     */
    destoryMessage: () => {
      uni.hideToast()
    },
  }
}
