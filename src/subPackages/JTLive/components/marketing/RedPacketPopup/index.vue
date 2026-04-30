<!--
 * @module components/marketing/RedPacketPopup
 * @description 直播红包/积分奖励弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间红包和积分奖励的统一入口和弹窗管理组件，支持：
 * 1. 红包入口按钮（侧边栏，显示倒计时）
 * 2. 积分入口按钮（侧边栏，显示奖励状态）
 * 3. 订单入口按钮（侧边栏，快捷进入订单页）
 * 4. 红包倒计时弹窗（等待奖励发放）
 * 5. 红包/积分奖励结果弹窗（显示发放金额）
 * 6. 完播奖励弹窗（首次观看/今日完播/连续完播）
 *
 * @features
 * - 多入口按钮：红包、积分、订单三种侧边栏入口
 * - 动态背景：根据奖励数量自动切换背景图（V2/V3/V4）
 * - 倒计时展示：红包发放前的倒计时等待
 * - 奖励组合：红包+积分+完播积分的多种组合展示
 * - 入口隐藏：支持手动隐藏入口图标
 * - 弹窗切换：红包弹窗与完播奖励弹窗智能切换
 * - 自适应高度：根据奖励项数量动态调整弹窗高度
 * - 金额格式化：大金额自动缩小字体显示
 *
 * @state-flow
 * 1. 入口显示：根据后端数据判断显示红包/积分入口
 * 2. 点击入口：打开对应弹窗（倒计时/结果）
 * 3. 倒计时结束：自动切换为结果展示
 * 4. 点击收下：关闭弹窗，继续观看
 -->
