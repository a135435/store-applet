<!--
 * @module components/feedback/FeedbackButton
 * @description FeedbackButton 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * FeedbackButton 功能组件
 -->
<template>
  <view
    v-if="showFeedbackEntry"
    class="feedback-entry"
    :style="feedbackIconStyle"
    @tap="handleOpenFeedback"
  >
    <image class="feedback-entry__icon" :src="complainBtnSrc" mode="aspectFit" />
  </view>

  <van-popup
    v-model:show="showFeedbackPopup"
    position="bottom"
    round
    custom-style="height: 70%; width: 100%; background: #fff;"
  >
    <view class="popup-container">
      <view class="popup-title">
        <text>投诉反馈</text>
        <van-icon name="close" class="close-btn" size="50rpx" color="#999999" @click="showFeedbackPopup = false" />
      </view>
      <view class="popup-content">
        <van-cell-group>
          <van-cell
            v-for="option in complaintOptionsList"
            :key="option.value"
            :title="option.label"
            is-link
            @click="handleSelectParent(option)"
          />
        </van-cell-group>
      </view>
    </view>
  </van-popup>

  <van-popup
    v-model:show="showFeedbackSubmitPopup"
    position="bottom"
    round
    custom-style="height: 70%; width: 100%; background: #fff;"
  >
    <view class="popup-container">
      <view class="popup-title">
        <van-icon name="close" class="close-btn" color="#999999" size="50rpx" @click="showFeedbackSubmitPopup = false" />
      </view>
      <view class="popup-content">
        <view class="sub-popup-title">{{ selectedParentInfo?.label || '' }}</view>
        <view v-if="selectedChildrenList.length" class="option-grid">
          <view
            v-for="option in selectedChildrenList"
            :key="option.value"
            class="option-grid__item"
            @tap="handleSelectChild(option)"
          >
            {{ option.label }}
          </view>
        </view>
        <view v-else class="input-panel">
          <view class="input-box">
            <van-field
              :value="feedbackText"
              style="background:#f7f8fa;border-radius: 12px;"
              :auto-focus="true"
              rows="5"
              type="textarea"
              autosize
              maxlength="200"
              placeholder="请描述您遇到的问题或优化建议，不超过200字"
              @input="handleFeedbackTextChange"
            />
          </view>
          <van-button round block type="primary" @click="handleSubmitFeedback" style="font-size: 36rpx;">
            提 交
          </van-button>
        </view>
      </view>
    </view>
  </van-popup>
</template>

<script setup lang="ts">
/**
 * @description JTLive 反馈按钮，复用录播反馈的投诉项与提交接口，入口位置适配直播房间布局。
 */

import complainBtnSrc from '@/static/images/course/complaintNew.png'
import { useFeedback } from './hooks/useFeedback'

const {
  showFeedbackEntry,
  feedbackIconStyle,
  showFeedbackPopup,
  showFeedbackSubmitPopup,
  selectedParentInfo,
  selectedChildrenList,
  feedbackText,
  complaintOptionsList,
  handleOpenFeedback,
  handleSelectParent,
  handleSelectChild,
  handleSubmitFeedback,
  handleFeedbackTextChange,
} = useFeedback()
</script>

<style scoped lang="less">
.feedback-entry {
  position: fixed;
  right: 15px;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 200px;
  z-index: 30;
}

.feedback-entry__icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  position: relative;
}

.popup-container {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.popup-title {
  font-size: 17px;
  text-align: center;
  color: #000;
  height: 35px;
  line-height: 35px;
  font-weight: 600;
  position: relative;
  padding-top: 20rpx;
  flex-shrink: 0;
}

.close-btn {
  position: absolute;
  right: 20px;
  top: 50%;
  transform: translateY(-50%);
}

.popup-content {
  flex: 1;
  overflow-y: auto;
  box-sizing: border-box;
  padding-bottom: env(safe-area-inset-bottom);
}

.popup-content::-webkit-scrollbar {
  height: 0 !important;
  display: none !important;
}

.sub-popup-title {
  font-size: 32rpx;
  font-weight: bold;
  text-align: center;
}

.option-grid {
  padding: 20rpx 0 60rpx;
}

.option-grid__item {
  height: 70rpx;
  padding: 20rpx;
  margin: 60rpx 40rpx;
  border-radius: 16rpx;
  background-color: #F8F8F8;
  line-height: 70rpx;
  text-align: center;
}

.input-panel {
  width: 90%;
  margin: auto;
}

.input-box {
  min-height: 200rpx;
  margin: 20rpx 0rpx;
  border-radius: 32rpx;
  background-color: #f7f8fa;
}
</style>
