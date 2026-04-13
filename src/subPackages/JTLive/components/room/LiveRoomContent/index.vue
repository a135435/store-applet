<!--
 * @module components/room/LiveRoomContent
 * @description 直播间主内容区组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间的核心内容组件，整合：
 * 1. 播放器区域：视频播放器
 * 2. 评论区域：评论列表 + 评论输入框
 * 3. 功能入口：商品、问答、更多
 * 4. 交互弹窗：商品弹窗、问答弹窗、更多面板
 * 5. 状态视图：加载中、错误、直播结束等
 *
 * @features
 * - 响应式布局：自动适应屏幕尺寸
 * - 模块化设计：评论、商品、问答独立组件
 * - 事件驱动：通过事件总线与父组件通信
 * - 状态管理：集成 Pinia Store
 *
 * @slots
 * - default: 默认插槽（预留）
 *
 * @example
 * ```vue
 * <LiveRoomContent
 *   :room-id="currentRoomId"
 *   :init-status="initStatus"
 *   @player-error="handlePlayerError"
 * />
 * ```
 -->
<template>
  <view class="live-room-content">
    <view
      v-if="initStatus === 'idle' || initStatus === 'loading'"
      class="live-room-content__loading-placeholder"
    />

    <view v-else class="course-wrapper stream">
      <view class="room-stage__player">
        <BasePlayer
          :player-id="playerId"
          :src="playbackUrl"
          :player-type="PlayerType.LIVE_PLAYER"
          :autoplay="true"
          :muted="false"
          :controls="false"
          :show-center-play-btn="false"
          :show-play-btn="false"
          :show-fullscreen-btn="false"
          :initial-time="playerInitialTime"
          :enable-progress-gesture="enableProgressGesture"
          object-fit="contain"
          @play="onPlayerPlay"
          @pause="onPlayerPause"
          @waiting="onPlayerWaiting"
          @ended="onPlayerEnded"
          @timeupdate="onPlayerTimeUpdate"
          @error="onPlayerError"
          @statechange="onPlayerStateChange"
          @loadedmetadata="onPlayerLoadedMetadata"
          @canplay="onPlayerCanPlay"
        />
      </view>
      <AnnouncementWidget />

      <template v-if="!showStatusView">
        <view class="content-wrapper">
          <view class="content-main">
            <view
              v-if="showCommentPanel"
              class="comment-area"
              :class="{ 'comment-area--full': !showActionDock }"
            >
              <view class="comment-area__list">
                <CommentList />
              </view>
            </view>
          </view>

          <view
            v-if="showCommentInput || showActionDock"
            class="footer-wrapper"
            :class="{
              'footer-wrapper--actions-only': !showCommentInput,
              'footer-wrapper--keyboard-active': isCommentKeyboardVisible,
            }"
            :style="footerWrapperStyle"
          >
            <view v-if="showCommentInput" class="input-area">
              <view class="input-area__field">
                <CourseCommentInput
                  class="comment-input"
                  :disabled="commentInputDisabled"
                  :max-length="commentMaxLength"
                  :sending="isCommentSending"
                  :send-success-token="commentSendSuccessToken"
                  :disabled-placeholder="commentInputPlaceholder"
                  @sendCourseComment="handleSendComment"
                  @previewStatus="handleCommentPreviewStatus"
                  @keyboardHeightChange="handleCommentKeyboardHeightChange"
                />
              </view>
            </view>

            <view v-if="showActionDock" class="footer-actions">
              <view
                v-if="showProductEntry && productEntryLeft"
                class="feature-entry feature-entry--product"
                @tap="handleOpenStore"
              >
                <image class="feature-entry__product-button" :src="cartIcon" mode="aspectFit" />
                <RecommendGoodsCard class="feature-entry__recommend feature-entry__recommend--left" />
              </view>

              <view
                v-if="showAnswerEntry"
                class="feature-entry feature-entry--answer"
                @tap="handleOpenAnswer"
              >
                <view class="feature-entry__bubble">
                  <image class="feature-entry__icon" :src="answerIcon" mode="aspectFit" />
                </view>
              </view>

              <view
                v-if="showProductEntry && !productEntryLeft"
                class="feature-entry feature-entry--product"
                @tap="handleOpenStore"
              >
                <image class="feature-entry__product-button" :src="cartIcon" mode="aspectFit" />
                <RecommendGoodsCard class="feature-entry__recommend feature-entry__recommend--right" />
              </view>

              <view
                v-if="showMoreDockEntry"
                class="feature-entry feature-entry--more"
                @tap="toggleMorePanel(true)"
              >
                <view class="feature-entry__bubble">
                  <image class="feature-entry__icon" :src="moreIcon" mode="aspectFit" />
                </view>
              </view>

            </view>
          </view>
        </view>

        <GoodsPushPopup />

        <MorePopup
          :show="showMorePanel && showMoreDockEntry"
          :show-share="showShareEntry"
          :show-desc="showDescEntry"
          :show-points="showPointsEntry"
          :show-order="showOrderEntry"
          :desc-label="descLabel"
          :points-label="pointsEntryLabel"
          :order-label="orderEntryLabel"
          @update:show="toggleMorePanel"
          @emitBtn="handleMoreAction"
        />

        <DescPopup
          v-if="showDescPopup"
          :show="showDescPopup"
          :title="descLabel"
          :content="descContent"
          @update:show="showDescPopup = $event"
        />

        <ManagementInformation />
        <StorePopup v-if="shouldRenderStorePopup" />
        <CouponPopup v-if="shouldRenderCouponPopup" />
        <RedPacketPopup v-if="shouldRenderRedPacketPopup" />
        <LotteryPopup v-if="shouldRenderLotteryPopup" />
        <WelfarePopup v-if="shouldRenderWelfarePopup" />
        <PointsNotice v-if="shouldRenderPointsNotice" />
        <JPopupNotice
          v-if="showSystemPopup"
          :show="showSystemPopup"
          :type="JPopupNoticeTypeEnum.primary"
          :is-can-close="true"
          :title="systemPopupTitle"
          :content="systemPopupContent"
          sub-content=""
          @update:show="handleSystemPopupVisibleChange"
        />
        <CourseCheckInPopup v-if="shouldRenderCheckInPopup" />
        <QuestionsPopup v-if="shouldRenderQuestionsPopup" />
        <AnswerResultNotice v-if="shouldRenderAnswerResultNotice" />
        <AnswerRewardPopup v-if="shouldRenderAnswerRewardPopup" />
      </template>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import AnswerResultNotice from '@/subPackages/JTLive/components/answer/AnswerResultNotice/index.vue'