<template>
  <view
    v-if="showRedPacketIcon"
    class="hb-icon"
    :style="countDownIconStyle"
  >
    <view class="down-icon-wrapper">
      <image :src="CountDownHB" mode="aspectFit" class="down-icon" @tap="openRedPacketPopup" />
      <image :src="ClearableIconSrc" mode="aspectFit" class="clearable-icon" @tap.stop="hideRedPacketEntry" />
    </view>
  </view>

  <view
    v-if="showPointIcon"
    class="hb-icon"
    :style="countDownPointIconStyle"
  >
    <view class="down-icon-wrapper">
      <image :src="CountDownPoint" mode="aspectFit" class="point-down-icon" @tap="handleOpenPointPopup" />
    </view>
  </view>

  <view
    v-if="showOrderEntry"
    class="order-entry"
    :style="countOrdersIconStyle"
    @tap.stop="pageContext.openOrderPage()"
  >
    <image :src="OrdersIconSrc" mode="aspectFit" class="order-entry__icon" />
  </view>

  <van-overlay
    :show="showPointCountdownPopup"
    z-index="999"
  >
    <view class="overlay-center">
      <view class="count-down-time-popup popup-container">
        <view class="HB-money-count-container" :style="{ backgroundImage: `url(${LiveBgHbV2})` }">
          <view class="hb_tit">积分奖励</view>
          <view class="hb_get">
            <view class="hb_count_down" style="margin-bottom: 5px">
              <view class="count-down-time-minutes">
                <view class="count-down-time-minutes-wrapper">
                  <text class="count-down-time-minutes-text">{{ pointCountdownMinutes }}</text>
                </view>
                <view class="count-down-time-seconds-wrapper">
                  <text class="count-down-time-minutes-text">{{ pointCountdownSeconds }}</text>
                </view>
                <view class="count-down-time-middle"></view>
                <view class="count-down-time-middle"></view>
              </view>
            </view>
            <view class="hb_get_info">
              积分奖励将在倒计时结束后自动发放至您的账户上，可在个人中心或商城的积分兑换查询
            </view>
          </view>
          <view class="konw">
            <view class="knowBtn" @tap.stop="showPointCountdownPopup = false">继续观看</view>
          </view>
        </view>
        <view class="clearable1-icon">
          <image class="clearable1-icon-img" :src="ClearableIcon1Src" mode="aspectFit" @tap="showPointCountdownPopup = false" />
        </view>
      </view>
    </view>
  </van-overlay>

  <van-overlay
    :show="showMainRewardPopup"
    z-index="999"
  >
    <view class="overlay-center">
      <view class="count-down-time-popup popup-container">
        <template v-if="displayCompletionRewardPopup">
          <view
            class="reward-container"
            :style="{
              backgroundImage: `url(${completionRewardBg})`,
              backgroundSize: '100% 100%',
              height: completionRewardHeight,
            }"
          >
            <template v-if="completionRewardLoading">
              <view class="hb_tit">观看奖励</view>
              <view class="hb_get">
                <view class="hb_get_info reward-empty">奖励同步中...</view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeMainRewardPopup">继续观看</view>
              </view>
            </template>

            <template v-else-if="!completionRewardRows.length">
              <view class="hb_tit">观看奖励</view>
              <view class="hb_get">
                <view class="hb_get_info reward-empty">
                  {{ completionRewardStatusText }}
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeMainRewardPopup">继续观看</view>
              </view>
            </template>

            <template v-else-if="completionRewardRows.length === 1">
              <view class="hb_tit">观看奖励</view>
              <view class="hb_get">
                <view class="hb_get_info">{{ singleCompletionRewardNotice }}</view>
                <view class="hb_get_money">
                  <text class="money-amount">{{ completionRewardRows[0].value }}</text>
                  <text class="hb_get_money_unit">积分</text>
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeMainRewardPopup">开心收下</view>
              </view>
            </template>

            <template v-else>
              <view class="hb_tit">积分奖励</view>
              <view class="hb_get" :style="{ height: completionRewardBodyHeight }">
                <view class="hb_get_info">恭喜您获得积分奖励</view>
                <view class="hb-detail-container1" :style="{ marginTop: completionRewardRows.length >= 3 ? '10px' : '5px' }">
                  <view
                    v-for="item in completionRewardRows"
                    :key="item.label"
                    class="hb-detail-wrapper"
                    :style="{ marginTop: item.first ? '0' : '11px' }"
                  >
                    <view class="hb-detail-money">
                      <text class="hb-detial-money-number">{{ item.value }}</text>
                      <text class="hb-detail-money-point">积分</text>
                    </view>
                    <view class="hb-detail-money-point-desc">
                      <text class="hb-detail-money-point-desc-text">{{ item.label }}</text>
                      <text class="hb-detail-money-desc-text">{{ item.description }}</text>
                    </view>
                  </view>
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeMainRewardPopup">开心收下</view>
              </view>
            </template>
          </view>

          <view class="clearable1-icon">
            <image class="clearable1-icon-img" :src="ClearableIcon1Src" mode="aspectFit" @tap="closeMainRewardPopup" />
          </view>
        </template>

        <template v-else-if="displayRedPacketPopup">
        <view
          v-if="remainingSeconds > 0"
          class="HB-money-count-container"
          :style="{ backgroundImage: `url(${imgSrc})` }"
        >
          <view class="hb_tit">观看奖励</view>
          <view class="hb_get">
            <view class="hb_count_down">
              <view class="count-down-time-minutes">
                <view class="count-down-time-minutes-wrapper">
                  <text class="count-down-time-minutes-text">{{ countdownMinutes }}</text>
                </view>
                <view class="count-down-time-seconds-wrapper">
                  <text class="count-down-time-minutes-text">{{ countdownSeconds }}</text>
                </view>
                <view class="count-down-time-middle"></view>
                <view class="count-down-time-middle"></view>
              </view>
            </view>
            <view class="hb_get_info">{{ countdownDescription }}</view>
          </view>
          <view class="konw">
            <view class="knowBtn" @tap.stop="closeMainRewardPopup">继续观看</view>
          </view>
          <view class="clearable1-icon">
            <image class="clearable1-icon-img" :src="ClearableIcon1Src" mode="aspectFit" @tap="closeMainRewardPopup" />
          </view>
        </view>

        <view
          v-else-if="!remainingSeconds"
          class="reward-container"
          :style="{
            backgroundImage: `url(${imgSrc})`,
            backgroundSize: '100% 100%',
            height: imgHeight,
          }"
        >
          <template v-if="!rewardData">
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get">
              <view class="hb_get_info reward-empty">
                {{ pageContext.redPacketStatusText.value || '红包奖励将自动发放至您的微信零钱' }}
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closeMainRewardPopup">继续观看</view>
            </view>
          </template>

          <template v-else-if="hasMoney && !hasPoint && !hasCompletePoint">
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get">
              <view class="hb_get_info">恭喜您获得红包</view>
              <view class="hb_get_money">
                <text class="money-amount" :style="{ fontSize: moneyFontSize }">{{ rewardData.money }}</text>
                <text class="hb_get_money_unit">元</text>
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closeMainRewardPopup">开心收下</view>
            </view>
          </template>

          <template v-else-if="hasMoney && hasPoint && !hasCompletePoint">
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get">
              <view class="hb_get_info">恭喜您获得观看奖励</view>
              <view class="hb-detail-container1">
                <view class="hb-detail-wrapper">
                  <view class="hb-detail-money">
                    <text class="hb-detail-money-unit">￥</text>
                    <text class="hb-detial-money-number">{{ rewardData.money || 0 }}</text>
                  </view>
                  <view class="hb-detail-money-desc">
                    <text class="hb-detail-money-desc-text">红包会在稍后直接发到您的微信零钱</text>
                  </view>
                </view>
                <view class="hb-detail-wrapper" style="margin-top: 6px;">
                  <view class="hb-detail-money">
                    <text class="hb-detial-money-number">{{ rewardData.point || 0 }}</text>
                    <text class="hb-detail-money-point">积分</text>
                  </view>
                  <view class="hb-detail-money-desc">
                    <text class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</text>
                  </view>
                </view>
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closeMainRewardPopup">开心收下</view>
            </view>
          </template>

          <template v-else-if="hasMoney && (hasPoint || hasCompletePoint)">
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get" style="height: 220px">
              <view class="hb_get_info">恭喜您获得观看奖励</view>
              <view class="hb-detail-container1" style="margin-top: 10px;">
                <view class="hb-detail-wrapper">
                  <view class="hb-detail-money">
                    <text class="hb-detail-money-unit">￥</text>
                    <text class="hb-detial-money-number">{{ rewardData.money || 0 }}</text>
                  </view>
                  <view class="hb-detail-money-desc">
                    <text class="hb-detail-money-desc-text">红包会在稍后直接发到您的微信零钱</text>
                  </view>
                </view>
                <view v-if="hasPoint" class="hb-detail-wrapper" style="margin-top: 11px;">
                  <view class="hb-detail-money">
                    <text class="hb-detial-money-number">{{ rewardData.point || 0 }}</text>
                    <text class="hb-detail-money-point">积分</text>
                  </view>
                  <view class="hb-detail-money-point-desc">
                    <text class="hb-detail-money-point-desc-text">今日完播</text>
                    <text class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</text>
                  </view>
                </view>
                <view v-if="hasCompletePoint" class="hb-detail-wrapper" style="margin-top: 11px;">
                  <view class="hb-detail-money">
                    <text class="hb-detial-money-number">{{ rewardData.completePoint || 0 }}</text>
                    <text class="hb-detail-money-point">积分</text>
                  </view>
                  <view class="hb-detail-money-point-desc">
                    <text class="hb-detail-money-point-desc-text">连续完播{{ rewardData.completeDay || 0 }}天</text>
                    <text class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</text>
                  </view>
                </view>
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closeMainRewardPopup">开心收下</view>
            </view>
          </template>

          <template v-else-if="hasPoint && hasCompletePoint">
            <view class="hb_tit">积分奖励</view>
            <view class="hb_get">
              <view class="hb_get_info">恭喜您获得积分奖励</view>
              <view class="hb-detail-container1">
                <view class="hb-detail-wrapper" style="margin-top: 0;">
                  <view class="hb-detail-money">
                    <text class="hb-detial-money-number">{{ rewardData.point || 0 }}</text>
                    <text class="hb-detail-money-point">积分</text>
                  </view>
                  <view class="hb-detail-money-point-desc">
                    <text class="hb-detail-money-point-desc-text">今日完播</text>
                    <text class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</text>
                  </view>
                </view>
                <view class="hb-detail-wrapper" style="margin-top: 11px;">
                  <view class="hb-detail-money">
                    <text class="hb-detial-money-number">{{ rewardData.completePoint || 0 }}</text>
                    <text class="hb-detail-money-point">积分</text>
                  </view>
                  <view class="hb-detail-money-point-desc">
                    <text class="hb-detail-money-point-desc-text">连续完播{{ rewardData.completeDay || 0 }}天</text>
                    <text class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</text>
                  </view>
                </view>
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closeMainRewardPopup">开心收下</view>
            </view>
          </template>

          <template v-else-if="hasCompletePoint">
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get">
              <view class="hb_get_info">恭喜您获得连续完播{{ rewardData.completeDay || 0 }}天积分</view>
              <view class="hb_get_money">
                <text class="money-amount">{{ rewardData.completePoint || 0 }}</text>
                <text class="hb_get_money_unit">积分</text>
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closeMainRewardPopup">开心收下</view>
            </view>
          </template>

          <template v-else-if="hasPoint">
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get">
              <view class="hb_get_info">{{ pointRewardTitle }}</view>
              <view class="hb_get_money">
                <text class="money-amount">{{ rewardData.point || 0 }}</text>
                <text class="hb_get_money_unit">积分</text>
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closeMainRewardPopup">开心收下</view>
            </view>
          </template>
        </view>
        </template>
      </view>
    </view>
  </van-overlay>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { formatCountdownParts } from '@/subPackages/JTLive/core/utils'
