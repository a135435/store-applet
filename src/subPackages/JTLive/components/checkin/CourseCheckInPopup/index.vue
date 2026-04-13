<!--
 * @module components/checkin/CourseCheckInPopup
 * @description 课程签到弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间签到弹窗，支持随机签到和场控推送签到两种模式。
 * 用户点击签到按钮后上报签到状态，签到成功后自动关闭。
 *
 * @features
 * - 倒计时关闭：超时自动关闭弹窗
 * - 签到成功：成功后显示成功状态并自动关闭
 * - 场控签到统计：显示奖励积分、参与人数、签到成功数
 * - 签到曝光上报：弹窗显示时上报曝光事件
 * - 答题关联：提示签到对答题资格的影响
 *
 * @props
 * - popupShow: 是否显示弹窗（从页面上下文获取）
 * - activeCheckInId: 当前签到活动ID（场控签到）
 * - countdownSeconds: 签到倒计时秒数
 *-->
<template>
  <van-popup
    :show="popupShow"
    round
    position="center"
    :close-on-click-overlay="false"
    custom-style="background: transparent;"
    @close="closePopup"
  >
    <view class="check-in-popup">
      <view v-if="loading" class="check-in-popup__loading">
        <van-loading color="#ff7a3d" />
      </view>

      <view v-if="!isSuccess" class="check-in-popup__content">
        <view class="check-in-popup__title">学习签到</view>
        <view class="check-in-popup__desc">错过本次签到，可能导致当前直播无法答题</view>
        <view v-if="showSocketCheckInStats" class="check-in-popup__stats">
          <view class="check-in-popup__stat">
            <view class="check-in-popup__stat-value">{{ checkInRewardPoints }}</view>
            <view class="check-in-popup__stat-label">奖励积分</view>
          </view>
          <view class="check-in-popup__stat">
            <view class="check-in-popup__stat-value">{{ checkInParticipantsCount }}</view>
            <view class="check-in-popup__stat-label">已参与</view>
          </view>
          <view class="check-in-popup__stat">
            <view class="check-in-popup__stat-value">{{ checkInSuccessCount }}</view>
            <view class="check-in-popup__stat-label">签到成功</view>
          </view>
        </view>
        <view class="check-in-popup__time">
          <view class="check-in-popup__time-unit">{{ countDownText.minutes }}</view>
          <text>:</text>
          <view class="check-in-popup__time-unit">{{ countDownText.seconds }}</view>
        </view>
        <view
          class="check-in-popup__button"
          :class="{ 'is-disabled': loading }"
          @tap="handleConfirm"
        >
          立即签到
        </view>
      </view>

      <view v-else class="check-in-popup__success">
        <view class="check-in-popup__title">签到成功</view>
        <view class="check-in-popup__desc">继续观看并完成后续签到，即可恢复答题资格</view>
        <view class="check-in-popup__button check-in-popup__button--success" @tap="closePopup">
          关闭
        </view>
      </view>
    </view>
  </van-popup>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CourseSignInTypeEnum, courseSignInWithCheckInId } from '@/services/api/S/stream'
import { TimerNamespace } from '@/subPackages/JTLive/core/utils'
import { useRegisteredCountdown } from '@/subPackages/JTLive/hooks/useRegisteredCountdown'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'

const pageContext = useLiveRoomPageContext()

const popupShow = computed(() => pageContext.showCheckInPopup.value)
const activeCheckInId = computed(() => String(pageContext.activeCheckInId.value || '').trim())
const courseId = computed(() => pageContext.liveCourseDetailReactive.id)
const countdownSeconds = computed(() => {
  return Math.max(1, Math.floor(Number(pageContext.checkInCountdownSeconds.value || 60)))
})
const checkInRewardPoints = computed(() => Number(pageContext.checkInRewardPoints.value || 0))
const checkInParticipantsCount = computed(() => Number(pageContext.checkInParticipantsCount.value || 0))
const checkInSuccessCount = computed(() => Number(pageContext.checkInSuccessCount.value || 0))
const showSocketCheckInStats = computed(() => !!activeCheckInId.value)

const countDown = ref(60)
const loading = ref(false)
const isSuccess = ref(false)
const {
  startCountdown,
  stopCountdown,
  setRegisteredTimeout,
  clearRegisteredTimeout,
} = useRegisteredCountdown({
  namespace: TimerNamespace.UI,
  label: 'CourseCheckInPopup',
})

