<!--
 * @module components/marketing/LotteryPopup
 * @description 直播抽奖弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间抽奖入口和弹窗组件，包含完整的抽奖流程：
 * 1. 抽奖入口按钮（侧边栏）
 * 2. 抽奖参与弹窗（未参与状态）
 * 3. 抽奖等待弹窗（参与后等待开奖）
 * 4. 中奖领奖弹窗（填写领奖信息）
 * 5. 未中奖弹窗（显示遗憾提示）
 * 6. 中奖名单弹窗（查看所有中奖用户）
 *
 * @features
 * - 转盘动画：参与后显示转盘旋转动画
 * - 倒计时等待：显示开奖倒计时
 * - 领奖表单：中奖后填写领奖信息
 * - 中奖名单：查看所有中奖用户
 * - 状态流转：未参与 → 参与成功 → 中奖/未中奖 → 领奖
 *-->
<template>
  <view class="lottery-feature">
    <view
      v-if="showLotteryEntry"
      class="lottery-entry"
      @tap="openLotteryPopup"
    >
      <view class="lottery-entry__badge">{{ lotteryEntryLabel }}</view>
      <view class="lottery-entry__title">抽奖</view>
    </view>

    <van-popup
      :show="popupVisible"
      round
      position="center"
      :close-on-click-overlay="false"
      custom-style="background: transparent;"
      @close="closePopup"
    >
      <view class="lottery-popup">
        <view v-if="isLotteryParticipating || isLotteryResolving || isLotterySubmitting" class="lottery-popup__loading">
          <van-loading color="#ff7c3f" />
        </view>

        <view class="lottery-popup__close" @tap="closePopup">×</view>

        <template v-if="lotteryStatus === JTLiveLotteryStatus.NotParticipate">
          <view class="lottery-popup__title">直播抽奖</view>
          <view class="lottery-popup__desc">
            {{ lotteryInfo?.livePrizeName || '点击参与本轮抽奖，开奖后可查看结果' }}
          </view>

          <view class="lottery-result-card">
            <view class="lottery-result-card__label">本轮奖品</view>
            <view class="lottery-result-card__value">
              {{ lotteryInfo?.livePrizeName || '-' }}
            </view>
          </view>

          <view class="lottery-popup__countdown">
            剩余 {{ formatCountdown(lotteryRemainingSeconds) }}
          </view>

          <view v-if="isLotteryResultSyncing" class="lottery-popup__sync-mask">
            <view class="lottery-popup__sync-title">结果同步中</view>
            <view class="lottery-popup__sync-desc">开奖结果同步中，请稍后重试</view>
          </view>

          <view v-if="lotteryPrizeList.length > 0" class="lottery-prize-list">
            <view
              v-for="(item, index) in lotteryPrizeList"
              :key="`${item.id || item.name || index}`"
              class="lottery-prize-list__item"
            >
              {{ item.text || item.name || '奖品' }}
            </view>
          </view>

          <view class="lottery-popup__actions">
            <view class="lottery-popup__button" @tap="participateLottery">
              立即参与抽奖
            </view>
          </view>
        </template>

        <template v-else-if="lotteryStatus === JTLiveLotteryStatus.ParticipateSuccess">
          <view class="lottery-popup__title">抽奖进行中</view>
          <view class="lottery-popup__desc">
            {{ lotteryInfo?.livePrizeName || '奖品即将揭晓' }}
          </view>

          <view class="lottery-wheel" :class="{ 'is-running': lotteryWheelStatus === JTLiveLotteryWheelStatus.Running }">
            <view class="lottery-wheel__center">抽奖</view>
          </view>

          <view class="lottery-popup__countdown">
            剩余 {{ formatCountdown(lotteryRemainingSeconds) }}
          </view>

          <view v-if="lotteryPrizeList.length > 0" class="lottery-prize-list">
            <view
              v-for="(item, index) in lotteryPrizeList"
              :key="`${item.id || item.name || index}`"
              class="lottery-prize-list__item"
            >
              {{ item.text || item.name || '奖品' }}
            </view>
          </view>
        </template>

        <template v-else-if="lotteryStatus === JTLiveLotteryStatus.WinPrize">
          <view class="lottery-popup__title">恭喜中奖</view>
          <view class="lottery-popup__desc">
            {{ lotteryResult?.prizeName || lotteryInfo?.livePrizeName || '请尽快填写领奖信息' }}
          </view>

          <view class="lottery-result-card">
            <view class="lottery-result-card__label">中奖奖品</view>
            <view class="lottery-result-card__value">
              {{ lotteryResult?.prizeName || lotteryInfo?.livePrizeName || '-' }}
            </view>
          </view>

          <view class="lottery-popup__actions">
            <view class="lottery-popup__button" @tap="openLotteryPrizeForm">
              填写领奖信息
            </view>
            <view
              v-if="canShowWinnerList"
              class="lottery-popup__text-button"
              @tap="openWinnerPanel"
            >
              查看中奖名单
            </view>
          </view>
        </template>

        <template v-else-if="lotteryStatus === JTLiveLotteryStatus.SubmitInfo">
          <view class="lottery-popup__title">填写领奖信息</view>
          <view class="lottery-popup__desc">
            {{ lotteryResult?.prizeName || lotteryInfo?.livePrizeName || '请填写领奖信息' }}
          </view>

          <scroll-view scroll-y class="lottery-form">
            <view
              v-for="(item, index) in formFields"
              :key="`${item.id || item.title || index}`"
              class="lottery-form__item"
            >
              <view class="lottery-form__label">
                {{ item.title || `字段${index + 1}` }}
                <text v-if="Number(item.isRequired || 0)" class="lottery-form__required">*</text>
              </view>
              <textarea
                v-model="item.value"
                class="lottery-form__textarea"
                maxlength="100"
                :placeholder="item.message || item.desc || '请输入内容'"
              />
            </view>
          </scroll-view>

          <view class="lottery-popup__actions">
            <view class="lottery-popup__button" @tap="submitLotteryPrize">
              提交领奖信息
            </view>
            <view
              v-if="canShowWinnerList"
              class="lottery-popup__text-button"
              @tap="openWinnerPanel"
            >
              查看中奖名单
            </view>
          </view>
        </template>

        <template v-else-if="lotteryStatus === JTLiveLotteryStatus.NotWinPrize">
          <view class="lottery-popup__title">很遗憾</view>
          <view class="lottery-popup__desc">本轮未中奖，下次再来试试</view>
          <view class="lottery-popup__actions">
            <view class="lottery-popup__button lottery-popup__button--ghost" @tap="closePopup">
              关闭
            </view>
          </view>
        </template>
      </view>
    </van-popup>

    <van-popup
      :show="showWinnerPanel"
      round
      position="bottom"
      @close="showWinnerPanel = false"
    >
      <view class="lottery-winner-panel">
        <view class="lottery-winner-panel__header">
          <view class="lottery-winner-panel__title">中奖名单</view>
          <view class="lottery-winner-panel__close" @tap="showWinnerPanel = false">×</view>
        </view>

        <view v-if="isLotteryWinnerListLoading" class="lottery-winner-panel__loading">
          <van-loading color="#ff7c3f" />
        </view>

        <scroll-view v-else scroll-y class="lottery-winner-panel__list">
          <view
            v-for="(item, index) in lotteryWinnerList"
            :key="`${item.id || item.nickname || index}`"
            class="lottery-winner-panel__item"
          >
            <view class="lottery-winner-panel__name">{{ item.nickname || '匿名用户' }}</view>
            <view class="lottery-winner-panel__prize">{{ item.prizeName || lotteryInfo?.livePrizeName || '-' }}</view>
          </view>

          <view v-if="lotteryWinnerList.length === 0" class="lottery-winner-panel__empty">
            暂无中奖名单
          </view>
        </scroll-view>
      </view>
    </van-popup>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import {
  JTLiveLotteryStatus,
  JTLiveLotteryWheelStatus,
  type JTLiveLotteryPrizeField,
} from '@/subPackages/JTLive/types/marketing'