import type { JTLiveRedPacketItem } from '@/subPackages/JTLive/types/marketing'
import type { CompletionRewardData } from '@/subPackages/JTLive/types/reward'
import { JT_LIVE_SIDE_ENTRY_INDEX, useLiveRoomPageContext, useLiveSideEntryStyle } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import CountDownHB from '@/static/images/opt/countdownhb.png'
import CountDownPoint from '@/static/images/opt/countdownPoint.png'
import ClearableIcon1Src from '@/static/images/opt/clearable1.png'
import ClearableIconSrc from '@/static/images/opt/clearable.png'
import OrdersIconSrc from '@/static/images/opt/orders.png'
import LiveBgHbV2 from '@/static/images/opt/liveBgHb_V2.png'
import LiveBgHbV3 from '@/static/images/opt/liveBgHb_V3.png'
import LiveBgHbV4 from '@/static/images/opt/liveBgHb_V4.png'

const pageContext = useLiveRoomPageContext()

const showPointCountdownPopup = ref(false)
/**
 * 奖励入口是否被用户手动隐藏。
 *
 * @description
 * 右上角入口需要默认跟随真实奖励状态自动显隐；
 * 只有用户主动点了关闭按钮时，才在“本轮奖励仍存在”期间保持隐藏。
 * 当全部奖励入口自然消失后，重置该标记，下一轮新奖励可重新展示。
 */
