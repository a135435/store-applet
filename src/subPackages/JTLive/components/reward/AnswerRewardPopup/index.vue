<!--
 * @module components/reward/AnswerRewardPopup
 * @description 答题奖励弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间答题考核正确后的奖励展示弹窗，支持：
 * 1. 答题红包奖励（纯红包模式）
 * 2. 答题积分奖励（纯积分模式）
 * 3. 答题红包+积分组合奖励
 * 4. 新会员奖励叠加
 * 5. 连续答题正确奖励
 *
 * @features
 * - 双模式展示：van-popup（积分模式）和 van-overlay（红包模式）
 * - 奖励组合：红包+积分+新会员奖励的组合展示
 * - 连续奖励：连续答题正确天数提示
 * - 用户信息：显示答题用户和时间
 * - 动态背景：答题正确背景图
 * - 红包卡片：纯红包模式使用特殊红包卡片样式
 * - 金额格式化：整数不显示小数位，小数显示两位
 * - 提示文案：积分查看位置提示
 *
 * @reward-data
 * - answerMoney: 答题红包金额
 * - answerPoint: 答题积分数量
 * - continuousAnswerPoint: 连续答题积分
 * - continuousAnswerDay: 连续答题天数
 * - newMemberMoney: 新会员奖励金额
 * - answerTimestamp: 答题时间戳
 -->
<template>
  <view>
    <van-popup
      v-if="!isOnlyHbText"
      :show="popupShow"
      round
      :custom-style="customStyle"
      :close-on-click-overlay="false"
      @close="closePopup"
    >
      <view class="icon-wrapper">
        <view class="answer-title success">
          <view class="userinfo">
            <text class="title-info">
              {{ popupTimeText }} {{ popupUserName }}
            </text>
          </view>
          <text class="title-text">{{ popupTitle }}</text>
        </view>
        <p class="answer-content answer-content-title success">
          {{ popupLabel }}
        </p>
        <view style="display: inline-block; margin-top: 10px;">
          <text class="money-point-text">
            {{ popupRewardText }}
          </text>
        </view>
      </view>

      <view class="btn-wrapper">
        <view class="answer-btn-wrapper">
          <view class="answer-btn-keep-learn" @click="closePopup">
            <text style="color: #FF4D00;">继续学习</text>
          </view>
        </view>
        <view class="answer-btn-wrapper-sub-content">
          <text v-if="!isOnlyHbText" class="answer-btn-wrapper-sub-content-text">
            积分可在个人中心查看数额和使用方法
          </text>
        </view>
      </view>

      <view class="close-btn">
        <image :src="CloseIconSrc" @click="closePopup" />
      </view>
    </van-popup>

    <van-overlay
      v-else
      :show="popupShow"
      z-index="999"
    >
      <view class="hb-overlay">
        <view
          class="hb-card"
          :style="{ background: `url(${CorrectHbBg})`, height: '589px', width: '338px', backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }"
        >
          <view style="margin-top: 250px;">
            <p class="hb-card__title">恭喜考核正确</p>
          </view>
          <view class="hb-card__content">
            <view class="hb-card__id-row">
              <p class="hb-card__id">
                ID:{{ popupUserId }}
              </p>
            </view>
            <view class="hb-card__amount-panel">
              <view class="hb-card__amount-wrapper">
                <view class="hb-card__amount">
                  <view class="hb-card__amount-text">
                    {{ popupMoney }}
                  </view>
                  <view class="hb-card__currency">
                    <span>￥</span>
                  </view>
                </view>
              </view>
              <view class="hb-card__meta">
                <span class="hb-card__meta-item">{{ popupUserId }}</span>
                <span class="hb-card__meta-item hb-card__meta-item--time">
                  <span class="hb-card__meta-divider" />
                  {{ popupTimeText }}
                </span>
              </view>
            </view>
          </view>
          <view class="hb-card__btn" @click.stop="closePopup">
            <p class="hb-card__btn-text">开心收下</p>
          </view>
          <view class="close-btn">
            <image :src="CloseIconSrc" @click="closePopup" />
          </view>
        </view>
      </view>
    </van-overlay>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import dayjs from 'dayjs'
