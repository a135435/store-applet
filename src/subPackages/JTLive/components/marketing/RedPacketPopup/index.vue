<!--
 * @module components/marketing/RedPacketPopup
 * @description 直播红包/积分奖励统一弹窗组件（单队列架构）
 *
 * 支持：
 * 1. 红包入口按钮（侧边栏，显示倒计时）
 * 2. 积分入口按钮（侧边栏，显示倒计时）
 * 3. 订单入口按钮（侧边栏，快捷进入订单页）
 * 4. 统一奖励弹窗：根据 activePopupType 展示不同内容
 *    - COUNTDOWN: 倒计时阶段
 *    - REWARD: 领取结果（根据 item 数据自动展示积分/红包/聚合）
 *    - COMPLETION_DETAIL: 完播奖励详情（videoCompletion 返回的多项积分）
 -->
<template>
  <!-- 红包入口 -->
  <view v-if="showRedPacketIcon" class="hb-icon" :style="countDownIconStyle">
    <view class="down-icon-wrapper">
      <image :src="CountDownHB" mode="aspectFit" class="down-icon" @tap="openRedPacketPopup" />
      <image :src="ClearableIconSrc" mode="aspectFit" class="clearable-icon" @tap.stop="hideRedPacketEntry" />
    </view>
  </view>

  <!-- 积分入口 -->
  <view v-if="showPointIcon" class="hb-icon" :style="countDownPointIconStyle">
    <view class="down-icon-wrapper">
      <image :src="CountDownPoint" mode="aspectFit" class="point-down-icon" @tap="handleOpenPointPopup" />
    </view>
  </view>

  <!-- 订单入口 -->
  <view v-if="showOrderEntry" class="order-entry" :style="countOrdersIconStyle" @tap.stop="pageContext.openOrderPage()">
    <image :src="OrdersIconSrc" mode="aspectFit" class="order-entry__icon" />
  </view>

  <!-- 统一奖励弹窗 -->
  <van-overlay :show="isOverlayVisible" z-index="999">
    <view class="overlay-center">
      <view class="count-down-time-popup popup-container">

        <!-- ═══ 完播奖励详情 ═══ -->
        <template v-if="isDisplayContentVisible && isCompletionDetail">
          <view class="reward-container" :style="{
              backgroundImage: `url(${completionRewardBg})`,
              backgroundSize: '100% 100%',
              height: completionRewardHeight,
            }">
            <template v-if="isRewardLoading">
              <view class="hb_tit">{{ completionDetailTitleText }}</view>
              <view class="hb_get">
                <view class="hb_get_info reward-empty">奖励同步中...</view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">继续观看</view>
              </view>
            </template>

            <template v-else-if="!completionRewardRows.length && !completionHasMoney">
              <view class="hb_tit">{{ completionDetailTitleText }}</view>
              <view class="hb_get">
                <view class="hb_get_info reward-empty">{{ statusText }}</view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">继续观看</view>
              </view>
            </template>

            <template v-else-if="!completionRewardRows.length && completionHasMoney">
              <view class="hb_tit">观看奖励</view>
              <view class="hb_get">
                <view class="hb_get_info">恭喜您获得红包</view>
                <view class="hb_get_money">
                  <text class="money-amount" :style="{ fontSize: moneyFontSize }">{{ displayMoney }}</text>
                  <text class="hb_get_money_unit">元</text>
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">开心收下</view>
              </view>
            </template>

            <template v-else-if="completionRewardRows.length === 1 && !completionHasMoney">
              <view class="hb_tit">积分奖励</view>
              <view class="hb_get">
                <view class="hb_get_info">{{ singleCompletionRewardNotice }}</view>
                <view class="hb_get_money">
                  <text class="money-amount">{{ completionRewardRows[0].value }}</text>
                  <text class="hb_get_money_unit">积分</text>
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">开心收下</view>
              </view>
            </template>

            <template v-else>
              <view class="hb_tit">{{ completionDetailTitleText }}</view>
              <view class="hb_get" :style="{ height: completionRewardBodyHeight }">
                <view class="hb_get_info">{{ completionDetailTitle }}</view>
                <view class="hb-detail-container1"
                  :style="{ marginTop: completionRewardRows.length >= 3 ? '10px' : '5px' }">
                  <view v-if="completionHasMoney" class="hb-detail-wrapper" :style="{ marginTop: '0' }">
                    <view class="hb-detail-money">
                      <text class="hb-detail-money-unit">￥</text>
                      <text class="hb-detial-money-number">{{ displayMoney }}</text>
                    </view>
                    <view class="hb-detail-money-desc">
                      <text class="hb-detail-money-desc-text">红包会在稍后直接发到您的微信零钱</text>
                    </view>
                  </view>
                  <view v-for="item in completionRewardRows" :key="item.label" class="hb-detail-wrapper"
                    :style="{ marginTop: completionHasMoney || !item.first ? '11px' : '0' }">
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
                <view class="knowBtn" @tap.stop="closeRewardPopup">开心收下</view>
              </view>
            </template>
          </view>

          <view class="clearable1-icon">
            <image class="clearable1-icon-img" :src="ClearableIcon1Src" mode="aspectFit" @tap="closeRewardPopup" />
          </view>
        </template>

        <!-- ═══ 倒计时阶段 ═══ -->
        <template v-else-if="isDisplayContentVisible && isCountdownPhase">
          <view class="HB-money-count-container" :style="{ backgroundImage: `url(${LiveBgHbV2})` }">
            <view class="hb_tit">{{ isPointsPopup ? '积分奖励' : '观看奖励' }}</view>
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
              <view class="knowBtn" @tap.stop="closeRewardPopup">继续观看</view>
            </view>
            <view class="clearable1-icon">
              <image class="clearable1-icon-img" :src="ClearableIcon1Src" mode="aspectFit" @tap="closeRewardPopup" />
            </view>
          </view>
        </template>

        <!-- ═══ 结果展示阶段 ═══ -->
        <template v-else-if="isDisplayContentVisible">
          <view class="reward-container" :style="{
              backgroundImage: `url(${resultBg})`,
              backgroundSize: '100% 100%',
              height: resultHeight,
            }">
            <!-- 无数据：状态提示 -->
            <template v-if="!resultHasAnyData">
              <view class="hb_tit">观看奖励</view>
              <view class="hb_get">
                <view class="hb_get_info reward-empty">{{ statusText }}</view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">继续观看</view>
              </view>
            </template>

            <!-- 仅红包 -->
            <template v-else-if="itemHasMoney && !itemHasPoint && !itemHasCompletePoint">
              <view class="hb_tit">观看奖励</view>
              <view class="hb_get">
                <view class="hb_get_info">恭喜您获得红包</view>
                <view class="hb_get_money">
                  <text class="money-amount" :style="{ fontSize: moneyFontSize }">{{ displayMoney }}</text>
                  <text class="hb_get_money_unit">元</text>
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">开心收下</view>
              </view>
            </template>

            <!-- 红包 + 单项积分 -->
            <template v-else-if="itemHasMoney && itemHasPoint && !itemHasCompletePoint">
              <view class="hb_tit">观看奖励</view>
              <view class="hb_get">
                <view class="hb_get_info">恭喜您获得观看奖励</view>
                <view class="hb-detail-container1">
                  <view class="hb-detail-wrapper">
                    <view class="hb-detail-money">
                      <text class="hb-detail-money-unit">￥</text>
                      <text class="hb-detial-money-number">{{ displayMoney }}</text>
                    </view>
                    <view class="hb-detail-money-desc">
                      <text class="hb-detail-money-desc-text">红包会在稍后直接发到您的微信零钱</text>
                    </view>
                  </view>
                  <view class="hb-detail-wrapper" style="margin-top: 6px;">
                    <view class="hb-detail-money">
                      <text class="hb-detial-money-number">{{ displayPoint }}</text>
                      <text class="hb-detail-money-point">积分</text>
                    </view>
                    <view class="hb-detail-money-desc">
                      <text class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</text>
                    </view>
                  </view>
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">开心收下</view>
              </view>
            </template>

            <!-- 红包 + 多项积分（含完播） -->
            <template v-else-if="itemHasMoney && (itemHasPoint || itemHasCompletePoint)">
              <view class="hb_tit">观看奖励</view>
              <view class="hb_get" style="height: 220px">
                <view class="hb_get_info">恭喜您获得观看奖励</view>
                <view class="hb-detail-container1" style="margin-top: 10px;">
                  <view class="hb-detail-wrapper">
                    <view class="hb-detail-money">
                      <text class="hb-detail-money-unit">￥</text>
                      <text class="hb-detial-money-number">{{ displayMoney }}</text>
                    </view>
                    <view class="hb-detail-money-desc">
                      <text class="hb-detail-money-desc-text">红包会在稍后直接发到您的微信零钱</text>
                    </view>
                  </view>
                  <view v-if="resultHasPoint" class="hb-detail-wrapper" style="margin-top: 11px;">
                    <view class="hb-detail-money">
                      <text class="hb-detial-money-number">{{ displayPoint }}</text>
                      <text class="hb-detail-money-point">积分</text>
                    </view>
                    <view class="hb-detail-money-point-desc">
                      <text class="hb-detail-money-point-desc-text">今日完播</text>
                      <text class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</text>
                    </view>
                  </view>
                  <view v-if="resultHasCompletePoint" class="hb-detail-wrapper" style="margin-top: 11px;">
                    <view class="hb-detail-money">
                      <text class="hb-detial-money-number">{{ displayCompletePoint }}</text>
                      <text class="hb-detail-money-point">积分</text>
                    </view>
                    <view class="hb-detail-money-point-desc">
                      <text class="hb-detail-money-point-desc-text">连续完播{{ displayCompleteDay }}天</text>
                      <text class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</text>
                    </view>
                  </view>
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">开心收下</view>
              </view>
            </template>

            <!-- 多项积分（无红包，含完播） -->
            <template v-else-if="itemHasPoint && itemHasCompletePoint">
              <view class="hb_tit">积分奖励</view>
              <view class="hb_get">
                <view class="hb_get_info">恭喜您获得积分奖励</view>
                <view class="hb-detail-container1">
                  <view class="hb-detail-wrapper" style="margin-top: 0;">
                    <view class="hb-detail-money">
                      <text class="hb-detial-money-number">{{ displayPoint }}</text>
                      <text class="hb-detail-money-point">积分</text>
                    </view>
                    <view class="hb-detail-money-point-desc">
                      <text class="hb-detail-money-point-desc-text">今日完播</text>
                      <text class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</text>
                    </view>
                  </view>
                  <view class="hb-detail-wrapper" style="margin-top: 11px;">
                    <view class="hb-detail-money">
                      <text class="hb-detial-money-number">{{ displayCompletePoint }}</text>
                      <text class="hb-detail-money-point">积分</text>
                    </view>
                    <view class="hb-detail-money-point-desc">
                      <text class="hb-detail-money-point-desc-text">连续完播{{ displayCompleteDay }}天</text>
                      <text class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</text>
                    </view>
                  </view>
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">开心收下</view>
              </view>
            </template>

            <!-- 仅完播积分 -->
            <template v-else-if="itemHasCompletePoint">
              <view class="hb_tit">积分奖励</view>
              <view class="hb_get">
                <view class="hb_get_info">恭喜您获得连续完播{{ displayCompleteDay }}天积分</view>
                <view class="hb_get_money">
                  <text class="money-amount">{{ displayCompletePoint }}</text>
                  <text class="hb_get_money_unit">积分</text>
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">开心收下</view>
              </view>
            </template>

            <!-- 仅普通积分 -->
            <template v-else-if="itemHasPoint">
              <view class="hb_tit">积分奖励</view>
              <view class="hb_get">
                <view class="hb_get_info">{{ pointRewardTitle }}</view>
                <view class="hb_get_money">
                  <text class="money-amount">{{ displayPoint }}</text>
                  <text class="hb_get_money_unit">积分</text>
                </view>
              </view>
              <view class="konw">
                <view class="knowBtn" @tap.stop="closeRewardPopup">开心收下</view>
              </view>
            </template>
          </view>
        </template>

      </view>
    </view>
  </van-overlay>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { formatCountdownParts } from '@/subPackages/JTLive/core/utils'