const isEntryIconManuallyHidden = ref(false)
const navigationOverallHeight = (() => {
  try {
    const systemInfo = uni.getSystemInfoSync()
    const statusBarHeight = Number(systemInfo.statusBarHeight || systemInfo.safeAreaInsets?.top || 0)

    if (typeof uni.getMenuButtonBoundingClientRect === 'function') {
      const menuRect = uni.getMenuButtonBoundingClientRect()
      const menuHeight = Number(menuRect?.height || 0)
      const menuTop = Number(menuRect?.top || 0)
      const menuGap = Math.max(0, menuTop - statusBarHeight)

      if (menuHeight > 0) {
        return statusBarHeight + menuHeight + menuGap * 2
      }
    }

    return statusBarHeight + 44
  }
  catch (error) {
    console.error('[RedPacketPopup] 获取导航高度失败:', error)
    return 44
  }
})()

const showRedPacketEntry = computed(() => pageContext.showRedPacketEntry.value)
const showWatchingRewardEntry = computed(() => pageContext.showWatchingRewardEntry?.value ?? false)
const hasPendingMoneyReward = computed(() => pageContext.hasPendingMoneyReward?.value ?? false)
const hasPendingPointReward = computed(() => pageContext.hasPendingPointReward?.value ?? false)
const showRewardEntry = computed(() => pageContext.showRewardEntry.value)
const showOrderEntry = computed(() => pageContext.showOrderEntry.value)
const remainingSeconds = computed(() => Math.max(0, Math.floor(pageContext.redPacketLogicRemainingSeconds?.value || 0)))
// point 入口倒计时使用独立秒数来源：
// 这里只做展示，不应该为了预览积分奖励而改写红包主链路的 currentRedPacket。
const pointRemainingSeconds = computed(() => Math.max(
  0,
  Math.floor(pageContext.pointRewardLogicRemainingSeconds?.value ?? remainingSeconds.value),
))
const rewardData = computed<JTLiveRedPacketItem | null>(() => pageContext.redPacketData.value)
const completionRewardPopupVisible = computed({
  get: () => pageContext.showRewardPopup.value,
  set: (value: boolean) => {
    pageContext.handleRewardPopupVisibleChange(value)
  },
})
const completionRewardLoading = computed(() => pageContext.isRewardLoading.value)
const completionRewardStatusText = computed(() => {
  return pageContext.rewardStatusText.value || '当前暂无新的积分奖励'
})
const completionRewardData = computed<CompletionRewardData>(() => {
  return pageContext.rewardData.value
})

