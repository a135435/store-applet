<!--
 * @module components/marketing/CouponPopup
 * @description 直播优惠券弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间优惠券入口和弹窗组件，包含：
 * 1. 优惠券入口按钮（侧边栏）
 * 2. 场控推券弹窗（单券领取）
 * 3. 优惠券列表弹窗（多券展示）
 *
 * @features
 * - 入口按钮：侧边栏优惠券入口，显示状态标签
 * - 推券弹窗：场控推送优惠券时自动弹出，支持倒计时关闭
 * - 列表弹窗：点击入口显示可领取优惠券列表
 * - 领取状态：立即领取/领取中/已领取状态切换
 * - 金额格式化：自动格式化金额显示
 * - 有效期展示：固定日期/领券后N天失效
 *-->
<template>
  <view class="coupon-btn">
    <view
      v-if="showCouponEntry"
      class="coupon-icon"
      :style="couponEntryStyle"
    >
      <view class="down-icon-wrapper">
        <view class="coupon-font" @tap.stop="openCouponList">优惠券</view>
        <image
          :src="CouponBtn"
          mode="aspectFit"
          class="down-icon"
          @tap.stop="openCouponList"
        />
      </view>
    </view>

    <van-overlay
      :show="couponIssuePopupVisible"
      z-index="999"
    >
      <view class="overlay-center">
        <view class="count-down-time-popup popup-container coupon-popup">
          <view
            class="coupon-popup-content"
            :style="{ backgroundImage: `url(${CouponPopupBg})` }"
          >
            <view class="coupon-popup-main">
              <view class="coupon-name-section">
                <text class="coupon-name-text">
                  {{ currentIssueCoupon?.couponName || '' }}
                </text>
              </view>
              <view class="coupon-amount-section">
                <view class="coupon-amount-text">
                  <view class="coupon-currency-symbol-wrapper">
                    <text class="coupon-currency-symbol">￥</text>
                  </view>
                  {{ formatAmount(currentIssueCoupon?.discountAmount || 0) }}
                </view>
              </view>
              <view class="coupon-condition-section">
                <view class="coupon-condition-container">
                  <text class="coupon-condition-text">
                    {{ `满${formatAmount(currentIssueCoupon?.useThreshold || 0)}元可用` }}
                  </text>
                </view>
              </view>
            </view>

            <view class="coupon-button-section">
              <view
                v-if="currentIssueCoupon && ['立即领取', '重新领取'].includes(currentIssueCoupon.couponStatus || '')"
                class="claim-button-container"
              >
                <view class="claim-button-text" @tap.stop="receiveIssueCoupon">
                  {{ currentIssueCoupon?.couponStatus }}
                </view>
              </view>
              <view
                v-else-if="currentIssueCoupon?.couponStatus === '领取中'"
                class="claim-button-container"
              >
                <view class="claim-button-text">领取中</view>
              </view>
              <view
                v-else-if="currentIssueCoupon?.couponStatus === '已领取'"
                class="claimed-button-container"
              >
                <view class="claimed-button-text">已领取</view>
              </view>
            </view>

            <view class="clearable1-icon">
              <image
                class="clearable1-icon-img"
                :src="ClearableIcon1Src"
                mode="aspectFit"
                @tap.stop="handleCouponIssuePopupClose"
              />
              <view
                v-if="currentIssueCoupon?.couponStatus === '已领取' && Number(currentIssueCoupon?.closeCountdown || 0) > 0"
                class="clearable1-icon__countdown"
              >
                {{ `${currentIssueCoupon?.closeCountdown}秒后自动关闭` }}
              </view>
            </view>
          </view>
        </view>
      </view>
    </van-overlay>

    <van-popup
      v-model:show="couponListPopupVisible"
      position="bottom"
      round
      class="available-coupon-popup"
      :close-on-click-overlay="true"
      @close="handleCouponPopupClose"
    >
      <view class="popup-content">
        <view class="popup-header">
          <text class="popup-title">优惠券</text>
          <view class="popup-close" @tap="handleCouponPopupClose">
            <van-icon name="cross" size="20" color="#999999" />
          </view>
        </view>

        <view class="coupon-list">
          <view v-if="popupErrorMessage" class="coupon-state">
            <text class="coupon-state__text">{{ popupErrorMessage }}</text>
            <view class="coupon-state__button" @tap="reloadCoupons">重新加载</view>
          </view>

          <view
            v-else-if="popupCouponList.length === 0"
            class="coupon-empty"
          >
            <van-loading v-if="popupLoading" color="#1989fa" />
            <van-empty
              v-else
              description="暂无优惠券"
              :image="EmptyCoupon"
              :image-size="[148, 120]"
            />
          </view>

          <template v-else>
            <view
              v-for="item in popupCouponList"
              :key="resolveCouponKey(item)"
              class="coupon-item"
              :style="{
                backgroundImage: `url(${resolveCouponItemBg(item)})`,
                backgroundSize: '100% 100%',
              }"
              :class="{ 'coupon-item-disabled': !isCouponCanReceive(item) }"
            >
              <view class="coupon-left">
                <view class="coupon-type" :style="{ background: isCouponCanReceive(item) ? '#FE2B54' : '#A7ACB6' }">
                  {{ resolveCouponType(item) }}
                </view>
                <view class="coupon-amount">
                  <text
                    class="amount-yuan"
                    :style="{ color: isCouponCanReceive(item) ? '#FF4D6A' : '#A7ACB6' }"
                  >
                    ￥
                  </text>
                  <text
                    class="amount-number"
                    :style="{ color: isCouponCanReceive(item) ? '#FF4D6A' : '#A7ACB6' }"
                  >
                    {{ formatAmount(item.discountAmount || 0) }}
                  </text>
                </view>
                <view class="coupon-condition" :style="{ color: isCouponCanReceive(item) ? '#FE2B54' : '#A7ACB6' }">
                  {{ resolveDiscountType(item) }}
                </view>
              </view>

              <view class="coupon-right">
                <view class="coupon-name" :style="{ color: isCouponCanReceive(item) ? '#8D1E33' : '#A7ACB6' }">
                  {{ item.couponName || '-' }}
                </view>
                <view class="coupon-desc" :style="{ color: isCouponCanReceive(item) ? '#8D1E33' : '#A7ACB6' }">
                  {{ `满${formatAmount(item.useThreshold || 0)}元可用` }}
                </view>
                <view class="coupon-validity" :style="{ color: isCouponCanReceive(item) ? '#FE2B54' : '#A7ACB6' }">
                  有效期
                  {{
                    Number(item.validityType || 0) === 1
                      ? `${formatDateOnly(item.startDate)} ~ ${formatDateOnly(item.endDate)}`
                      : `领券${item.validityDays || 1}天后失效`
                  }}
                </view>
              </view>

              <view class="coupon-action">
                <button
                  v-if="isCouponCanReceive(item)"
                  class="action-btn"
                  @tap.stop="receiveCoupon(item)"
                >
                  去领取
                </button>
                <button
                  v-else-if="isReceivedCoupon(item)"
                  class="disabled-btn"
                >
                  已领取
                </button>
                <button
                  v-else
                  class="disabled-btn"
                  style="display: none;"
                >
                  已抢完
                </button>
              </view>
            </view>
          </template>
        </view>
      </view>
    </van-popup>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { JTLiveCouponItem } from '@/subPackages/JTLive/types/marketing'
