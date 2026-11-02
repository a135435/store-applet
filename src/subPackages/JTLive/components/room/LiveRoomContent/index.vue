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
    <view v-if="initStatus === 'idle' || initStatus === 'loading'" class="live-room-content__loading-placeholder" />

    <!-- ✅ 重构：播放器区域始终渲染，状态视图作为覆盖层 -->
    <!-- 这样 playerKey 变化时，BasePlayer / Mp4PlaybackPlayer 都会被正确重建 -->
    <view v-else class="course-wrapper" :class="roomStyleClass">
      <!-- 播放器区域：仅在有播放源时渲染，未开播时 effectivePlaybackUrl 为空，
           避免 live-player 组件创建后触发 play/waiting/error 事件 -->
      <view v-if="effectivePlaybackUrl" class="room-stage__player">
        <!-- ✅ Skyline 兼容：使用 v-if 条件渲染替代 <component :is=""> -->
        <BasePlayer v-if="!isMp4PlaybackSource" :key="playerKey" v-bind="playerProps" @play="onPlayerPlay"
          @pause="onPlayerPause" @waiting="onPlayerWaiting" @ended="onPlayerEnded"
          @timeupdate="onPlayerTimeUpdate" @progress="onPlayerProgress" @error="onPlayerError" @statechange="onPlayerStateChange"
          @loadedmetadata="onPlayerLoadedMetadata" @canplay="onPlayerCanPlay" />
        <Mp4PlaybackPlayer v-else :key="'mp4-' + playerKey" v-bind="playerProps" @play="onPlayerPlay"
          @pause="onPlayerPause" @waiting="onPlayerWaiting" @ended="onPlayerEnded"
          @timeupdate="onPlayerTimeUpdate" @progress="onPlayerProgress" @error="onPlayerError" @statechange="onPlayerStateChange"
          @loadedmetadata="onPlayerLoadedMetadata" @canplay="onPlayerCanPlay" />
      </view>

      <!-- ✅ 播放器错误覆盖层（未开始状态下不显示，避免无播放源时报错） -->
      <!-- ✅ v2.1.0 修改：新增 isActuallyPlaying 和 hasVideoFrame props -->
      <!-- 弹层仅在播放器未真正播放时显示 -->
      <PlayerErrorOverlay v-if="!isNotStarted" :visible="showPlayerErrorOverlay" :mode="playerOverlayMode"
        :message="playerErrorMessage" :is-auto-retrying="isAutoRetrying"
        :show-refresh-button="showPlayerRefreshButton"
        :is-actually-playing="isActuallyPlaying"
        :has-video-frame="hasVideoFrame"
        :has-playback-history="hasPlayerOverlayPlaybackHistory"
        @refresh="handleRefreshPlayer" />

      <!-- 状态视图覆盖层（结束/未开始/无权限等） -->
      <!-- 未开始 + 有倒计时：显示封面 + 倒计时条 -->
      <view v-if="isNotStarted && showCountdown" class="status-view-overlay status-view-overlay--countdown">
        <image v-if="liveCourseDetailReactive.img" class="status-view-cover" :src="liveCourseDetailReactive.img"
          mode="aspectFill" />
        <view class="status-view-content">
          <view class="countdown-bar">
            <text class="countdown-bar__text">直播倒计时: {{ countdownText }}</text>
          </view>
        </view>
      </view>
      <!-- 未开始 + 无倒计时：静态提示 -->
      <view v-else-if="isNotStarted" class="status-view-overlay">
        <image v-if="liveCourseDetailReactive.img" class="status-view-cover" :src="liveCourseDetailReactive.img"
          mode="aspectFill" />
        <view class="status-view-content">
          <text class="status-view-title">直播暂未开始</text>
        </view>
      </view>
      <!-- 其他状态（已结束/无权限等） -->
      <view v-else-if="showStatusView" class="status-view-overlay">
        <view class="status-view-content">
          <text class="status-view-title">{{ statusTitle }}</text>
        </view>
      </view>

      <!--
        顶部信息条：
        - 在线人数与公告统一交给 AnnouncementWidget 处理
        - 有在线人数时，公告自动显示在下一行
        - 无在线人数时，公告占用在线人数原位置
      -->
      <AnnouncementWidget :show-online-badge="shouldShowVirtualNumber && !isNotStarted" :online-count="virtualUserCount" />

      <!-- 直播线路切换（仅直播模式 + 多线路时显示） -->
      <StreamLineSwitch />

      <!-- 未开始状态下隐藏所有底部交互区域（评论、购物车、积分等），仅显示倒计时 -->
      <view v-if="!isNotStarted" class="content-wrapper" :class="{ 'content-wrapper--course': isCourseRoomStyle }">
        <view class="content-main" :class="{ 'content-main--course': isCourseRoomStyle }">
          <view v-if="showCommentPanel" class="comment-area"
            :class="{ 'comment-area--full': !showActionDock || isCourseRoomStyle }">
            <view class="comment-area__list">
              <CommentList />
            </view>
          </view>
        </view>

        <view v-if="showCommentInput || showActionDock" class="footer-wrapper" :class="{
            'footer-wrapper--course': isCourseRoomStyle,
            'footer-wrapper--actions-only': !showCommentInput,
            'footer-wrapper--keyboard-active': isCommentKeyboardVisible,
          }" :style="footerWrapperStyle">
          <view v-if="showCommentInput" class="input-area">
            <view class="input-area__field">
              <CourseCommentInput class="comment-input" :disabled="commentInputDisabled" :max-length="commentMaxLength"
                :sending="isCommentSending" :send-success-token="commentSendSuccessToken"
                :send-interval="commentSendInterval" :disabled-placeholder="commentInputPlaceholder"
                @sendCourseComment="handleSendComment" @previewStatus="handleCommentPreviewStatus"
                @keyboardHeightChange="handleCommentKeyboardHeightChange" />
            </view>
          </view>

          <view v-if="showActionDock" class="footer-actions" :class="{ 'footer-actions--course': isCourseRoomStyle }">
            <view v-if="showProductEntry && productEntryLeft" class="feature-entry feature-entry--product"
              @tap="handleOpenStore">
              <image class="feature-entry__product-button" :src="cartIcon" mode="aspectFit" />
            </view>

            <view v-if="showAnswerEntry" class="feature-entry feature-entry--answer"
              :class="{ 'feature-entry--disabled': isAnswerEntryDisabled }" @tap="handleOpenAnswer">
              <view class="feature-entry__bubble">
                <image class="feature-entry__icon" :src="answerIcon" mode="aspectFit" />
              </view>
              <text class="feature-entry__label" :class="{ 'feature-entry__label--disabled': isAnswerEntryDisabled }">
                {{ answerEntryLabel }}
              </text>
            </view>

            <view v-if="showProductEntry && !productEntryLeft" class="feature-entry feature-entry--product"
              @tap="handleOpenStore">
              <image class="feature-entry__product-button" :src="cartIcon" mode="aspectFit" />
            </view>

            <view v-if="showMoreDockEntry" class="feature-entry feature-entry--more" @tap="toggleMorePanel(true)">
              <view class="feature-entry__bubble">
                <image class="feature-entry__icon" :src="moreIcon" mode="aspectFit" />
              </view>
            </view>

          </view>

          <!-- 讲解商品浮窗：以底部操作栏 footer-wrapper 为定位基准，右对齐、紧贴操作栏顶部，不随购物车按钮位置变化 -->
          <RecommendGoodsCard class="recommend-goods-card-float" />
        </view>
      </view>

      <GoodsPushPopup v-if="!isNotStarted" />

      <MorePopup v-if="!isNotStarted" :show="showMorePanel && showMoreDockEntry" :show-share="showShareEntry"
        :show-desc="showDescEntry" :show-activity="showActivityRedPacketEntry" :desc-label="descLabel"
        :activity-label="activityRedPacketEntryLabel" @update:show="toggleMorePanel" @emitBtn="handleMoreAction" />

      <DescPopup v-if="!isNotStarted && showDescPopup" :show="showDescPopup" :title="descLabel" :content="descContent"
        @update:show="showDescPopup = $event" />

      <ManagementInformation />


      <StorePopup v-if="!isNotStarted && shouldRenderStorePopup" />
      <CouponPopup v-if="!isNotStarted && shouldRenderCouponPopup" />
      <RedPacketPopup v-if="!isNotStarted && shouldRenderRedPacketPopup" />
      <LotteryPopup v-if="!isNotStarted && shouldRenderLotteryPopup" />
      <WelfarePopup v-if="!isNotStarted && shouldRenderWelfarePopup" />
      <PointsNotice v-if="!isNotStarted && shouldRenderPointsNotice" />
      <JPopupNotice v-if="!isNotStarted && showSystemPopup" :show="showSystemPopup" :type="JPopupNoticeTypeEnum.primary"
        :is-can-close="true" :title="systemPopupTitle" :content="systemPopupContent" sub-content=""
        @update:show="handleSystemPopupVisibleChange" />
      <!-- 防挂机弹窗：hangUpTips 随弹窗展示，确定后恢复播放与奖励链路 -->
      <HangUpDialog v-if="!isNotStarted" v-model:show="hangUpPopupShow" :tips="hangUpTips"
        @confirm="handleHangUpConfirm" />
      <CourseCheckInPopup v-if="!isNotStarted && shouldRenderCheckInPopup" />
      <QuestionsPopup v-if="!isNotStarted && shouldRenderQuestionsPopup" />
      <AnswerResultNotice v-if="!isNotStarted && shouldRenderAnswerResultNotice" />
      <AnswerRewardPopup v-if="!isNotStarted && shouldRenderAnswerRewardPopup" />
    </view>
  </view>