import CloseIconSrc from '@/static/images/popup/closeBtn.png'
import answerCorrectBg from '@/static/images/popup/answerCorrectBg.png'
import CorrectHbBg from '@/static/images/popup/correctHbBg.png'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'

const pageContext = useLiveRoomPageContext()
const userStore = useUserStoreWithoutSetup()

const popupShow = computed(() => pageContext.showAnswerRewardPopup.value)
const popupRewardData = computed(() => pageContext.answerRewardData.value)

const popupUserName = computed(() => userStore.userInfo?.name || '')
const popupUserId = computed(() => String(userStore.userInfo?.number || userStore.userInfo?.id || '--'))
const popupTimeText = computed(() => {
  const timestamp = Number(popupRewardData.value.answerTimestamp || 0)
  return dayjs(timestamp > 0 ? timestamp : undefined).format('YYYY-MM-DD HH:mm')
})

const popupMoney = computed(() => {
  const money = Number(popupRewardData.value.answerMoney || 0)
  return Number.isInteger(money) ? `${money}` : money.toFixed(2)
})

const popupRewardText = computed(() => {
  const parts: string[] = []
  const money = Number(popupRewardData.value.answerMoney || 0)
  const newMemberMoney = Number(popupRewardData.value.newMemberMoney || 0)
  const pointCount = Number(popupRewardData.value.answerPoint || 0) + Number(popupRewardData.value.continuousAnswerPoint || 0)

  // 新会员奖励（如果有）
  if (newMemberMoney > 0) {
    parts.push(`新会员${newMemberMoney}元`)
  }

  // 答题奖励
  if (money > 0) {
    parts.push(`${popupMoney.value}元`)
  }

  if (pointCount > 0) {
    parts.push(`${pointCount}积分`)
  }

  return parts.join('+')
})

const popupTitle = computed(() => {
  if (Number(popupRewardData.value.continuousAnswerPoint || 0) > 0 && Number(popupRewardData.value.continuousAnswerDay || 0) > 0) {
    return `恭喜连续${Number(popupRewardData.value.continuousAnswerDay || 0)}天正确`
  }

  return '恭喜考核正确'
})

const popupLabel = computed(() => {
  return isOnlyPointText.value ? '积分' : '奖励'
})

const isOnlyPointText = computed(() => {
  return !popupRewardText.value.includes('元')
})

const isOnlyHbText = computed(() => {
  return !popupRewardText.value.includes('积分')
})

const customStyle = computed(() => {
  return `padding: 320rpx; overflow: visible; background-size: 100% 100%; background-image: url("${answerCorrectBg}");`
})

function closePopup() {
  pageContext.handleAnswerRewardPopupVisibleChange(false)
}
</script>

<style scoped lang="less">
@import "@/styles/defaultVar.less";

:deep(.icon-wrapper) {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  box-sizing: border-box;
  padding: 32rpx;
  height: 100%;

  .userinfo {
    color: #666;
    font-size: 24rpx;
    font-weight: 400;
    margin-top: 20rpx;
    line-height: 40rpx;
  }

  .answer-title {
    font-weight: 500;
    font-size: 44rpx;

    &.success {
      color: #003887;
    }
  }

  .answer-content {
    font-weight: 500;
    font-size: 44rpx;
    color: #666666;
    margin-bottom: 20rpx;

    &.success {
      color: #1677FF;
    }
  }
}

:deep(.close-btn) {
  width: 80rpx;
  height: 80rpx;
  position: absolute;
  bottom: -120rpx;
  left: 50%;
  transform: translateX(-50%);

  image {
    width: 100%;
    height: 100%;
  }
}