import { CouponType, CouponTypeLabel, DiscountType, DiscountTypeLabel } from '@/subPackages/JTLive/types/marketing'
import { JT_LIVE_SIDE_ENTRY_INDEX, useLiveRoomPageContext, useLiveSideEntryStyle } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import CouponBtn from '@/static/images/opt/couponBtn.png'
import CouponPopupBg from '@/static/images/opt/couponPopupBg.png'
import ClearableIcon1Src from '@/static/images/opt/clearable1.png'
import CouponItemBg from '@/static/images/opt/couponItemBg.png'
import CouponItemFinishedBg from '@/static/images/opt/couponItemFinishedBg.png'
import CouponItemReceivedBg from '@/static/images/opt/couponItemReceivedBg.png'
import EmptyCoupon from '@/static/images/empty/no_comment.png'

const pageContext = useLiveRoomPageContext()

const showCouponEntry = computed(() => pageContext.showCouponEntry.value)
const popupLoading = computed(() => pageContext.isCouponLoading.value)
const popupErrorMessage = computed(() => pageContext.couponErrorMessage.value)
const popupCouponList = computed(() => pageContext.couponList.value)
const currentIssueCoupon = computed(() => pageContext.currentCouponIssue.value)

const couponEntryStyle = useLiveSideEntryStyle(JT_LIVE_SIDE_ENTRY_INDEX.coupon)

const couponIssuePopupVisible = computed({
  get: () => pageContext.showCouponIssuePopup.value,
  set: (value: boolean) => pageContext.handleCouponIssuePopupVisibleChange(value),
})

const couponListPopupVisible = computed({
  get: () => pageContext.showCouponPopup.value,
  set: (value: boolean) => pageContext.handleCouponPopupVisibleChange(value),
})

function openCouponList() {
  void pageContext.openCouponPopup()
}