</template>

<script setup lang="ts">
import type { Ref } from 'vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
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
import Mp4PlaybackPlayer from '@/subPackages/JTLive/components/player/Mp4PlaybackPlayer.vue'
import PlayerErrorOverlay from '@/subPackages/JTLive/components/player/PlayerErrorOverlay.vue'
import StreamLineSwitch from '@/subPackages/JTLive/components/player/StreamLineSwitch/index.vue'
import JPopupNotice from '@/subPackages/JTLive/components/popup/JPopupNotice/index.vue'
import { JPopupNoticeTypeEnum } from '@/subPackages/JTLive/components/popup/JPopupNotice/type'
import DescPopup from '@/subPackages/JTLive/components/room/DescPopup/index.vue'
import MorePopup from '@/subPackages/JTLive/components/room/MorePopup/index.vue'
import AnswerRewardPopup from '@/subPackages/JTLive/components/reward/AnswerRewardPopup/index.vue'
import GoodsPushPopup from '@/subPackages/JTLive/components/store/GoodsPushPopup/index.vue'
import RecommendGoodsCard from '@/subPackages/JTLive/components/store/RecommendGoodsCard/index.vue'
import StorePopup from '@/subPackages/JTLive/components/store/StorePopup/index.vue'
import HangUpDialog from '@/components/HangUpDialog/index.vue'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import { useVirtualNumber } from '@/subPackages/JTLive/hooks/useVirtualNumber'
import { PlayerType } from '@/subPackages/JTLive/modules/player/types'
import { RoomStyleEnum } from '@/subPackages/JTLive/types/course'
import answerIcon from '@/static/images/stream/answerIcon.png'
import moreIcon from '@/static/images/stream/more.png'
import cartIcon from '@/static/images/cart/streamCart.png'