import { RewardPopupType } from '@/subPackages/JTLive/pages/index/hooks/rewardTypes'
import type { RewardItem } from '@/subPackages/JTLive/pages/index/hooks/rewardTypes'
import type { CompletionRewardData } from '@/subPackages/JTLive/types/reward'
import { JT_LIVE_BOTTOM_ENTRY_INDEX, JT_LIVE_SIDE_ENTRY_INDEX, useLiveBottomEntryStyle, useLiveRoomPageContext, useLiveSideEntryStyle } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import CountDownHB from '@/static/images/opt/countdownhb.png'
import CountDownPoint from '@/static/images/opt/countdownPoint.png'
import ClearableIcon1Src from '@/static/images/opt/clearable1.png'
import ClearableIconSrc from '@/static/images/opt/clearable.png'
import OrdersIconSrc from '@/static/images/opt/orders.png'
import LiveBgHbV2 from '@/static/images/opt/liveBgHb_V2.png'
import LiveBgHbV3 from '@/static/images/opt/liveBgHb_V3.png'
import LiveBgHbV4 from '@/static/images/opt/liveBgHb_V4.png'

const pageContext = useLiveRoomPageContext()

// ─── 常量 ───
const CLOSE_ANIMATION_MS = 300

// ─── 状态 ───
const isEntryIconManuallyHidden = ref(false)
// 仅用于关闭动画过渡，不代表业务层弹窗是否可见。
const isClosingPopup = ref(false)
// 记录用户点击的入口类型，用于聚合奖励时区分红包/积分文案
const popupEntryMode = ref<'money' | 'point'>('money')
let closePopupTimer: ReturnType<typeof setTimeout> | null = null