type LotteryFormField = JTLiveLotteryPrizeField & {
  value?: string
}

const pageContext = useLiveRoomPageContext()

const showWinnerPanel = ref(false)
const formFields = ref<LotteryFormField[]>([])

const showLotteryEntry = computed(() => pageContext.showLotteryEntry.value)
const lotteryEntryLabel = computed(() => pageContext.lotteryEntryLabel.value)
const lotteryStatus = computed(() => pageContext.lotteryStatus.value)
const lotteryWheelStatus = computed(() => pageContext.lotteryWheelStatus.value)
const lotteryInfo = computed(() => pageContext.lotteryInfo.value)
const lotteryResult = computed(() => pageContext.lotteryResult.value)
const lotteryRemainingSeconds = computed(() => pageContext.lotteryRemainingSeconds.value)
const lotteryPrizeList = computed(() => pageContext.lotteryInfo.value?.prizes || [])
const lotteryWinnerList = computed(() => pageContext.lotteryWinnerList.value)
const isLotteryParticipating = computed(() => pageContext.isLotteryParticipating.value)
const isLotteryResolving = computed(() => pageContext.isLotteryResolving.value)
const isLotterySubmitting = computed(() => pageContext.isLotterySubmitting.value)
const isLotteryWinnerListLoading = computed(() => pageContext.isLotteryWinnerListLoading.value)
const canShowWinnerList = computed(() => Number(pageContext.lotteryInfo.value?.isShowWin || 0) === 1)
const isLotteryResultSyncing = computed(() => {
  return lotteryStatus.value === JTLiveLotteryStatus.ParticipateSuccess
    && lotteryRemainingSeconds.value <= 0
})