const pageContext = useLiveRoomPageContext()

const {
  initStatus,
  playerId,
  playerKey,
  effectivePlaybackUrl, // ⭐ 新增：带缓存清除参数的播放地址（借鉴 RoomPlayer）
  playbackUrl,
  playerInitialTime,
  playerLoop,
  playerType: resolvedPlayerType, // ✅ 动态播放器类型（使用共享函数）
  isLiveMode, // ✅ 真直播模式判断（使用共享函数）
  shouldConvertFlvToM3u8, // ✅ 是否将 FLV 转 M3U8（协议切换用，透传给 BasePlayer）
  enableProgressGesture,
  showStatusView,
  statusTitle, // ✅ 状态视图标题
  countdownText,
  showCountdown,
  isNotStarted,
  liveSystemVarReactive,
  liveRoomConfigReactive,
  liveCourseDetailReactive,
  courseStatus,
  showPlayerErrorOverlay,
  playerOverlayMode,
  playerErrorMessage,
  isAutoRetrying,
  showPlayerRefreshButton,
  // ✅ v2.0.0 新增：播放状态感知
  isActuallyPlaying,
  hasVideoFrame,
  hasPlayerOverlayPlaybackHistory,
  hasConfirmedPlaybackOnce,
  handlePlay: onPlayerPlay,
  handlePause: onPlayerPause,
  handleWaiting: onPlayerWaiting,
  handleEnded: onPlayerEnded,
  handleTimeUpdate: onPlayerTimeUpdate,
  handleProgress: onPlayerProgress,
  handleError: onPlayerError,
  handleStateChange: onPlayerStateChange,
  handleLoadedMetadata: onPlayerLoadedMetadata,
  handleCanPlay: onPlayerCanPlay,
  handleRefreshPlayer,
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
  // 防挂机活跃交互重置（用户发言视为活跃）
  resetHangUpCheck,
} = pageContext