const countDownText = computed(() => {
  return {
    minutes: Math.floor(countDown.value / 60).toString().padStart(2, '0'),
    seconds: (countDown.value % 60).toString().padStart(2, '0'),
  }
})

function stopTimer() {
  stopCountdown()
  clearRegisteredTimeout('success-close')
}

function startTimer() {
  stopTimer()
  countDown.value = countdownSeconds.value
  startCountdown({
    seconds: countdownSeconds.value,
    onTick: (remainingSeconds) => {
      countDown.value = remainingSeconds
    },
    onFinished: () => {
      closePopup()
    },
  })
}

function resetPopupState() {
  stopTimer()
  countDown.value = 60
  loading.value = false
  isSuccess.value = false
}

function closePopup() {
  stopTimer()
  pageContext.handleCheckInPopupVisibleChange(false)
}

async function reportPopupExposure() {
  if (!courseId.value) {
    return
  }

  try {
    await courseSignInWithCheckInId(
      courseId.value,
      CourseSignInTypeEnum.signInPopup,
      activeCheckInId.value || undefined,
    )
  }
  catch (error) {
    console.warn('[CourseCheckInPopup] 签到弹窗曝光上报失败:', error)
  }
}

async function handleConfirm() {
  if (!courseId.value || loading.value) {
    return
  }

  loading.value = true
  stopTimer()

  try {
    await courseSignInWithCheckInId(
      courseId.value,
      CourseSignInTypeEnum.successSignIn,
      activeCheckInId.value || undefined,
    )
    pageContext.handleCheckInSuccess()
    isSuccess.value = true

    setRegisteredTimeout(
      'success-close',
      () => {
        closePopup()
      },
      1500,
    )
  }
  catch (error) {
    closePopup()
    uni.showToast({
      title: error instanceof Error ? error.message : '签到失败',
      icon: 'none',
    })
  }
  finally {
    loading.value = false
  }
}

watch(
  popupShow,
  async (visible) => {
    resetPopupState()
    if (!visible) {
      return
    }

    startTimer()
    await reportPopupExposure()
  },
  { immediate: true },
)
</script>

<style scoped lang="scss">
.check-in-popup {
  width: 640rpx;
  min-height: 620rpx;
  padding: 56rpx 48rpx;
  box-sizing: border-box;
  border-radius: 40rpx;
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(circle at top, rgba(255, 255, 255, 0.32), transparent 38%),
    linear-gradient(180deg, #fff9ec 0%, #ffe6bd 100%);
}

.check-in-popup__loading {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.72);
}

.check-in-popup__content,
.check-in-popup__success {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.check-in-popup__title {
  color: #f96b46;
  font-size: 48rpx;
  font-weight: 700;
}

.check-in-popup__desc {
  margin-top: 24rpx;
  color: #7d5a3c;
  font-size: 26rpx;
  line-height: 1.6;
  text-align: center;
}

.check-in-popup__stats {
  width: 100%;
  margin-top: 28rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16rpx;
}

.check-in-popup__stat {
  padding: 20rpx 12rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.72);
  text-align: center;
}

.check-in-popup__stat-value {
  color: #f96b46;
  font-size: 32rpx;
  font-weight: 700;
}

.check-in-popup__stat-label {
  margin-top: 8rpx;
  color: #7d5a3c;
  font-size: 22rpx;
}

.check-in-popup__time {
  margin-top: 52rpx;
  display: flex;
  align-items: center;
  gap: 16rpx;
  color: #f96b46;
  font-size: 88rpx;
  font-weight: 700;
}

.check-in-popup__time-unit {
  width: 148rpx;
  height: 156rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.72);
  box-shadow: inset 0 0 0 2rpx rgba(249, 107, 70, 0.08);
}

.check-in-popup__button {
  width: 100%;
  height: 92rpx;
  margin-top: 72rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(133deg, #ffad29 0%, #f96b46 100%);
  color: #fff;
  font-size: 32rpx;
  font-weight: 600;
}

.check-in-popup__button--success {
  margin-top: 112rpx;
}

.check-in-popup__button.is-disabled {
  opacity: 0.6;
}
</style>