function reloadCoupons() {
  pageContext.handleReloadCoupons()
}

function receiveIssueCoupon() {
  if (!currentIssueCoupon.value) {
    return
  }

  void pageContext.handleReceiveCoupon(currentIssueCoupon.value)
}

function receiveCoupon(item: JTLiveCouponItem) {
  void pageContext.handleReceiveCoupon(item)
}

/**
 * 优惠券列表弹窗关闭事件回调
 * 在弹窗关闭动画开始时触发
 */
function handleCouponPopupClose() {
  pageContext.handleCouponPopupVisibleChange(false)
}

/**
 * 推券弹窗关闭按钮点击回调
 * 先关闭弹窗，数据会在动画完成后清除
 */
function handleCouponIssuePopupClose() {
  pageContext.handleCouponIssuePopupVisibleChange(false)
}

function resolveCouponKey(item: JTLiveCouponItem) {
  return String(item.couponId || item.id || item.courseTplCouponId || `${item.couponName || 'coupon'}-${item.startDate || ''}-${item.endDate || ''}`)
}

function isReceivedCoupon(item: JTLiveCouponItem) {
  const val = item.isReceived
  return val === 'true' || val === true || val === 1 || val === '1'
}

function isCouponCanReceive(item: JTLiveCouponItem) {
  if (isReceivedCoupon(item)) {
    return false
  }

  if (pageContext.liveCourseDetailReactive.playType === 1 && Number(item.pushStatus || 1) === 0) {
    return false
  }

  return Number(item.pushQuantity || 0) - Number(item.receivedNum || 0) > 0
}

function resolveCouponItemBg(item: JTLiveCouponItem) {
  if (isCouponCanReceive(item)) {
    return CouponItemBg
  }

  return isReceivedCoupon(item) ? CouponItemReceivedBg : CouponItemFinishedBg
}

function resolveCouponType(item: JTLiveCouponItem) {
  const type = Number(item.couponType || 0)
  return CouponTypeLabel[type] || '优惠券'
}

function resolveDiscountType(item: JTLiveCouponItem) {
  const type = Number(item.discountType || 0)
  return DiscountTypeLabel[type] || '优惠'
}

function formatAmount(value: string | number) {
  const amount = Number(value || 0)
  if (!Number.isFinite(amount)) {
    return '0'
  }

  const result = amount / 100
  if (Number.isInteger(result)) {
    return `${result}`
  }

  return result.toFixed(result * 10 % 1 === 0 ? 1 : 2)
}

function formatDateOnly(value?: string) {
  if (!value) {
    return '-'
  }

  return String(value).split(' ')[0]
}
</script>

<style scoped lang="less">
.coupon-icon {
  position: fixed;
  right: 15px;
  display: flex;
  flex-direction: column;
  align-items: center;
  z-index: 30;
  max-width: 200px;

  .down-icon-wrapper {
    position: relative;

    .coupon-font {
      width: 44px;
      color: #FFFFFF;
      font-size: 8px;
      position: absolute;
      bottom: 4px;
      left: 0;
      line-height: 10px;
      text-align: center;
    }

    .down-icon {
      width: 44px;
      height: 44px;
    }
  }
}

.overlay-center {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.count-down-time-popup {
  background: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: left;
}

.popup-container {
  padding: 0;
  background: transparent;
  overflow: initial;
}

.clearable1-icon {
  display: flex;
  flex-direction: column;
  align-items: center;
  position: absolute;
  bottom: -70px;
  right: 50%;
  transform: translateX(50%);

  .clearable1-icon-img {
    width: 34px;
    height: 34px;
  }
}

.clearable1-icon__countdown {
  padding-top: 15px;
  color: #D5D0CC;
  font-size: 14px;
}

.available-coupon-popup {
  background: transparent;
  padding: 0;
  width: 100%;
}

.popup-content {
  background: #FFFFFF;
  border-radius: 12px 12px 0 0;
  height: 65vh;
  display: flex;
  flex-direction: column;
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
}

.popup-title {
  font-size: 18px;
  font-weight: bold;
  color: #333333;
  margin: 0;
}

.popup-close {
  padding: 4px;
}

.coupon-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 20px;
}