const {
  showRedPacketEntry,
  showWatchingRewardEntry,
  hasPendingPointReward,
  showActivityRedPacketEntry,
  activityRedPacketEntryLabel,
  showProductEntry,
  productEntryLeft,
  showCouponEntry,
  showLotteryEntry,
  showWelfareEntry,
  showStorePopup,
  showCouponPopup,
  showCouponIssuePopup,
  showRedPacketPopup,
  showOrderEntry,
  showRewardEntry,
  showPointsEntry,
  showLotteryPopup,
  showWelfarePopup,
  showSystemPopup,
  systemPopupTitle,
  systemPopupContent,
  // 防挂机弹窗
  hangUpPopupShow,
  hangUpTips,
  handleHangUpConfirm,
  showPointsNotice,
  showCheckInPopup,
  showAnswerEntry,
  answerEntryLabel,
  showAnswerPopup,
  showAnswerResultPopup,
  showAnswerRewardPopup,
  showRewardPopup,
  openStorePopup,
  openAnswerPopup,
  handleGrabActivityRedPacket,
  handleSystemPopupVisibleChange,
} = pageContext

const showMorePanel = ref(false)
const showDescPopup = ref(false)
const isCommentPreviewMode = ref(true)
const isCommentSending = ref(false)
const commentSendSuccessToken = ref(0)
const commentKeyboardHeight = ref(0)

// 虚拟人数
const {
  randomUserCount: virtualUserCount,
  shouldShow: shouldShowVirtualNumber,
  start: startVirtualNumber,
  stop: stopVirtualNumber,
} = useVirtualNumber(
  () => liveCourseDetailReactive.minVirtualNum,
  () => liveCourseDetailReactive.maxVirtualNum,
)