// ─── 弹窗状态（来自 hooks 层） ───
const activePopupType = computed(() => pageContext.activePopupType?.value)
const showRewardPopup = computed(() => pageContext.showRedPacketPopup.value)
const rewardData = computed<RewardItem | null>(() => pageContext.redPacketData.value as RewardItem | null)
const completionData = computed<CompletionRewardData>(() => pageContext.completionRewardData?.value as CompletionRewardData)
const isRewardLoading = computed(() => pageContext.isRedPacketLoading?.value ?? false)

// ─── 倒计时（单一） ───
const remainingSeconds = computed(() => Math.max(0, Math.floor(pageContext.rewardLogicRemainingSeconds?.value || 0)))

// ─── 入口显示 ───
const showRedPacketEntry = computed(() => pageContext.showRedPacketEntry.value)
const showPointsEntry = computed(() => pageContext.showPointsEntry?.value ?? false)
const showOrderEntry = computed(() => pageContext.showOrderEntry.value)

const hasAnyRewardEntrySource = computed(() => showRedPacketEntry.value || showPointsEntry.value)
const showEntryIcon = computed(() => hasAnyRewardEntrySource.value && !isEntryIconManuallyHidden.value)
const showRedPacketIcon = computed(() => showEntryIcon.value && showRedPacketEntry.value)
const showPointIcon = computed(() => showEntryIcon.value && showPointsEntry.value)

