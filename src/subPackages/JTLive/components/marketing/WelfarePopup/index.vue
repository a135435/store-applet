<!--
 * @module components/marketing/WelfarePopup
 * @description 直播福袋弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间福袋入口和弹窗组件，包含完整的福袋互动流程：
 * 1. 福袋入口按钮（侧边栏）
 * 2. 福袋参与弹窗（未参与状态）
 * 3. 福袋等待弹窗（参与后等待开奖）
 * 4. 中奖领奖弹窗（填写领奖信息）
 * 5. 未中奖弹窗（显示遗憾提示）
 * 6. 中奖名单弹窗（查看所有中奖用户）
 *
 * @features
 * - 入口按钮：侧边栏福袋入口，显示状态标签
 * - 参与倒计时：显示开奖倒计时
 * - 评论提示：提示需要发送的评论内容
 * - 领奖表单：中奖后填写领奖信息（动态字段）
 * - 中奖名单：查看所有中奖用户（底部弹出面板）
 * - 状态流转：未参与 → 参与成功 → 中奖/未中奖 → 领奖
 * - 结果同步：开奖后结果同步等待状态
 * - 加载遮罩：参与和提交时显示 loading
 *
 * @state-flow
 * 1. 入口显示：IM推送福袋信息，显示入口按钮
 * 2. 点击参与：调用参与接口，进入等待状态
 * 3. 开奖倒计时：显示剩余等待时间
 * 4. 开奖结果：IM推送结果，显示中奖/未中奖
 * 5. 填写领奖：中奖用户填写领奖信息
 * 6. 提交完成：领奖信息提交成功
 -->
<template>
  <view class="welfare-feature">
    <view
      v-if="showWelfareEntry"
      class="welfare-entry"
      @tap="openWelfarePopup"
    >
      <view class="welfare-entry__badge">{{ welfareEntryLabel }}</view>
      <view class="welfare-entry__title">福袋</view>
    </view>

    <van-popup
      :show="popupVisible"
      round
      position="center"
      :close-on-click-overlay="false"
      custom-style="background: transparent;"
      @close="closePopup"
    >
      <view class="welfare-popup">
        <view v-if="isWelfareJoining || isWelfareSubmitting" class="welfare-popup__loading">
          <van-loading color="#ff5a63" />
        </view>

        <view class="welfare-popup__close" @tap="closePopup">×</view>

        <template
          v-if="welfareStatus === JTLiveWelfareStatus.NotParticipate || welfareStatus === JTLiveWelfareStatus.ParticipateSuccess"
        >
          <view class="welfare-popup__title">直播福袋</view>
          <view class="welfare-popup__desc">
            {{ welfareInfo?.name || '参与福袋互动，开奖后可领取奖励' }}
          </view>

          <view class="welfare-prize-card">
            <view class="welfare-prize-card__name">{{ welfareInfo?.name || '-' }}</view>
            <view class="welfare-prize-card__meta">
              <text v-if="Number(welfareInfo?.number || 0) > 0">共 {{ welfareInfo?.number || 0 }} 份</text>
              <text v-if="Number(welfareInfo?.isShowParticipants || 0) === 1">
                {{ welfareInfo?.participants || 0 }} 人已参与
              </text>
            </view>
          </view>

          <view class="welfare-countdown">
            <view class="welfare-countdown__value">{{ formatCountdown(welfareRemainingSeconds) }}</view>
            <view class="welfare-countdown__label">后开奖</view>
          </view>

          <view v-if="isWelfareResultSyncing" class="welfare-popup__sync-mask">
            <view class="welfare-popup__sync-title">结果同步中</view>
            <view class="welfare-popup__sync-desc">开奖结果同步中，请稍后重试</view>
          </view>

          <view class="welfare-comment-tip">
            发送评论：
            <text class="welfare-comment-tip__value">{{ welfareInfo?.comment || '-' }}</text>
          </view>

          <view class="welfare-popup__actions">
            <view
              v-if="welfareStatus === JTLiveWelfareStatus.NotParticipate"
              class="welfare-popup__button"
              @tap="joinWelfare"
            >
              立即参与
            </view>
            <view
              v-else
              class="welfare-popup__button welfare-popup__button--ghost"
              @tap="closePopup"
            >
              已参与，等待开奖
            </view>
          </view>
        </template>

        <template v-else-if="welfareStatus === JTLiveWelfareStatus.WinPrize">
          <view class="welfare-popup__title">恭喜中奖</view>
          <view class="welfare-popup__desc">
            {{ welfareInfo?.name || '请尽快填写领奖信息' }}
          </view>

          <view class="welfare-prize-card welfare-prize-card--win">
            <view class="welfare-prize-card__label">中奖奖品</view>
            <view class="welfare-prize-card__name">{{ welfareInfo?.name || '-' }}</view>
          </view>

          <view class="welfare-popup__actions">
            <view class="welfare-popup__button" @tap="openWelfarePrizeForm">
              填写领奖信息
            </view>
            <view class="welfare-popup__text-button" @tap="openWinnerPanel">
              查看中奖名单
            </view>
          </view>
        </template>

        <template v-else-if="welfareStatus === JTLiveWelfareStatus.SubmitInfo">
          <view class="welfare-popup__title">填写领奖信息</view>
          <view class="welfare-popup__desc">
            {{ welfareInfo?.name || '请填写领奖信息' }}
          </view>

          <scroll-view scroll-y class="welfare-form">
            <view
              v-for="(item, index) in formFields"
              :key="`${item.id || item.title || index}`"
              class="welfare-form__item"
            >
              <view class="welfare-form__label">
                {{ item.title || `字段${index + 1}` }}
                <text v-if="Number(item.isRequired || 0)" class="welfare-form__required">*</text>
              </view>
              <textarea
                v-model="item.value"
                class="welfare-form__textarea"
                maxlength="100"
                :placeholder="item.desc || '请输入内容'"
              />
            </view>
          </scroll-view>

          <view class="welfare-popup__actions">
            <view class="welfare-popup__button" @tap="submitWelfarePrize">
              提交领奖信息
            </view>
            <view class="welfare-popup__text-button" @tap="openWinnerPanel">
              查看中奖名单
            </view>
          </view>
        </template>

        <template v-else-if="welfareStatus === JTLiveWelfareStatus.NotWinPrize">
          <view class="welfare-popup__title">很遗憾</view>
          <view class="welfare-popup__desc">本次福袋未中奖，继续关注后续福利</view>
          <view class="welfare-popup__actions">
            <view class="welfare-popup__button welfare-popup__button--ghost" @tap="closePopup">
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
      <view class="welfare-winner-panel">
        <view class="welfare-winner-panel__header">
          <view class="welfare-winner-panel__title">中奖名单</view>
          <view class="welfare-winner-panel__close" @tap="showWinnerPanel = false">×</view>
        </view>

        <view v-if="isWelfareWinnerListLoading" class="welfare-winner-panel__loading">
          <van-loading color="#ff5a63" />
        </view>

        <scroll-view v-else scroll-y class="welfare-winner-panel__list">
          <view
            v-for="(item, index) in welfareWinnerList"
            :key="`${item.userId || item.id || item.nickname || index}`"
            class="welfare-winner-panel__item"
          >
            {{ getWinnerDisplayName(item) }}
          </view>

          <view v-if="welfareWinnerList.length === 0" class="welfare-winner-panel__empty">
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
  JTLiveWelfareStatus,
  type JTLiveWelfareField,
  type JTLiveWelfareWinner,
} from '@/subPackages/JTLive/types/marketing'