import QuestionsPopup from '@/subPackages/JTLive/components/answer/QuestionsPopup/index.vue'
import CourseCheckInPopup from '@/subPackages/JTLive/components/checkin/CourseCheckInPopup/index.vue'
import CommentList from '@/subPackages/JTLive/components/comment/CommentList/index.vue'
import CourseCommentInput from '@/subPackages/JTLive/components/comment/CourseCommentInput/index.vue'
import CouponPopup from '@/subPackages/JTLive/components/marketing/CouponPopup/index.vue'
import LotteryPopup from '@/subPackages/JTLive/components/marketing/LotteryPopup/index.vue'
import PointsNotice from '@/subPackages/JTLive/components/marketing/PointsNotice/index.vue'
import RedPacketPopup from '@/subPackages/JTLive/components/marketing/RedPacketPopup/index.vue'
import WelfarePopup from '@/subPackages/JTLive/components/marketing/WelfarePopup/index.vue'
import ManagementInformation from '@/subPackages/JTLive/components/management/ManagementInformation/index.vue'
import AnnouncementWidget from '@/subPackages/JTLive/components/player/AnnouncementWidget/index.vue'
import BasePlayer from '@/subPackages/JTLive/components/player/BasePlayer.vue'
import JPopupNotice from '@/subPackages/JTLive/components/popup/JPopupNotice/index.vue'
import { JPopupNoticeTypeEnum } from '@/subPackages/JTLive/components/popup/JPopupNotice/type'
import DescPopup from '@/subPackages/JTLive/components/room/DescPopup/index.vue'
import MorePopup from '@/subPackages/JTLive/components/room/MorePopup/index.vue'
import AnswerRewardPopup from '@/subPackages/JTLive/components/reward/AnswerRewardPopup/index.vue'
import GoodsPushPopup from '@/subPackages/JTLive/components/store/GoodsPushPopup/index.vue'
import RecommendGoodsCard from '@/subPackages/JTLive/components/store/RecommendGoodsCard/index.vue'
import StorePopup from '@/subPackages/JTLive/components/store/StorePopup/index.vue'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { PlayerType } from '@/subPackages/JTLive/modules/player/types'
import answerIcon from '@/static/images/stream/answerIcon.png'
import moreIcon from '@/static/images/stream/more.png'
import cartIcon from '@/static/images/cart/streamCart.png'

const pageContext = useLiveRoomPageContext()