const hasMoney = computed(() => Number(rewardData.value?.money || 0) > 0)
const hasPoint = computed(() => Number(rewardData.value?.point || 0) > 0)
const hasCompletePoint = computed(() => Number(rewardData.value?.completePoint || 0) > 0)
// 入口除了依赖 pending 标记，还要确认当前奖励项真实存在，避免“领完后入口残留”
const hasCurrentWatchingReward = computed(() => !!rewardData.value)
const hasAnyRewardEntrySource = computed(() => {
  return hasPendingMoneyReward.value || hasPendingPointReward.value || showRewardEntry.value
})
const showEntryIcon = computed(() => {
  return hasAnyRewardEntrySource.value && !isEntryIconManuallyHidden.value
})
const showRedPacketIcon = computed(() => {
  // 红包入口需要同时满足“配置开启 + 当前奖励项存在 + 仍有待领现金奖励”
  return showEntryIcon.value
    && hasCurrentWatchingReward.value
    && showRedPacketEntry.value
    && hasPendingMoneyReward.value
})
/** 完播奖励弹窗关闭动画时长（ms），需与 CSS transition-duration 保持同步 */
const COMPLETION_REWARD_CLOSE_ANIMATION_MS = 300
const isClosingCompletionReward = ref(false)
const isClosingRedPacket = ref(false)

/**
 * 完播奖励弹窗显示条件
 *
 * @description
 * 变更说明（v1.1.0）：
 * 移除 `&& !showRedPacketEntry.value` 条件，允许完播奖励弹窗与红包入口同时显示。
 *
 * 原因：
 * 1. 完播奖励弹窗是"领奖励"的主动操作，红包入口是"待开红包"的状态展示
 * 2. 两者属于不同业务线，不存在 UI 冲突（弹窗层级高于入口图标）
 * 3. 用户完播后可能同时有红包奖励和积分奖励，需要分别展示
 *
 * 交互逻辑：
 * - 用户点击"领奖励"按钮 → 显示完播奖励弹窗
 * - 红包入口图标不受影响，可独立触发红包弹窗
 */
const showCompletionRewardPopup = computed(() => {
  return completionRewardPopupVisible.value
})
// 模板展示用：关闭动画期间保持内容可见，避免内容先于 overlay 消失
const displayCompletionRewardPopup = computed(() => {
  return showCompletionRewardPopup.value || isClosingCompletionReward.value
})
// 红包弹窗内容展示控制：关闭动画期间保持内容可见，避免状态推进导致内容闪切
const displayRedPacketPopup = computed(() => {
  return (redPacketPopupVisible.value || isClosingRedPacket.value) && !showCompletionRewardPopup.value
})
const showMainRewardPopup = computed(() => {
  // 关闭动画期间：overlay 开始淡出（返回 false），但内容由 displayXxxPopup 保持
  if (isClosingCompletionReward.value || isClosingRedPacket.value) return false
  return redPacketPopupVisible.value || showCompletionRewardPopup.value
})
const isRedPacketLoading = computed(() => pageContext.isRedPacketLoading?.value ?? false)

const showPointIcon = computed(() => {
  if (!showEntryIcon.value) {
    return false
  }

  // 对齐录播：当前奖励队列存在时，积分入口只跟随当前队列里的真实积分奖励显示，
  // 不能因为“存在完播奖励流程”就额外亮一个积分入口，否则会出现“只配了完播红包也显示积分入口”。
  // 仅当当前奖励队列不存在时，才回退到完播积分入口自身的展示逻辑。
  const fromWatchingReward = showWatchingRewardEntry.value && hasPendingPointReward.value
  const fromCompletionReward = showRewardEntry.value

  if (showWatchingRewardEntry.value) {
    return hasCurrentWatchingReward.value && fromWatchingReward
  }

  return fromCompletionReward
})
const countDownIconStyle = useLiveSideEntryStyle(JT_LIVE_SIDE_ENTRY_INDEX.redPacket)
const countDownPointIconStyle = useLiveSideEntryStyle(JT_LIVE_SIDE_ENTRY_INDEX.point)
const countOrdersIconStyle = useLiveSideEntryStyle(JT_LIVE_SIDE_ENTRY_INDEX.order)

