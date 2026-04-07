/**
 * @module modules/im/legacy/useMessage
 * @description 消息提示 Hook（JTLive 独立版本）
 * @date 2026-04-02
 * @copyFrom src/hooks/S/useMessage.ts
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
