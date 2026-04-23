<!--
 * @module components/room/RoomStatusPopup
 * @description 直播间状态弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 显示直播间的各种状态提示，包括：
 * - 加载中：直播间初始化中
 * - 错误：加载失败、网络错误等
 * - 未开始：直播未开始
 * - 已结束：直播已结束
 * - 被踢出：用户被踢出直播间
 *
 * @props
 * 无直接 props，通过 useLiveRoomPageContext 获取状态
 *
 * @emits
 * 无直接 emits，通过内部逻辑处理
 *
 * @features
 * - 双版本支持：新版（JPopupNoticeNew）和旧版（JPopupNotice）
 * - 重试机制：加载失败时提供"重新加载"按钮
 * - 角色判断：根据用户角色显示不同提示
 * - 跳转功能：支持跳转到其他页面（如登录页）
 *
 * @example
 * ```vue
 * <RoomStatusPopup />
 * ```
 -->
<template>
  <JPopupNoticeNew
    v-if="showNewStatusPopup"
    :show="showNewStatusPopup"
    :type="statusPopupType"
    :is-can-close="false"
    :title="statusPopupTitle"
    :content="statusPopupContent"
    sub-content=""
    :main-header="statusPopupMainHeader"
    :link-info="statusPopupLinkInfo"
    :is-show-mgr-info="statusPopupShowMgrInfo"
  />

  <JPopupNotice
    v-else-if="showLegacyStatusPopup"
    :show="showLegacyStatusPopup"
    :type="statusPopupType"
    :is-can-close="false"
    :title="statusPopupTitle"
    :content="statusPopupContent"
    sub-content=""
  >
    <template v-if="isInitError" #btn>
      <view class="error-actions">
        <view class="back-home-btn" @tap="navigateBackHome">返回首页</view>
        <view class="retry-btn" @tap="retryRoom">重新加载</view>
      </view>
    </template>
  </JPopupNotice>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import JPopupNotice from '@/subPackages/JTLive/components/popup/JPopupNotice/index.vue'
import JPopupNoticeNew from '@/subPackages/JTLive/components/popup/JPopupNoticeNew/index.vue'
import { JPopupNoticeTypeEnum } from '@/subPackages/JTLive/components/popup/JPopupNotice/type'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { CourseStatusEnum } from '@/subPackages/JTLive/types/course'
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role'

const pageContext = useLiveRoomPageContext()
const userStore = useUserStoreWithoutSetup()

const {
  initStatus,
  errorMessage,
  businessMessage,
  courseStatus,
  isCourseEnded,
  liveCourseDetailReactive,
  showStatusView,
  statusTitle,
  handleRetry: retryRoom,
} = pageContext

const popupManagerName = computed(() => {
  return String(liveCourseDetailReactive.gmName || userStore.userInfo?.gmName || '')
})