const redPacketPopupVisible = computed({
  get: () => pageContext.showRedPacketPopup.value,
  set: (value: boolean) => {
    if (value) {
      showPointCountdownPopup.value = false
    }
    pageContext.handleRedPacketPopupVisibleChange(value)
  },
})

const countdownParts = computed(() => formatCountdownParts(remainingSeconds.value))
const pointCountdownParts = computed(() => formatCountdownParts(pointRemainingSeconds.value))

const countdownMinutes = computed(() => {
  return countdownParts.value.major
})

const countdownSeconds = computed(() => {
  return countdownParts.value.minor
})

const pointCountdownMinutes = computed(() => {
  return pointCountdownParts.value.major
})

const pointCountdownSeconds = computed(() => {
  return pointCountdownParts.value.minor
})

const countdownDescription = computed(() => {
  if (hasMoney.value) {
    return '红包奖励将在倒计时结束后自动发放至您的微信零钱包'
  }

  return '积分奖励将在倒计时结束后自动发放至您的账户上，可在个人中心或商城查看'
})

const pointRewardTitle = computed(() => {
  return rewardData.value?.hbType === 3
    ? '恭喜您获得首次观看礼积分'
    : '恭喜您获得积分奖励'
})

const imgSrc = computed(() => {
  if (remainingSeconds.value > 0 || !rewardData.value) {
    return LiveBgHbV2
  }

  if (hasMoney.value && !hasPoint.value && !hasCompletePoint.value) {
    return LiveBgHbV2
  }

  if (hasMoney.value && hasPoint.value && !hasCompletePoint.value) {
    return LiveBgHbV3
  }

  if (hasMoney.value && hasCompletePoint.value) {
    return LiveBgHbV4
  }

  if (!hasMoney.value && hasPoint.value && hasCompletePoint.value) {
    return LiveBgHbV3
  }

  return LiveBgHbV2
})

const imgHeight = computed(() => {
  if (remainingSeconds.value > 0) {
    return '294px'
  }

  return hasMoney.value && hasCompletePoint.value ? '365px' : '294px'
})

const moneyFontSize = computed(() => {
  const length = String(rewardData.value?.money || '').length
  return length >= 3 ? '40px' : '64px'
})

const completionRewardRows = computed(() => {
  const data = completionRewardData.value
  const result: Array<{
    label: string
    value: number
    description: string
    first: boolean
  }> = []

  if (Number(data.firstTimeViewingPoint || 0) > 0) {
    result.push({
      label: '首次观看礼',
      value: Number(data.firstTimeViewingPoint || 0),
      description: '积分可前往个人中心/商城进行查看',
      first: result.length === 0,
    })
  }

  if (Number(data.completionPoint || 0) > 0) {
    result.push({
      label: '今日完播',
      value: Number(data.completionPoint || 0),
      description: '积分可前往个人中心/商城进行查看',
      first: result.length === 0,
    })
  }

  if (Number(data.continuousCompletionPoint || 0) > 0) {
    result.push({
      label: `连续完播${Number(data.continuousCompletionDay || 0)}天`,
      value: Number(data.continuousCompletionPoint || 0),
      description: '积分可前往个人中心/商城进行查看',
      first: result.length === 0,
    })
  }

  return result.map((item, index) => ({
    ...item,
    first: index === 0,
  }))
})

const singleCompletionRewardNotice = computed(() => {
  const [firstRow] = completionRewardRows.value
  if (!firstRow) {
    return '恭喜您获得积分奖励'
  }

  if (firstRow.label === '首次观看礼') {
    return '恭喜您获得首次观看礼积分'
  }

  if (firstRow.label.startsWith('连续完播')) {
    return `恭喜您获得${firstRow.label}积分`
  }

  return '恭喜您获得积分奖励'
})

const completionRewardBg = computed(() => {
  if (completionRewardLoading.value || completionRewardRows.value.length <= 1) {
    return LiveBgHbV2
  }

  if (completionRewardRows.value.length === 2) {
    return LiveBgHbV3
  }

  return LiveBgHbV4
})