.coupon-empty,
.coupon-state {
  height: 100%;
  min-height: 320px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.coupon-state__text {
  color: #999999;
  font-size: 14px;
  line-height: 22px;
  text-align: center;
}

.coupon-state__button {
  min-width: 112px;
  height: 34px;
  margin-top: 16px;
  padding: 0 18px;
  border-radius: 17px;
  background: #FE2B54;
  color: #FFFFFF;
  font-size: 13px;
  line-height: 34px;
  text-align: center;
}

.coupon-item {
  display: flex;
  align-items: center;
  background: #FFFFFF;
  border-radius: 8px;
  margin: 12px 0;
  padding: 12px 0;
  position: relative;
  overflow: hidden;
}

.coupon-item-disabled {
}

.coupon-left {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 25%;
  text-align: center;
}

.coupon-type {
  position: absolute;
  top: 0;
  left: 0;
  color: #FFFFFF;
  font-size: 10px;
  padding: 2px 6px;
  border-bottom-right-radius: 8px;
  margin-bottom: 8px;
}

.coupon-amount {
  display: flex;
  align-items: baseline;
}

.amount-yuan {
  font-size: 16px;
  font-weight: bold;
}

.amount-number {
  font-size: 32px;
  font-weight: bold;
}

.coupon-condition {
  font-size: 12px;
  margin-top: 4px;
  line-height: 12px;
  text-align: center;
}

.coupon-right {
  flex: 1;
  padding: 0 12px;
  display: flex;
  flex-direction: column;
  justify-content: space-evenly;
  height: 66px;
  overflow: hidden;
  text-align: left;
}

.coupon-name {
  max-width: 268px;
  font-size: 14px;
  font-weight: bold;
  margin-bottom: 4px;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}

.coupon-desc {
  font-size: 12px;
  font-weight: 500;
  margin-bottom: 4px;
  max-width: calc(100% - 65px);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.coupon-validity {
  max-width: 268px;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}

.coupon-action {
  position: absolute;
  right: 20px;
}

.action-btn,
.disabled-btn {
  border: none;
  border-radius: 25px;
  color: #FFFFFF;
  font-size: 14px;
  padding: 6px 12px;
  white-space: nowrap;
  line-height: 1.2;
  background: #A7ACB6;
}

.action-btn {
  background: #FE2B54;
}

.coupon-popup-content {
  position: relative;
  background-size: 100% 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 352px;
  height: 434px;
  box-sizing: border-box;
  padding: 0 24px 13px 24px;
}

.coupon-popup-main {
  flex: 1;
  position: relative;
}

.coupon-name-section {
  margin-top: 81px;
  max-width: 220px;
}

.coupon-name-text {
  text-align: center;
  line-height: 18px;
  color: #6F333E;
  font-size: 18px;
  font-weight: bold;
  letter-spacing: 1px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
}

.coupon-amount-section {
  height: 113px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}

.coupon-amount-text {
  box-sizing: border-box;
  position: relative;
  height: 60px;
  padding-left: 15px;
  padding-bottom: 7px;
  font-weight: bold;
  font-size: 60px;
  color: #FE2B54;
  line-height: 60px;
  letter-spacing: 4px;
  text-align: center;
  font-style: normal;
  text-transform: none;
}

.coupon-currency-symbol-wrapper {
  position: absolute;
  height: 60px;
  left: -10px;
  display: flex;
  justify-content: center;
  align-items: flex-end;
}

.coupon-currency-symbol {
  height: 26px;
  font-weight: bold;
  font-size: 26px;
  color: #FE2B54;
  line-height: 26px;
  letter-spacing: 1px;
  padding-bottom: 6px;
}

.coupon-condition-section {
  position: absolute;
  bottom: 27px;
  left: 50%;
  transform: translateX(-50%);
}

.coupon-condition-container {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 26px;
  background: linear-gradient(96deg, #FFDAA1 0%, #FFC08C 100%);
  border-radius: 13px;
}

.coupon-condition-text {
  font-weight: bold;
  font-size: 12px;
  color: #AE4D13;
  line-height: 12px;
  text-align: center;
  white-space: nowrap;
  padding: 0 12px;
}

.coupon-button-section {
  width: 100%;
  height: 165px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}

.claim-button-container {
  width: 192px;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 48px;
  background: linear-gradient(83deg, #FFF7E6 0%, #FFDCC2 100%);
  box-shadow: 0 4px 20px rgba(221, 0, 2, 0.25);
  border-radius: 40px;
}

.claim-button-text {
  height: 20px;
  font-weight: 500;
  font-size: 20px;
  color: #FE2B54;
  line-height: 20px;
  text-align: left;
  font-style: normal;
  text-transform: none;
}

.claimed-button-container {
  width: 192px;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 48px;
  background: #F8F8F8;
  box-shadow: 0 4px 20px rgba(221, 0, 2, 0.25);
  border-radius: 40px;
}

.claimed-button-text {
  height: 20px;
  font-weight: 500;
  font-size: 20px;
  color: #999CA8;
  line-height: 20px;
  text-align: left;
  font-style: normal;
  text-transform: none;
}
</style>