// ─── 弹窗内容类型 ───
const isCompletionDetail = computed(() => activePopupType.value === RewardPopupType.COMPLETION_DETAIL)
const isCountdown = computed(() => activePopupType.value === RewardPopupType.COUNTDOWN)

const isCountdownPhase = computed(() => isCountdown.value && remainingSeconds.value > 0)

// ─── Overlay 控制 ───
const isOverlayVisible = computed(() => {
  if (isClosingPopup.value) return false
  return showRewardPopup.value
})

const isDisplayContentVisible = computed(() => showRewardPopup.value || isClosingPopup.value)

// ─── 倒计时显示 ───
const countdownParts = computed(() => formatCountdownParts(remainingSeconds.value))
const countdownMinutes = computed(() => countdownParts.value.major)
const countdownSeconds = computed(() => countdownParts.value.minor)
const isPointsPopup = computed(() => {
  if (popupEntryMode.value === 'point') return true
  return !itemHasMoney.value && (itemHasPoint.value || itemHasCompletePoint.value)
})
const countdownDescription = computed(() => {
  if (popupEntryMode.value === 'point') {
    return '积分奖励将在倒计时结束后自动发放至您的账户上，可在个人中心或商城查看'
  }
  return '红包奖励将在倒计时结束后自动发放至您的微信零钱包'
})