const popupVisible = computed({
  get: () => pageContext.showLotteryPopup.value,
  set: (value: boolean) => pageContext.handleLotteryPopupVisibleChange(value),
})

function formatCountdown(seconds: number) {
  const normalized = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(normalized / 60)
  const remainSeconds = normalized % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainSeconds).padStart(2, '0')}`
}

function openLotteryPopup() {
  pageContext.openLotteryPopup()
}

function closePopup() {
  popupVisible.value = false
}

function initFormFields() {
  formFields.value = pageContext.lotteryPrizeFields.value.map(item => ({
    ...item,
    value: '',
  }))
}

async function participateLottery() {
  await pageContext.handleParticipateLottery()
}

async function submitLotteryPrize() {
  await pageContext.handleSubmitLotteryPrize(formFields.value)
}

async function openLotteryPrizeForm() {
  const opened = await pageContext.handleOpenLotteryPrizeForm()
  if (opened) {
    initFormFields()
  }
}

async function openWinnerPanel() {
  showWinnerPanel.value = true
  await pageContext.handleLoadLotteryWinners()
}

watch(
  () => [popupVisible.value, lotteryStatus.value] as const,
  ([visible, status]) => {
    if (!visible) {
      return
    }

    if (status === JTLiveLotteryStatus.SubmitInfo) {
      initFormFields()
    }
  },
  { immediate: true },
)
</script>

<style scoped lang="scss">
.lottery-entry {
  position: absolute;
  right: 24rpx;
  top: 232rpx;
  z-index: 41;
  width: 136rpx;
  min-height: 136rpx;
  padding: 18rpx 12rpx;
  box-sizing: border-box;
  border-radius: 999rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  background: linear-gradient(180deg, #fff7dd 0%, #ffb04d 100%);
  box-shadow: 0 16rpx 36rpx rgba(255, 128, 41, 0.28);
}

.lottery-entry__badge {
  min-width: 86rpx;
  padding: 6rpx 12rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.88);
  color: #c85d17;
  font-size: 20rpx;
  font-weight: 700;
  text-align: center;
}

.lottery-entry__title {
  color: #7a2f00;
  font-size: 28rpx;
  font-weight: 700;
}

.lottery-popup {
  width: 640rpx;
  min-height: 680rpx;
  padding: 56rpx 40rpx 44rpx;
  box-sizing: border-box;
  position: relative;
  border-radius: 40rpx;
  overflow: hidden;
  background:
    radial-gradient(circle at top, rgba(255, 255, 255, 0.28), transparent 42%),
    linear-gradient(180deg, #fff7df 0%, #ffd387 100%);
}

.lottery-popup__loading {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.72);
}

.lottery-popup__close {
  position: absolute;
  top: 20rpx;
  right: 26rpx;
  color: rgba(122, 47, 0, 0.7);
  font-size: 52rpx;
  line-height: 1;
}

.lottery-popup__title {
  color: #8a3300;
  font-size: 46rpx;
  font-weight: 700;
  text-align: center;
}

.lottery-popup__desc {
  margin-top: 20rpx;
  color: #8a5a25;
  font-size: 26rpx;
  line-height: 1.6;
  text-align: center;
}

.lottery-wheel {
  width: 320rpx;
  height: 320rpx;
  margin: 40rpx auto 0;
  border-radius: 50%;
  position: relative;
  border: 16rpx solid rgba(255, 255, 255, 0.9);
  box-shadow: inset 0 0 0 18rpx rgba(255, 158, 69, 0.26);
  background:
    conic-gradient(from 0deg, #ffb84d 0deg 60deg, #fff2cc 60deg 120deg, #ffb84d 120deg 180deg, #fff2cc 180deg 240deg, #ffb84d 240deg 300deg, #fff2cc 300deg 360deg);
}

.lottery-wheel.is-running {
  animation: lottery-rotate 2s linear infinite;
}

.lottery-wheel__center {
  position: absolute;
  inset: 86rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #ff7c3f 0%, #ff5a1f 100%);
  color: #fff;
  font-size: 36rpx;
  font-weight: 700;
}

.lottery-popup__countdown {
  margin-top: 28rpx;
  color: #d34f00;
  font-size: 28rpx;
  font-weight: 700;
  text-align: center;
}

.lottery-popup__sync-mask {
  position: absolute;
  top: 96rpx;
  right: 40rpx;
  bottom: 44rpx;
  left: 40rpx;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
  border-radius: 32rpx;
  background: rgba(255, 247, 223, 0.96);
  text-align: center;
}

.lottery-popup__sync-title {
  color: #8a3300;
  font-size: 42rpx;
  font-weight: 700;
}

.lottery-popup__sync-desc {
  color: #8a5a25;
  font-size: 26rpx;
  line-height: 1.6;
}

.lottery-prize-list {
  margin-top: 28rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  justify-content: center;
}

.lottery-prize-list__item {
  padding: 10rpx 18rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.72);
  color: #8a4a11;
  font-size: 22rpx;
}

.lottery-result-card {
  margin-top: 36rpx;
  padding: 28rpx;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.72);
}

.lottery-result-card__label {
  color: #af7d4d;
  font-size: 22rpx;
  text-align: center;
}

.lottery-result-card__value {
  margin-top: 12rpx;
  color: #8a3300;
  font-size: 34rpx;
  font-weight: 700;
  text-align: center;
}

.lottery-form {
  height: 360rpx;
  margin-top: 28rpx;
}

.lottery-form__item + .lottery-form__item {
  margin-top: 20rpx;
}

.lottery-form__label {
  color: #8a3300;
  font-size: 24rpx;
  font-weight: 600;
}

.lottery-form__required {
  color: #ff5a1f;
  margin-left: 8rpx;
}

.lottery-form__textarea {
  width: 100%;
  min-height: 108rpx;
  margin-top: 12rpx;
  padding: 20rpx 24rpx;
  box-sizing: border-box;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.86);
  color: #4f2e15;
  font-size: 26rpx;
}

.lottery-popup__actions {
  margin-top: 36rpx;
}

.lottery-popup__button {
  width: 100%;
  height: 92rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #ff7c3f 0%, #ff571b 100%);
  color: #fff;
  font-size: 30rpx;
  font-weight: 700;
}

.lottery-popup__button--ghost {
  background: linear-gradient(180deg, #ffb04d 0%, #ff8e2d 100%);
}

.lottery-popup__text-button {
  margin-top: 20rpx;
  color: #a14a15;
  font-size: 24rpx;
  text-align: center;
}

.lottery-winner-panel {
  height: 560rpx;
  padding: 32rpx 28rpx;
  box-sizing: border-box;
}

.lottery-winner-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.lottery-winner-panel__title {
  color: #40210f;
  font-size: 32rpx;
  font-weight: 700;
}

.lottery-winner-panel__close {
  color: rgba(64, 33, 15, 0.7);
  font-size: 46rpx;
  line-height: 1;
}

.lottery-winner-panel__loading {
  height: 420rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.lottery-winner-panel__list {
  height: 440rpx;
  margin-top: 24rpx;
}

.lottery-winner-panel__item {
  padding: 22rpx 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 2rpx solid rgba(64, 33, 15, 0.08);
}

.lottery-winner-panel__name,
.lottery-winner-panel__prize {
  color: #40210f;
  font-size: 26rpx;
}

.lottery-winner-panel__empty {
  padding-top: 120rpx;
  color: #8d8d8d;
  font-size: 24rpx;
  text-align: center;
}

@keyframes lottery-rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