const completionRewardHeight = computed(() => {
  if (completionRewardRows.value.length >= 3) {
    return '365px'
  }

  return '294px'
})

const completionRewardBodyHeight = computed(() => {
  return completionRewardRows.value.length >= 3 ? '240px' : '220px'
})

watch(
  () => hasAnyRewardEntrySource.value,
  (hasSource) => {
    // 当本轮奖励全部消失后，重置手动隐藏状态，
    // 确保下一轮新奖励到来时入口可以重新出现。
    if (!hasSource) {
      isEntryIconManuallyHidden.value = false
    }
  },
  { immediate: true },
)

watch(
  () => redPacketPopupVisible.value,
  (visible) => {
    if (!visible) {
      return
    }

    // 主红包弹窗也可能由外部奖励链路直接拉起，这里统一回收积分倒计时弹窗，
    // 避免倒计时结束后仍停留在旧弹层，造成“倒计时未执行”的错觉。
    showPointCountdownPopup.value = false
  },
  { immediate: true },
)

watch(
  () => [showPointCountdownPopup.value, pointRemainingSeconds.value] as const,
  ([showPointCountdown, seconds], [, previousSeconds]) => {
    if (!showPointCountdown || seconds > 0 || previousSeconds <= 0) {
      return
    }

    // 积分入口倒计时走的是红包奖励链路，倒计时结束后需要切回统一的奖励弹窗，
    // 否则会停留在本地倒计时弹层，用户看起来像是没有继续执行。
    openRedPacketPopup('point')
  },
)

watch(
  () => [showWatchingRewardEntry.value, hasPendingPointReward.value] as const,
  ([visible, hasPointReward]) => {
    if (visible && hasPointReward) {
      return
    }

    showPointCountdownPopup.value = false
  },
)

function openRedPacketPopup(type: 'current' | 'money' | 'point' = 'money') {
  showPointCountdownPopup.value = false
  pageContext.openRedPacketPopup(type)
}

function openRewardPopup() {
  showPointCountdownPopup.value = false
  isClosingCompletionReward.value = false
  pageContext.openRewardPopup()
}

function closeMainRewardPopup() {
  if (showCompletionRewardPopup.value) {
    // ✅ 关闭时序：先启动 overlay 淡出（showMainRewardPopup=false），
    // 同时 displayCompletionRewardPopup 保持 true 让内容在动画期间不消失。
    // 动画结束后再清理状态。
    isClosingCompletionReward.value = true
    setTimeout(() => {
      completionRewardPopupVisible.value = false
      isClosingCompletionReward.value = false
    }, COMPLETION_REWARD_CLOSE_ANIMATION_MS)
    return
  }

  // ✅ 红包弹窗关闭动画：先淡出 overlay，延迟到动画结束后再变更状态，
  // 避免 consumeCurrentRedPacket 推进指针导致弹窗内容闪切到下一个红包。
  isClosingRedPacket.value = true
  setTimeout(() => {
    pageContext.handleRedPacketPopupVisibleChange(false)
    isClosingRedPacket.value = false
  }, COMPLETION_REWARD_CLOSE_ANIMATION_MS)
}

function hideRedPacketEntry() {
  isEntryIconManuallyHidden.value = true
}

function handleOpenPointPopup() {
  if (showWatchingRewardEntry.value && hasPendingPointReward.value) {
    // 先按 point 专属剩余时间决定是展示“倒计时预览”还是直接进入奖励弹窗，
    // 整个判断过程不切换红包主指针，避免影响现金红包入口/弹窗/自动发放顺序。
    if (pointRemainingSeconds.value > 0) {
      showPointCountdownPopup.value = true
      return
    }

    openRedPacketPopup('point')
    return
  }

  if (showRewardEntry.value) {
    openRewardPopup()
  }
}
</script>

<style scoped lang="less">
.popup-container {
  padding: 0;
  background: transparent;
  overflow: initial;
}