const statusPopupConfig = computed(() => {
  if (initStatus.value === 'error') {
    return {
      useNewPopup: false,
      type: JPopupNoticeTypeEnum.primary,
      title: '直播间加载失败',
      content: errorMessage.value || '请稍后重试',
    }
  }

  if (isCourseEnded.value) {
    return {
      useNewPopup: true,
      type: JPopupNoticeTypeEnum.primary,
      title: '直播已结束',
      content: '',
    }
  }

  switch (courseStatus.value) {
    case CourseStatusEnum.FECountDown:
    case CourseStatusEnum.courseNotStreaming:
      return {
        useNewPopup: true,
        type: JPopupNoticeTypeEnum.primary,
        title: '当前课程暂未开始',
        content: '',
      }
    case CourseStatusEnum.notAvaiable:
      return {
        useNewPopup: true,
        type: JPopupNoticeTypeEnum.primary,
        title: '您当前无权访问此页面',
        content: '请您联系客服申请',
      }
    case CourseStatusEnum.closeRegister:
      return {
        useNewPopup: true,
        type: JPopupNoticeTypeEnum.primary,
        title: '会员注册通道已关闭，请联系相关管理人员',
        content: '',
      }
    case CourseStatusEnum.kickoff:
      return {
        useNewPopup: true,
        type: JPopupNoticeTypeEnum.primary,
        title: '您已被踢出当前直播间，请联系系统人员解除限制',
        content: popupManagerName.value ? `请联系客服[ ${popupManagerName.value} ]解除限制!` : '',
      }
    case CourseStatusEnum.block:
      return {
        useNewPopup: true,
        type: JPopupNoticeTypeEnum.primary,
        title: `您已被关进小黑屋，${popupManagerName.value ? '请联系客服' : '请联系后台'}解除限制`,
        content: popupManagerName.value ? `请联系客服[ ${popupManagerName.value} ]解除限制!` : '',
      }
    case CourseStatusEnum.noAuth:
      return {
        useNewPopup: true,
        type: JPopupNoticeTypeEnum.noAuth,
        title: Number(userStore.userInfo?.type) === RoleTypeEnum.Admin
          ? '当前归属经销商被禁用'
          : Number(userStore.userInfo?.type) === RoleTypeEnum.Dealer
            ? '当前您已被禁用'
            : '您当前无权访问此页面',
        content: '',
      }
    case CourseStatusEnum.notConfirm:
      return {
        useNewPopup: true,
        type: JPopupNoticeTypeEnum.notConfirm,
        title: '已提交申请，请联系客服',
        content: '',
      }
    case CourseStatusEnum.expriration:
      return {
        useNewPopup: false,
        type: JPopupNoticeTypeEnum.expired,
        title: '当前链接已过期',
        content: '请查看客服最新发布!',
      }
    case CourseStatusEnum.FEExpriration:
    case CourseStatusEnum.linkFail:
      return {
        useNewPopup: false,
        type: JPopupNoticeTypeEnum.expired,
        title: '直播链接已过期',
        content: liveCourseDetailReactive.linkExpireDate
          ? `当前链接有效期到\n${liveCourseDetailReactive.linkExpireDate}\n请联系客服`
          : businessMessage.value || statusTitle.value,
      }
    case CourseStatusEnum.notMember:
      return {
        useNewPopup: false,
        type: JPopupNoticeTypeEnum.notMember,
        title: '您当前无权访问此页面哦',
        content: '请您联系客服申请!',
      }
    case CourseStatusEnum.groupMgrDeleted:
      return {
        useNewPopup: false,
        type: JPopupNoticeTypeEnum.groupMgrDeleted,
        title: '已下架',
        content: '请联系客服!',
      }
    default:
      return {
        useNewPopup: true,
        type: JPopupNoticeTypeEnum.primary,
        title: statusTitle.value,
        content: businessMessage.value || statusTitle.value,
      }
  }
})

const isInitSettled = computed(() => {
  return initStatus.value === 'success' || initStatus.value === 'error'
})

const showNewStatusPopup = computed(() => {
  if (!isInitSettled.value) {
    return false
  }

  if (initStatus.value === 'error') {
    return false
  }

  // 未开始状态由 LiveRoomContent 倒计时覆盖层处理，不弹弹窗
  const status = courseStatus.value
  if (status === CourseStatusEnum.FECountDown || status === CourseStatusEnum.courseNotStreaming) {
    return false
  }

  return showStatusView.value && statusPopupConfig.value.useNewPopup
})

const showLegacyStatusPopup = computed(() => {
  if (!isInitSettled.value) {
    return false
  }

  if (initStatus.value === 'error') {
    return true
  }

  // 未开始状态由 LiveRoomContent 倒计时覆盖层处理，不弹弹窗
  const status = courseStatus.value
  if (status === CourseStatusEnum.FECountDown || status === CourseStatusEnum.courseNotStreaming) {
    return false
  }

  return showStatusView.value && !statusPopupConfig.value.useNewPopup
})

const isInitError = computed(() => initStatus.value === 'error')

/** 返回首页（tabBar 页面，使用 switchTab） */
function navigateBackHome() {
  uni.switchTab({ url: '/pages/Home/index' })
}
const statusPopupType = computed(() => statusPopupConfig.value.type)
const statusPopupTitle = computed(() => statusPopupConfig.value.title)
const statusPopupContent = computed(() => statusPopupConfig.value.content)
const statusPopupMainHeader = computed(() => liveCourseDetailReactive.title || '直播间')
const statusPopupLinkInfo = computed(() => ({
  linkBelongMgrName: popupManagerName.value,
}))
const statusPopupShowMgrInfo = computed(() => !!popupManagerName.value)
</script>

<style scoped lang="scss">
.error-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
}

.retry-btn {
  width: 220rpx;
  height: 76rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 28rpx;
  font-weight: 600;
  background: linear-gradient(90deg, #ff7f50 0%, #ff335f 100%);
  box-shadow: 0 8rpx 24rpx rgba(255, 51, 95, 0.3);
}

.back-home-btn {
  width: 220rpx;
  height: 76rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  font-size: 28rpx;
  font-weight: 600;
  background: #f5f5f5;
}
</style>
