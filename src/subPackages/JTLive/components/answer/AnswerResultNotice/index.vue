<!--
 * @module components/answer/AnswerResultNotice
 * @description AnswerResultNotice 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * AnswerResultNotice 功能组件
 -->
<template>
  <AnswerPopupNotice
    :show="popupShow"
    :type="popupType"
    :is-can-close="true"
    :timestamp="popupTimestamp"
    title=""
    content=""
    sub-content=""
    @update:show="handlePopupVisibleChange"
  >
    <template #btn>
      <view class="popupbtn-wrapper">
        <van-button
          v-if="isSuccessNotice"
          size="small"
          round
          type="primary"
          block
          @click="closePopup"
        >
          <view class="footer-btn">
            <span>{{ successButtonText }}</span>
          </view>
        </van-button>
        <van-button
          v-else
          size="small"
          round
          color="#4051FF"
          block
          @click="closePopup"
        >
          <view class="footer-btn">
            <span>{{ errorButtonText }}</span>
          </view>
        </van-button>
      </view>
    </template>
  </AnswerPopupNotice>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import AnswerPopupNotice from '@/subPackages/JTLive/components/answer/AnswerPopupNotice/index.vue'
import { JPopupNoticeTypeEnum } from '@/subPackages/JTLive/components/popup/JPopupNotice/type'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'

const pageContext = useLiveRoomPageContext()

const popupShow = computed(() => pageContext.showAnswerResultPopup.value)
const popupType = computed(() => pageContext.answerResultNoticeType.value)
const popupTimestamp = computed(() => pageContext.answerResultTimestamp.value)

const isSuccessNotice = computed(() => {
  return [
    JPopupNoticeTypeEnum.answerSuccess,
    JPopupNoticeTypeEnum.answerSuccessNoHB,
    JPopupNoticeTypeEnum.alreadyGetHBToday,
  ].includes(popupType.value)
})

const successButtonText = computed(() => {
  return popupType.value === JPopupNoticeTypeEnum.answerSuccess ? '立即收下' : '我知道啦'
})

const errorButtonText = computed(() => {
  const prefix = pageContext.answerCanReset.value ? '本轮' : ''
  return `继续学习(${prefix}还剩${pageContext.remainingAnswerAttempts.value}次机会)`
})

function closePopup() {
  pageContext.handleAnswerResultPopupVisibleChange(false)
}

function handlePopupVisibleChange(value: boolean) {
  pageContext.handleAnswerResultPopupVisibleChange(value)
}

watch(
  () => popupShow.value,
  (value) => {
    console.log('[JTLive][AnswerResultNotice] visible changed', {
      visible: value,
      type: popupType.value,
      timestamp: popupTimestamp.value,
    })
  },
  { immediate: true },
)
</script>

<style scoped lang="less">
.popupbtn-wrapper {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.footer-btn {
  display: flex;
  align-items: center;
}
</style>