.overlay-center {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.hb-icon {
  position: fixed;
  right: 15px;
  display: flex;
  flex-direction: column;
  align-items: center;
  z-index: 30;
}

.down-icon-wrapper {
  position: relative;
}

.down-icon,
.point-down-icon {
  width: 44px;
  height: 44px;
}

.order-entry {
  position: fixed;
  right: 15px;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 30;
}

.order-entry__icon {
  width: 44px;
  height: 44px;
}

.count-down-time-popup {
  background: none;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  position: relative;
}

.HB-money-count-container,
.reward-container {
  width: 235px;
  display: flex;
  flex-direction: column;
  align-items: center;
  background-repeat: no-repeat;
  background-size: 100% 100%;
  box-sizing: border-box;
  position: relative;
}

.HB-money-count-container {
  height: 294px;
}

.hb_tit {
  position: absolute;
  top: 0;
  height: 25px;
  color: #C97017;
  font-size: 14px;
  font-weight: 500;
  line-height: 25px;
  text-align: center;
}

.hb_get {
  width: 100%;
  height: 160px;
  margin-top: 35px;
  padding: 0 30px;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
  position: relative;
}

.hb_count_down {
  width: 100%;
  height: 46px;
  margin-bottom: 18px;
  display: flex;
  justify-content: center;
}

.hb_get_info {
  width: 100%;
  color: #6F333E;
  font-size: 16px;
  font-weight: 500;
  line-height: 20px;
  letter-spacing: 1px;
  text-align: center;
}

.reward-empty {
  height: 122px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hb_get_money {
  width: 100%;
  display: flex;
  align-items: baseline;
  justify-content: center;
  color: #FF4444;
  font-weight: 500;
}

.money-amount {
  max-width: 200px;
  font-size: 64px;
  line-height: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hb_get_money_unit {
  margin-left: 2px;
  color: #FE2B54;
  font-size: 32px;
  text-align: center;
}

.konw {
  width: 100%;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.knowBtn {
  width: 80%;
  height: 48px;
  padding: 0 30px;
  border-radius: 38px;
  box-sizing: border-box;
  background: linear-gradient(90deg, #FFE2CD 0%, #FFFAF5 100%);
  color: #EB1937;
  font-size: 16px;
  font-weight: 600;
  line-height: 48px;
  text-align: center;
}

.clearable1-icon {
  position: absolute;
  right: 50%;
  bottom: -70px;
  transform: translateX(50%);
}

.clearable1-icon-img {
  width: 34px;
  height: 34px;
}

.clearable-icon {
  position: absolute;
  top: -14px;
  right: -14px;
  width: 18px;
  height: 18px;
}

.count-down-time-middle {
  width: 6px;
  height: 6px;
  background: #FE2B54;
  border-radius: 50%;
}

.count-down-time-minutes {
  position: relative;
  margin: 8px 12px;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
}

.count-down-time-minutes-wrapper,
.count-down-time-seconds-wrapper {
  position: absolute;
  height: 46px;
  padding: 6px;
  box-sizing: border-box;
  border-radius: 12px;
  background: rgba(254, 43, 84, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
}

.count-down-time-minutes-wrapper {
  right: 0;
  margin-right: 17px;
}

.count-down-time-seconds-wrapper {
  left: 0;
  margin-left: 17px;
}

.count-down-time-minutes-text {
  color: #FE2B54;
  font-size: 32px;
  font-weight: 500;
}

.hb-detail-container1 {
  width: 190px;
  margin-top: 5px;
  color: #FE2B54;
}

.hb-detail-wrapper {
  height: 48px;
  display: flex;
  align-items: center;
}

.hb-detail-money {
  width: 63px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hb-detail-money-unit {
  padding-top: 9px;
  color: #FE2B54;
  font-size: 14px;
  font-weight: 500;
  text-align: center;
}

.hb-detial-money-number {
  max-width: 48px;
  color: #FE2B54;
  font-size: 28px;
  font-weight: bold;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hb-detail-money-point {
  width: 10px;
  height: 24px;
  margin-left: 5px;
  color: #FE2B54;
  font-size: 11px;
  font-weight: 500;
  line-height: 13px;
  text-align: center;
}

.hb-detail-money-point-desc,
.hb-detail-money-desc {
  flex: 1;
  height: 100%;
  padding: 0 10px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.hb-detail-money-desc {
  padding: 10px;
}

.hb-detail-money-point-desc-text {
  height: 12px;
  color: #8D1E33;
  font-size: 12px;
  font-weight: 500;
  line-height: 12px;
  text-align: left;
}

.hb-detail-money-desc-text {
  font-size: 11px;
  font-weight: 500;
  line-height: 14px;
  text-align: left;
}
</style>