const {
  initStatus,
  playerId,
  playbackUrl,
  playerInitialTime,
  enableProgressGesture,
  showStatusView,
  handlePlay: onPlayerPlay,
  handlePause: onPlayerPause,
  handleWaiting: onPlayerWaiting,
  handleEnded: onPlayerEnded,
  handleTimeUpdate: onPlayerTimeUpdate,
  handleError: onPlayerError,
  handleStateChange: onPlayerStateChange,
  handleLoadedMetadata: onPlayerLoadedMetadata,
  handleCanPlay: onPlayerCanPlay,
} = pageContext

const {
  commentMaxLength,
  commentPlaceholder,
  commentDisabled,
  showCommentPanel,
  showMoreEntry,
  showShareEntry,
  showDescEntry,
  descLabel,
  descContent,
  updateCommentInput,
  handleSendComment: submitComment,
} = pageContext

const {
  showRedPacketEntry,
  showProductEntry,
  productEntryLeft,
  showCouponEntry,
  showLotteryEntry,
  showWelfareEntry,
  showStorePopup,
  showCouponPopup,
  showCouponIssuePopup,
  showRedPacketPopup,
  showRewardEntry,
  showLotteryPopup,
  showWelfarePopup,
  showSystemPopup,
  systemPopupTitle,
  systemPopupContent,
  showPointsEntry,
  showPointsNotice,
  showCheckInPopup,
  showOrderEntry,
  showAnswerEntry,
  showAnswerPopup,
  showAnswerResultPopup,
  showAnswerRewardPopup,
  showRewardPopup,
  openStorePopup,
  openAnswerPopup,
  openPointsPage,
  openOrderPage,
  pointsEntryLabel,
  orderEntryLabel,
  handleSystemPopupVisibleChange,
} = pageContext

const showMorePanel = ref(false)
const showDescPopup = ref(false)
const isCommentPreviewMode = ref(true)
const isCommentSending = ref(false)
const commentSendSuccessToken = ref(0)
const commentKeyboardHeight = ref(0)

function useLazyMount(source: Readonly<Ref<boolean>>) {
  const hasMounted = ref(source.value)

  watch(
    source,
    (value) => {
      if (value) {
        hasMounted.value = true
      }
    },
    { immediate: true },
  )

  return computed(() => hasMounted.value || source.value)
}

const showMoreDockEntry = computed(() => {
  return showMoreEntry.value || showPointsEntry.value || showOrderEntry.value
})
const shouldRenderStorePopup = useLazyMount(showStorePopup)
const shouldRenderCouponPopup = useLazyMount(computed(() => {
  return showCouponEntry.value || showCouponPopup.value || showCouponIssuePopup.value
}))
const shouldRenderRedPacketPopup = useLazyMount(computed(() => {
  return showRedPacketEntry.value
    || showRewardEntry.value
    || showOrderEntry.value
    || showRedPacketPopup.value
    || showRewardPopup.value
}))
const shouldRenderLotteryPopup = useLazyMount(computed(() => {
  return showLotteryEntry.value || showLotteryPopup.value
}))
const shouldRenderWelfarePopup = useLazyMount(computed(() => {
  return showWelfareEntry.value || showWelfarePopup.value
}))
const shouldRenderPointsNotice = useLazyMount(showPointsNotice)
const shouldRenderCheckInPopup = useLazyMount(showCheckInPopup)
const shouldRenderQuestionsPopup = useLazyMount(showAnswerPopup)
const shouldRenderAnswerResultNotice = useLazyMount(showAnswerResultPopup)
const shouldRenderAnswerRewardPopup = useLazyMount(showAnswerRewardPopup)
const showCommentInput = computed(() => !showStatusView.value)

const commentInputDisabled = computed(() => {
  return commentDisabled.value || !showCommentPanel.value
})

const commentInputPlaceholder = computed(() => {
  if (!showCommentPanel.value) {
    return '当前直播间暂未开启评论'
  }

  return commentPlaceholder.value
})

const showUtilityDockRow = computed(() => {
  return showMoreDockEntry.value
})

const showActionDock = computed(() => {
  return showProductEntry.value
    || showAnswerEntry.value
    || showUtilityDockRow.value
})
const isCommentKeyboardVisible = computed(() => commentKeyboardHeight.value > 0)
const footerWrapperStyle = computed(() => {
  const keyboardHeight = Math.max(commentKeyboardHeight.value, 0)

  if (keyboardHeight === 0) {
    return undefined
  }

  // 只抬底部输入区，不让整页跟着键盘重排，避免直播画面被顶上去。
  return {
    paddingBottom: `calc(${keyboardHeight}px + env(safe-area-inset-bottom) + 12px)`,
  }
})

/**
 * 合并多个弹窗状态为单一响应式条件
 * 当任一弹窗/状态视图打开时，重置 UI 状态
 */