// 页面展示层直接消费房间配置，避免模板中的硬编码把服务端下发开关覆盖掉。
const isCourseRoomStyle = computed(() => liveRoomConfigReactive.roomStyle === RoomStyleEnum.course)
const roomStyleClass = computed(() => (isCourseRoomStyle.value ? 'course' : 'stream'))
const isVideoPlayer = computed(() => resolvedPlayerType.value === PlayerType.VIDEO)
// ✅ 真直播模式强制自动播放，录播/回放模式后端未明确关闭时默认自动播放
const playerAutoplay = computed(() => {
  if (isLiveMode.value) {
    return true
  }
  // 非真直播模式：autoPlay 未配置(undefined)或为 1 时自动播放，仅明确设为 0 时关闭
  return isVideoPlayer.value ? liveRoomConfigReactive.autoPlay !== 0 : true
})
const playerShowProgress = computed(() => {
  return isVideoPlayer.value && liveRoomConfigReactive.displayProgress === 1
})

const playerEnableProgressGesture = computed(() => {
  return isVideoPlayer.value && enableProgressGesture.value && liveRoomConfigReactive.displayProgress === 1
})

// 组件分流只看“最终播放地址是什么格式”，不再看课程业务语义：
// - 直播回放只要落到 mp4，就交给 Mp4PlaybackPlayer
// - 其它直播链路（含 m3u8 / flv -> m3u8）继续交给 BasePlayer
const isMp4PlaybackSource = computed(() => {
  return /\.mp4(?=([?#]|$))/i.test(effectivePlaybackUrl.value || '')
})

// activePlayerComponent 已移除：Skyline 不支持 <component :is="">，
// 改为模板中 v-if 条件渲染 BasePlayer / Mp4PlaybackPlayer

const playerProps = computed(() => {
  // 两个组件保留尽量一致的 props 形状：
  // 页面层只负责“选择组件 + 传入统一参数”，
  // 不再把直播 / 回放的底层播放细节散落到模板中。
  return {
    playerId: playerId.value,
    src: effectivePlaybackUrl.value,
    playerType: resolvedPlayerType.value,
    autoplay: playerAutoplay.value,
    muted: false,
    controls: false,
    showProgress: playerShowProgress.value,
    loop: playerLoop.value,
    showCenterPlayBtn: false,
    showPlayBtn: false,
    showFullscreenBtn: false,
    initialTime: playerInitialTime.value,
    enableProgressGesture: playerEnableProgressGesture.value,
    objectFit: 'contain' as const,
    // ✅ 透传协议转换判据，避免 BasePlayer 内部二次 normalize 把 flv 转回 m3u8
    forceConvertFlvToM3u8: shouldConvertFlvToM3u8.value,
  }
})
// 入口标签与可答状态保持一致，用户在进入弹窗前就能感知当前限制。
const isAnswerEntryDisabled = computed(() => answerEntryLabel.value !== '考核')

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
  return showMoreEntry.value
})
const shouldRenderStorePopup = useLazyMount(showStorePopup)
const shouldRenderCouponPopup = useLazyMount(computed(() => {
  return showCouponEntry.value || showCouponPopup.value || showCouponIssuePopup.value
}))
const shouldRenderRedPacketPopup = useLazyMount(computed(() => {
  // 红包、积分和订单入口共用侧边悬浮组件，任一入口或弹窗可见时都要挂载。
  return showRedPacketEntry.value
    || showPointsEntry.value
    || showOrderEntry.value
    || showRedPacketPopup.value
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

// 评论发送间隔（秒），0 表示不限制
const commentSendInterval = computed(() => {
  return liveCourseDetailReactive.isCloudStream
    ? liveCourseDetailReactive.cloudStreamSendInterval
    : liveSystemVarReactive.liveCommentSendIntervalTime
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
  // CONTENT_WRAPPER_BOTTOM_OFFSET 抵消 content-wrapper 的 bottom 偏移，使输入框紧贴键盘顶部
  // 注意：此值需与 CSS 中 .content-wrapper 的 bottom 值保持一致
  const CONTENT_WRAPPER_BOTTOM_OFFSET = 22
  return {
    paddingBottom: `${Math.max(keyboardHeight - CONTENT_WRAPPER_BOTTOM_OFFSET, 0)}px`,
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

// 监听初始化状态，启动/停止虚拟人数定时器
watch(
  initStatus,
  (status) => {
    if (status === 'success') {
      startVirtualNumber()
    }
    else {
      stopVirtualNumber()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  stopVirtualNumber()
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

  // 用户主动发言视为活跃交互，重置防挂机计时（弹窗展示中由 hook 内部忽略）
  resetHangUpCheck()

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
    // 发送失败时也收起键盘，避免遮挡直播画面
    uni.hideKeyboard()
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

function handleMoreAction(type: 'share' | 'desc' | 'activity') {
  switch (type) {
    case 'desc':
      showDescPopup.value = true
      break
    case 'activity':
      void handleGrabActivityRedPacket()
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

  &.course {
    overflow: hidden;
  }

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

.content-wrapper--course {
  height: 46%;
}

.content-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  padding: 0 24rpx;
  box-sizing: border-box;
  display: flex;
  align-items: flex-end;
  position: relative;
}

.content-main--course {
  align-items: stretch;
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

.feature-entry--answer {
  flex-direction: column;
}

.feature-entry--disabled {
  opacity: 0.78;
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

.feature-entry__label {
  margin-top: 6px;
  font-size: 12px;
  line-height: 16px;
  color: rgba(255, 255, 255, 0.92);
  text-align: center;
  white-space: nowrap;
}

.feature-entry__label--disabled {
  color: rgba(255, 255, 255, 0.66);
}

.feature-entry__product-button {
  width: 104rpx;
  height: 100rpx;
  flex-shrink: 0;
}

/* 讲解商品浮窗：以底部操作栏 footer-wrapper 为定位基准，右对齐、紧贴操作栏顶部，
   不随购物车按钮左右位置变化，杜绝向屏幕外溢出 */
.recommend-goods-card-float {
  position: absolute;
  right: 24rpx;
  bottom: calc(100% + 10rpx);
  z-index: 3;
}

.footer-wrapper {
  width: 100%;
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px calc(env(safe-area-inset-bottom) + 12px);
  box-sizing: border-box;
}

.footer-wrapper--keyboard-active {
  .footer-actions {
    position: absolute;
    bottom: calc(env(safe-area-inset-bottom) + 12px);
    right: 12px;
  }
}

.footer-wrapper--course {
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
  padding-top: 12px;
  background: linear-gradient(180deg, rgba(8, 12, 24, 0) 0%, rgba(8, 12, 24, 0.62) 28%, rgba(8, 12, 24, 0.9) 100%);

  &.footer-wrapper--keyboard-active {
    .footer-actions {
      position: static;
    }
  }
}

.footer-wrapper--actions-only {
  justify-content: flex-end;
}

.input-area {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  background-color: rgba(0, 0, 0, .4);
  border-radius: 32rpx;
}

.footer-actions {
  flex-shrink: 0;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.footer-actions--course {
  width: 100%;
  justify-content: flex-start;
  flex-wrap: wrap;
  gap: 12px;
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

.course-wrapper.course {
  .feature-entry__bubble {
    background: rgba(255, 255, 255, 0.16);
  }
}

/* ✅ 状态视图覆盖层（结束/未开始/无权限等） */
.status-view-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 15;
}

.status-view-overlay--countdown {
  background-color: rgba(0, 0, 0, 0.6);
}

.status-view-cover {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0.4;
}

.status-view-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40rpx;
  z-index: 1;
}

.status-view-title {
  font-size: 32rpx;
  color: #fff;
  font-weight: 500;
  text-align: center;
  line-height: 1.5;
}

/* 倒计时条：橙渐变背景 */
.countdown-bar {
  background: linear-gradient(90deg, #FF8A00 0%, #FF4D00 100%);
  border-radius: 48rpx;
  padding: 16rpx 32rpx;
}

.countdown-bar__text {
  font-size: 30rpx;
  color: #FFFFFF;
  font-weight: 600;
  line-height: 1.4;
}

</style>