// ─── 结果数据（单数据源） ───
const itemHasMoney = computed(() => Number(rewardData.value?.money || 0) > 0)
const itemHasPoint = computed(() => Number(rewardData.value?.point || 0) > 0)
const itemHasCompletePoint = computed(() => Number(rewardData.value?.completePoint || 0) > 0)
// Template aliases keep the aggregate reward branches readable without changing the existing display rules.
const resultHasPoint = itemHasPoint
const resultHasCompletePoint = itemHasCompletePoint
const resultHasAnyData = computed(() => itemHasMoney.value || itemHasPoint.value || itemHasCompletePoint.value)

const displayMoney = computed(() => rewardData.value?.money || 0)
const displayPoint = computed(() => rewardData.value?.point || 0)
const displayCompletePoint = computed(() => rewardData.value?.completePoint || 0)
const displayCompleteDay = computed(() => rewardData.value?.completeDay || 0)

const pointRewardTitle = computed(() => {
  return rewardData.value?.hbType === 3 ? '恭喜您获得首次观看礼积分' : '恭喜您获得积分奖励'
})

// ─── 背景图和高度 ───
const resultBg = computed(() => {
  if (!itemHasMoney.value && itemHasPoint.value && itemHasCompletePoint.value) return LiveBgHbV3
  if (itemHasMoney.value && itemHasCompletePoint.value) return LiveBgHbV4
  if (itemHasMoney.value && itemHasPoint.value && !itemHasCompletePoint.value) return LiveBgHbV3
  return LiveBgHbV2
})

const resultHeight = computed(() => {
  return itemHasMoney.value && itemHasCompletePoint.value ? '365px' : '294px'
})

const moneyFontSize = computed(() => {
  const length = String(rewardData.value?.money || '').length
  return length >= 3 ? '40px' : '64px'
})

const statusText = computed(() => pageContext.redPacketStatusText?.value || '当前暂无可领取的观看奖励')

// ─── 完播奖励详情 ───
const completionRewardRows = computed(() => {
  const data = completionData.value
  const result: Array<{ label: string; value: number; description: string; first: boolean }> = []

  if (Number(data.firstTimeViewingPoint || 0) > 0) {
    result.push({ label: '首次观看礼', value: Number(data.firstTimeViewingPoint || 0), description: '积分可前往个人中心/商城进行查看', first: result.length === 0 })
  }
  if (Number(data.completionPoint || 0) > 0) {
    result.push({ label: '今日完播', value: Number(data.completionPoint || 0), description: '积分可前往个人中心/商城进行查看', first: result.length === 0 })
  }
  if (Number(data.continuousCompletionPoint || 0) > 0) {
    result.push({ label: `连续完播${Number(data.continuousCompletionDay || 0)}天`, value: Number(data.continuousCompletionPoint || 0), description: '积分可前往个人中心/商城进行查看', first: result.length === 0 })
  }

  return result.map((item, index) => ({ ...item, first: index === 0 }))
})