const shouldResetUIState = computed(() => {
  return showStatusView.value
    || showStorePopup.value
    || showCouponPopup.value
    || showCouponIssuePopup.value
    || showRedPacketPopup.value
    || showLotteryPopup.value
    || showWelfarePopup.value
    || showSystemPopup.value
    || showPointsNotice.value
    || showCheckInPopup.value
    || showAnswerPopup.value
    || showAnswerResultPopup.value
    || showAnswerRewardPopup.value
    || showRewardPopup.value
})

watch(
  shouldResetUIState,
  (value) => {
    if (!value) {
      return
    }

    isCommentPreviewMode.value = true
    showMorePanel.value = false
    showDescPopup.value = false
    commentKeyboardHeight.value = 0
  },
)

function closeMorePanel() {
  showMorePanel.value = false
}

function runWithMorePanelClosed(action: () => unknown) {
  closeMorePanel()
  action()
}

async function handleSendComment(value: string) {
  const content = value.trim()
  if (!content) {
    return
  }

  updateCommentInput(content)

  if (commentInputDisabled.value || isCommentSending.value) {
    return
  }

  try {
    isCommentSending.value = true
    await submitComment()
    commentSendSuccessToken.value += 1
  }
  catch (error) {
    console.error('[LiveRoomContent] 发送评论失败:', error)
  }
  finally {
    isCommentSending.value = false
  }
}

function handleCommentPreviewStatus(value: boolean) {
  isCommentPreviewMode.value = value

  if (!value) {
    showMorePanel.value = false
    showDescPopup.value = false
  }
}

function handleCommentKeyboardHeightChange(height: number) {
  commentKeyboardHeight.value = Math.max(Number(height || 0), 0)
}

function toggleMorePanel(value: boolean) {
  if (value && !showMoreDockEntry.value) {
    return
  }

  showMorePanel.value = value
}

function handleOpenStore() {
  runWithMorePanelClosed(openStorePopup)
}

function handleOpenAnswer() {
  runWithMorePanelClosed(openAnswerPopup)
}

function handleMoreAction(type: 'share' | 'desc' | 'points' | 'order') {
  switch (type) {
    case 'desc':
      showDescPopup.value = true
      break
    case 'points':
      openPointsPage()
      break
    case 'order':
      openOrderPage()
      break
    default:
      break
  }
}
</script>

<style lang="scss" scoped>
.live-room-content {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: #000;
}

.live-room-content__loading-placeholder {
  width: 100%;
  height: 100%;
}

.course-wrapper {
  position: relative;
  width: 100%;
  height: 100%;

  &.stream {
    overflow: hidden;
  }
}

.room-stage__player {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1;
  transform: translateZ(0);
}

.content-wrapper {
  position: absolute;
  left: 0;
  bottom: 22px;
  z-index: 20;
  width: 100%;
  height: 40%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  color: #fff;
}

.content-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  padding: 0 12px;
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  position: relative;
}

.comment-area {
  flex: 1 1 auto;
  width: calc(100% - 88px);
  max-width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: flex-end;
}

.comment-area--full {
  width: 100%;
}

.comment-area__list {
  display: flex;
  flex: 1 1 auto;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.feature-entry {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.feature-entry__bubble {
  position: relative;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(102, 102, 102, 0.3);
}

.feature-entry__icon {
  position: relative;
  z-index: 1;
  width: 36px;
  height: 36px;
}

.feature-entry__product-button {
  width: 104rpx;
  height: 100rpx;
  flex-shrink: 0;
}

.feature-entry__recommend {
  position: absolute;
  bottom: calc(100% + 10rpx);
  z-index: 2;
}

.feature-entry__recommend--left {
  right: 50%;
  transform: translateX(70%);
}

.feature-entry__recommend--right {
  left: 50%;
  transform: translateX(-70%);
}

.footer-wrapper {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px calc(env(safe-area-inset-bottom) + 12px);
  box-sizing: border-box;
}

.footer-wrapper--keyboard-active {
  padding-bottom: calc(env(safe-area-inset-bottom) + 12px);
}

.footer-wrapper--actions-only {
  justify-content: flex-end;
}

.input-area {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
}

.footer-actions {
  flex-shrink: 0;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.input-area__field {
  flex: 1;
  min-width: 0;
  width: 100%;
  display: flex;
}

.input-area__field :deep(.comment-input) {
  display: block;
  width: 100%;
}

.input-area__field :deep(.input-area.stream) {
  width: 100%;
  min-height: 72rpx;
}

.input-area__field :deep(.course-comment-input-wrapper) {
  min-width: 0;
}
</style>
