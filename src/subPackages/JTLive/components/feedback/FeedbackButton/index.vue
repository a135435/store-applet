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
    :style="{ height: '100%', background: '#fff' }"
    teleport
  >
    <p class="popup-title" style="background: #fff">
      <span>投诉反馈</span>
      <van-icon name="close" class="close-btn" size="50rpx" color="#999999" @click="showFeedbackPopup = false" />
    </p>
    <div class="popup-content">
      <van-cell-group>
        <van-cell
          v-for="option in complaintOptionsList"
          :key="option.value"
          :title="option.label"
          is-link
          @click="handleSelectParent(option)"
        />
      </van-cell-group>
    </div>
  </van-popup>

  <van-popup
    v-model:show="showFeedbackSubmitPopup"
    position="bottom"
    round
    :style="{ height: '100%', background: '#fff' }"
    teleport
  >
    <p class="popup-title" style="background: #fff">
      <van-icon name="close" class="close-btn" color="#999999" size="50rpx" @click="showFeedbackSubmitPopup = false" />
    </p>
    <div class="popup-content">
      <div class="twoPopupTitle">{{ selectedParentInfo?.label || '' }}</div>
      <div v-if="selectedChildrenList.length">
        <div
          v-for="option in selectedChildrenList"
          :key="option.value"
          class="cellStyle"
          @tap="handleSelectChild(option)"
        >
          {{ option.label }}
        </div>
      </div>
      <div class="inputStyle" v-else>
        <textarea
          v-model="feedbackText"
          class="feedback-textarea"
          maxlength="200"
          placeholder="请描述您遇到的问题或优化建议，不超过200字"
        />
        <van-button round block type="primary" @click="handleSubmitFeedback" style="font-size: 36rpx;">
          提 交
        </van-button>
      </div>
    </div>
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

.popup-title {
  font-size: 17px;
  text-align: center;
  color: #000;
  height: 35px;
  line-height: 35px;
  font-weight: 600;
  position: relative;
  padding-top: 20rpx;

  .close-btn {
    position: absolute;
    right: 20px;
    top: 50%;
    transform: translateY(-50%);
  }
}

.popup-content {
  height: 1056rpx;
  overflow-y: auto;
  box-sizing: border-box;
}

.popup-content::-webkit-scrollbar {
  height: 0 !important;
  display: none !important;
}

.twoPopupTitle {
  font-size: 32rpx;
  font-weight: bold;
  text-align: center;
}

.cellStyle {
  height: 70rpx;
  padding: 20rpx;
  background-color: #F8F8F8;
  border-radius: 16rpx;
  margin: 60rpx 40rpx;
  line-height: 70rpx;
  text-align: center;
}

.inputStyle {
  width: 90%;
  margin:20rpx auto;
}

.feedback-textarea {
  width: 100%;
  height: 300rpx;
  padding: 20rpx;
  background-color: #f7f8fa;
  border-radius: 12rpx;
  margin-bottom: 40rpx;
  box-sizing: border-box;
}
</style>