const completionHasMoney = computed(() => Number(rewardData.value?.money || 0) > 0)

const completionDetailTitleText = computed(() => completionHasMoney.value ? '观看奖励' : '积分奖励')

const completionDetailTitle = computed(() => {
  if (completionHasMoney.value && completionRewardRows.value.length > 0) {
    return '恭喜您获得观看奖励'
  }
  if (completionHasMoney.value) {
    return '恭喜您获得红包奖励'
  }
  return '恭喜您获得积分奖励'
})

const singleCompletionRewardNotice = computed(() => {
  const [firstRow] = completionRewardRows.value
  if (!firstRow) return '恭喜您获得积分奖励'
  if (firstRow.label === '首次观看礼') return '恭喜您获得首次观看礼积分'
  if (firstRow.label.startsWith('连续完播')) return `恭喜您获得${firstRow.label}积分`
  return '恭喜您获得积分奖励'
})

const completionRewardBg = computed(() => {
  const rowCount = completionRewardRows.value.length + (completionHasMoney.value ? 1 : 0)
  if (isRewardLoading.value || rowCount <= 1) return LiveBgHbV2
  if (rowCount === 2) return LiveBgHbV3
  return LiveBgHbV4
})

const completionRewardHeight = computed(() => {
  const rowCount = completionRewardRows.value.length + (completionHasMoney.value ? 1 : 0)
  return rowCount >= 3 ? '365px' : '294px'
})
const completionRewardBodyHeight = computed(() => {
  const rowCount = completionRewardRows.value.length + (completionHasMoney.value ? 1 : 0)
  return rowCount >= 3 ? '200px' : '180px'
})

// ─── 侧边入口样式 ───
const countDownIconStyle = useLiveSideEntryStyle(JT_LIVE_SIDE_ENTRY_INDEX.redPacket)
const countDownPointIconStyle = useLiveSideEntryStyle(JT_LIVE_SIDE_ENTRY_INDEX.point)
// 订单入口下移到底部讲解商品浮窗上方
const countOrdersIconStyle = useLiveBottomEntryStyle(JT_LIVE_BOTTOM_ENTRY_INDEX.order)

// ─── 方法 ───
function clearClosePopupTimer() {
  if (!closePopupTimer) return
  clearTimeout(closePopupTimer)
  closePopupTimer = null
}

function cancelClosingPopup() {
  // 用户重新点击入口时，先取消上一轮关闭动画，避免旧定时器把新打开的弹窗再次关掉。
  clearClosePopupTimer()
  isClosingPopup.value = false
}

function openRedPacketPopup() {
  cancelClosingPopup()
  popupEntryMode.value = 'money'
  pageContext.openRedPacketPopup('money')
}

function handleOpenPointPopup() {
  cancelClosingPopup()
  popupEntryMode.value = 'point'
  pageContext.openRedPacketPopup('point')
}

function closeRewardPopup() {
  clearClosePopupTimer()
  isClosingPopup.value = true
  // 业务状态立即关闭，动画只保留在本地视图层收尾，防止入口点击窗口期被旧状态覆盖。
  pageContext.handleRedPacketPopupVisibleChange(false)
  closePopupTimer = setTimeout(() => {
    isClosingPopup.value = false
    closePopupTimer = null
  }, CLOSE_ANIMATION_MS)
}

function hideRedPacketEntry() {
  isEntryIconManuallyHidden.value = true
}

// ─── Watchers ───
watch(
  () => hasAnyRewardEntrySource.value,
  (hasSource) => {
    if (!hasSource) isEntryIconManuallyHidden.value = false
  },
  { immediate: true },
)

watch(
  () => showRewardPopup.value,
  (visible) => {
    if (visible) {
      cancelClosingPopup()
      isEntryIconManuallyHidden.value = false
    }
  },
)

watch(
  () => pageContext.rewardResumeVersion?.value,
  () => {
    isEntryIconManuallyHidden.value = false
  },
)

onBeforeUnmount(() => {
  clearClosePopupTimer()
})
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