:deep(.btn-wrapper) {
  position: absolute;
  width: 100%;
  bottom: 32rpx;
  left: 0;
  padding: 0 32rpx;
  box-sizing: border-box;
}

.title-info {
  display: inline-block;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.title-text {
  font-weight: 600;
  font-size: 52rpx;
  color: #003887;
  text-align: left;
  font-style: normal;
  text-transform: none;
}

.money-point-text {
  font-weight: 600;
  font-size: 44rpx;
  color: #FF4D00;
  font-family: Bebas Neue, Bebas Neue;
}

.answer-content-title {
  margin-top: 20rpx;
  font-weight: 700;
  font-size: 34rpx !important;
  color: #FF4D00 !important;
}

.answer-btn-wrapper {
  display: flex;
  flex-direction: row;
  justify-content: space-evenly;
}

.answer-btn-keep-learn {
  display: flex;
  width: 176rpx;
  height: 64rpx;
  background: #ffede5;
  border-radius: 999px;
  align-items: center;
  justify-content: center;
  padding: 4rpx 24rpx;
}

.answer-btn-wrapper-sub-content {
  margin-top: 16rpx;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;

  .answer-btn-wrapper-sub-content-text {
    font-weight: 400;
    font-size: 28rpx;
    color: #999999;
    line-height: 44rpx;
    text-align: left;
    font-style: normal;
    text-transform: none;
  }
}

.hb-overlay {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 0;
  background: transparent;
  overflow: initial;
  height: 100%;
  width: 100%;
}

.hb-card {
  margin-top: -100px;
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
}

.hb-card__title {
  height: 24px;
  font-weight: bold;
  font-size: 34px;
  color: #FFFFFF;
  line-height: 24px;
  letter-spacing: 2px;
  text-align: center;
}

.hb-card__content {
  margin-top: 27px;
  width: 249px;
  background: rgba(255, 255, 255, 0.5);
  border-radius: 20px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.hb-card__id-row {
  height: 34px;
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}

.hb-card__id {
  font-weight: 500;
  font-size: 14px;
  color: #FE2B54;
  line-height: 34px;
  text-align: center;
}

.hb-card__amount-panel {
  flex: 1;
  min-height: 120px;
  background: #fff;
  border-radius: 20px 20px 0 0;
  padding: 12px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}

.hb-card__amount-wrapper {
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  box-sizing: border-box;
}

.hb-card__amount {
  font-weight: 900;
  font-size: 76px;
  color: #FE2B54;
  position: relative;
}

.hb-card__amount-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 200px;
}

.hb-card__currency {
  position: absolute;
  left: -27px;
  bottom: 0;

  span {
    width: 18px;
    height: 24px;
    font-weight: bold;
    font-size: 26px;
    color: #FE2B54;
    line-height: 24px;
    letter-spacing: 1px;
  }
}

.hb-card__meta {
  width: 100%;
  height: auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
}

.hb-card__meta-item {
  height: 24px;
  font-weight: 500;
  font-size: 14px;
  color: #99747B;
  line-height: 24px;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 180px;
}

.hb-card__meta-item--time {
  display: flex;
  align-items: center;
}

.hb-card__meta-divider {
  display: inline-block;
  width: 0;
  height: 11px;
  border: 1px solid #9C9C9C;
  background: #333333;
  margin: 0 8px;
}

.hb-card__btn {
  position: absolute;
  bottom: 27px;
  width: 249px;
  height: 56px;
  background: linear-gradient(139deg, #FF7916 0%, #F96B30 62%, #FE3993 100%);
  border-radius: 20px;
  display: flex;
  justify-content: center;
  align-items: center;
}

.hb-card__btn-text {
  width: 84px;
  height: 24px;
  font-weight: bold;
  font-size: 20px;
  color: #FFFFFF;
  line-height: 24px;
  letter-spacing: 1px;
  text-align: center;
}
</style>