type WelfareFormField = JTLiveWelfareField & {
  value?: string
}

const pageContext = useLiveRoomPageContext()

const showWinnerPanel = ref(false)
const formFields = ref<WelfareFormField[]>([])

const showWelfareEntry = computed(() => pageContext.showWelfareEntry.value)
const welfareEntryLabel = computed(() => pageContext.welfareEntryLabel.value)
const welfareStatus = computed(() => pageContext.welfareStatus.value)
const welfareInfo = computed(() => pageContext.welfareInfo.value)
const welfareRemainingSeconds = computed(() => pageContext.welfareRemainingSeconds.value)
const isWelfareJoining = computed(() => pageContext.isWelfareJoining.value)
const isWelfareSubmitting = computed(() => pageContext.isWelfareSubmitting.value)
const welfareWinnerList = computed(() => pageContext.welfareWinnerList.value)
const isWelfareWinnerListLoading = computed(() => pageContext.isWelfareWinnerListLoading.value)
const isWelfareResultSyncing = computed(() => {
  return welfareStatus.value === JTLiveWelfareStatus.ParticipateSuccess
    && welfareRemainingSeconds.value <= 0
})

const popupVisible = computed({
  get: () => pageContext.showWelfarePopup.value,
  set: (value: boolean) => pageContext.handleWelfarePopupVisibleChange(value),
})

