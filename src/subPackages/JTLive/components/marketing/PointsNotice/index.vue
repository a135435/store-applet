<!--
 * @module components/marketing/PointsNotice
 * @description 积分到账通知组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间积分到账通知弹窗，用于展示：
 * - 首次观看礼积分
 * - 今日完播积分
 * - 连续完播积分
 *
 * @features
 * - 多类型展示：首次观看/今日完播/连续完播三种类型
 * - 积分金额：显示到账积分数量
 * - 自动关闭：点击按钮关闭弹窗
 * - 类型文案：根据类型显示不同的提示文案
 -->
<template>
  <van-overlay
    :show="popupShow"
    z-index="999"
  >
    <view class="overlay-center">
      <view class="count-down-time-popup popup-container">
        <view
          class="reward-container"
          :style="{ backgroundImage: `url(${LiveBgHbV2})` }"
        >
          <template v-if="currentNotice.points > 0">
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get">
              <view class="hb_get_info">{{ rewardNoticeText }}</view>
              <view class="hb_get_money">
                <text class="money-amount">{{ currentNotice.points }}</text>
                <text class="hb_get_money_unit">积分</text>
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closePopup">开心收下</view>
            </view>
          </template>

          <template v-else>
            <view class="hb_tit">观看奖励</view>
            <view class="hb_get">
              <view class="hb_get_info reward-empty">
                {{ currentNotice.description || '当前暂无新的积分奖励' }}
              </view>
            </view>
            <view class="konw">
              <view class="knowBtn" @tap.stop="closePopup">继续观看</view>
            </view>
          </template>
        </view>

        <view class="clearable1-icon">
          <image class="clearable1-icon-img" :src="ClearableIcon1Src" mode="aspectFit" @tap="closePopup" />
        </view>
      </view>
    </view>
  </van-overlay>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { JTLivePointsNoticeType } from '@/subPackages/JTLive/types/marketing'
import type { JTLivePointsNoticeItem } from '@/subPackages/JTLive/types/marketing'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'
import ClearableIcon1Src from '@/static/images/opt/clearable1.png'
import LiveBgHbV2 from '@/static/images/opt/liveBgHb_V2.png'

const pageContext = useLiveRoomPageContext()
const popupShow = computed(() => pageContext.showPointsNotice.value)

const currentNotice = computed<JTLivePointsNoticeItem>(() => {
  return pageContext.pointsNoticeData.value || {
    type: JTLivePointsNoticeType.FirstTimeViewing,
    label: '积分奖励',
    description: '积分已到账，可在个人中心或商城查看',
    points: 0,
  }
})

const rewardNoticeText = computed(() => {
  switch (currentNotice.value.type) {
    case JTLivePointsNoticeType.Completion:
      return '恭喜您获得积分奖励'
    case JTLivePointsNoticeType.ContinuousCompletion:
      return `恭喜您获得连续完播${extractContinuousDays(currentNotice.value.label)}天积分`
    default:
      return '恭喜您获得首次观看礼积分'
  }
})

function extractContinuousDays(label: string) {
  const matched = String(label || '').match(/\d+/)
  return matched?.[0] || '0'
}

function closePopup() {
  pageContext.handlePointsNoticeVisibleChange(false)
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

.count-down-time-popup {
  background: none;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  position: relative;
}

.reward-container {
  width: 235px;
  height: 294px;
  display: flex;
  flex-direction: column;
  align-items: center;
  background-repeat: no-repeat;
  background-size: 100% 100%;
  box-sizing: border-box;
  position: relative;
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
</style>