function formatCountdown(seconds: number) {
  const normalized = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(normalized / 60)
  const remainSeconds = normalized % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainSeconds).padStart(2, '0')}`
}

function openWelfarePopup() {
  pageContext.openWelfarePopup()
}

function closePopup() {
  popupVisible.value = false
}

function initFormFields() {
  formFields.value = pageContext.welfarePrizeFields.value.map(item => ({
    ...item,
    value: '',
  }))
}

async function joinWelfare() {
  await pageContext.handleJoinWelfare()
}

function openWelfarePrizeForm() {
  initFormFields()
  pageContext.handleOpenWelfarePrizeForm()
}

async function submitWelfarePrize() {
  await pageContext.handleSubmitWelfarePrize(formFields.value)
}

async function openWinnerPanel() {
  showWinnerPanel.value = true
  await pageContext.handleLoadWelfareWinners()
}

function getWinnerDisplayName(item: JTLiveWelfareWinner) {
  return item.nickname
    || item.userName
    || item.userId
    || (item.id == null ? '--' : String(item.id))
}

watch(
  () => [popupVisible.value, welfareStatus.value] as const,
  ([visible, status]) => {
    if (!visible) {
      return
    }

    if (status === JTLiveWelfareStatus.SubmitInfo) {
      initFormFields()
    }
  },
  { immediate: true },
)
</script>

<style scoped lang="scss">
.welfare-entry {
  position: absolute;
  right: 24rpx;
  top: 388rpx;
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
  background: linear-gradient(180deg, #fff2f4 0%, #ff8d94 100%);
  box-shadow: 0 16rpx 36rpx rgba(255, 90, 99, 0.24);
}

.welfare-entry__badge {
  min-width: 86rpx;
  padding: 6rpx 12rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.88);
  color: #c23447;
  font-size: 20rpx;
  font-weight: 700;
  text-align: center;
}

.welfare-entry__title {
  color: #861b2c;
  font-size: 28rpx;
  font-weight: 700;
}

.welfare-popup {
  width: 640rpx;
  min-height: 680rpx;
  padding: 56rpx 40rpx 44rpx;
  box-sizing: border-box;
  position: relative;
  border-radius: 40rpx;
  overflow: hidden;
  background:
    radial-gradient(circle at top, rgba(255, 255, 255, 0.24), transparent 42%),
    linear-gradient(180deg, #fff5f6 0%, #ffc4bf 100%);
}

.welfare-popup__loading {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.72);
}

.welfare-popup__close {
  position: absolute;
  top: 20rpx;
  right: 26rpx;
  color: rgba(134, 27, 44, 0.7);
  font-size: 52rpx;
  line-height: 1;
}

.welfare-popup__title {
  color: #a22434;
  font-size: 46rpx;
  font-weight: 700;
  text-align: center;
}

.welfare-popup__desc {
  margin-top: 20rpx;
  color: #8f4750;
  font-size: 26rpx;
  line-height: 1.6;
  text-align: center;
}

.welfare-prize-card {
  margin-top: 34rpx;
  padding: 30rpx 28rpx;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.76);
}

.welfare-prize-card__label {
  color: #b17179;
  font-size: 22rpx;
  text-align: center;
}

.welfare-prize-card__name {
  color: #7a1f2d;
  font-size: 34rpx;
  font-weight: 700;
  text-align: center;
}

.welfare-prize-card__meta {
  margin-top: 14rpx;
  display: flex;
  justify-content: center;
  gap: 16rpx;
  color: #a85e67;
  font-size: 22rpx;
}

.welfare-prize-card--win {
  margin-top: 40rpx;
}

.welfare-countdown {
  margin-top: 32rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.welfare-countdown__value {
  color: #d93649;
  font-size: 72rpx;
  font-weight: 700;
}

.welfare-countdown__label {
  margin-top: 10rpx;
  color: #9d5660;
  font-size: 24rpx;
}

.welfare-popup__sync-mask {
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
  background: rgba(255, 245, 246, 0.96);
  text-align: center;
}

.welfare-popup__sync-title {
  color: #a22434;
  font-size: 42rpx;
  font-weight: 700;
}

.welfare-popup__sync-desc {
  color: #8f4750;
  font-size: 26rpx;
  line-height: 1.6;
}

.welfare-comment-tip {
  margin-top: 28rpx;
  padding: 24rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.72);
  color: #8f4750;
  font-size: 24rpx;
  line-height: 1.6;
}

.welfare-comment-tip__value {
  color: #c23447;
  font-weight: 700;
}

.welfare-form {
  height: 360rpx;
  margin-top: 28rpx;
}

.welfare-form__item + .welfare-form__item {
  margin-top: 20rpx;
}

.welfare-form__label {
  color: #8b2132;
  font-size: 24rpx;
  font-weight: 600;
}

.welfare-form__required {
  color: #ff5a63;
  margin-left: 8rpx;
}

.welfare-form__textarea {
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

.welfare-popup__actions {
  margin-top: 36rpx;
}

.welfare-popup__button {
  width: 100%;
  height: 92rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #ff6972 0%, #ff4d57 100%);
  color: #fff;
  font-size: 30rpx;
  font-weight: 700;
}

.welfare-popup__button--ghost {
  background: linear-gradient(180deg, #ff9da3 0%, #ff7a83 100%);
}

.welfare-popup__text-button {
  margin-top: 20rpx;
  color: #a22434;
  font-size: 24rpx;
  text-align: center;
}

.welfare-winner-panel {
  height: 560rpx;
  padding: 32rpx 28rpx;
  box-sizing: border-box;
}

.welfare-winner-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.welfare-winner-panel__title {
  color: #40210f;
  font-size: 32rpx;
  font-weight: 700;
}

.welfare-winner-panel__close {
  color: rgba(64, 33, 15, 0.7);
  font-size: 46rpx;
  line-height: 1;
}

.welfare-winner-panel__loading {
  height: 420rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.welfare-winner-panel__list {
  height: 440rpx;
  margin-top: 24rpx;
}

.welfare-winner-panel__item {
  padding: 22rpx 0;
  color: #40210f;
  font-size: 26rpx;
  border-bottom: 2rpx solid rgba(64, 33, 15, 0.08);
}

.welfare-winner-panel__empty {
  padding-top: 120rpx;
  color: #8d8d8d;
  font-size: 24rpx;
  text-align: center;
}
</style>
