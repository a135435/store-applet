<!--
 * @module components/answer/QuestionsPopup
 * @description 答题弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 答题弹窗主组件，封装 CourseQuestionsWrapper 并提供提交功能。
 * 展示题目列表、进度条、提示文案和提交按钮。
 *
 * @features
 * - 题目列表：渲染所有题目和选项
 * - 答题进度：显示已答/未答题目数量
 * - 提交按钮：校验后提交答案
 * - 提示文案：显示答题限制、完播门槛等提示
 * - 加载状态：提交时显示 loading 状态
 *-->
<template>
  <view>
    <van-popup
      :show="popupShow"
      round
      position="bottom"
      custom-style="height:90%;width:100%"
      @close="handlePopupVisibleChange(false)"
    >
      <view class="exam-title-wrapper">
        <view class="boder long left" />
        <view class="boder short left" />
        <p />
        <view class="boder short right" />
        <view class="boder long right" />
      </view>

      <view class="question-wrapper">
        <view
          id="exam-question-wrapper"
          class="question-list"
          :style="{ height: `calc(100% - ${footerHeightRef}px)` }"
        >
          <CourseQuestionsWrapper
            v-if="popupQuestionList.length"
            :question-list="popupQuestionList"
            :value="popupValue"
            :exam-mode="true"
            :disabled="popupDisabled"
            :force-completed="isAnswerCompleted"
            @update:value="handleValueChange"
          />
        </view>

        <view class="footer">
          <view class="btn-wrapper">
            <p v-if="showNoticeText" class="btn-notice">
              {{ popupNoticeText }}
            </p>
            <van-button
              style="width: 100%;"
              round
              color="#4051FF"
              block
              :disabled="popupSubmitDisabled"
              :loading="isSubmitting"
              @click="submitAnswer"
            >
              <view class="footer-btn">
                <text>{{ popupSubmitText }}</text>
              </view>
            </van-button>
          </view>
        </view>
      </view>
    </van-popup>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import CourseQuestionsWrapper from '@/subPackages/JTLive/components/answer/CourseQuestionsWrapper/index.vue'
import { useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'

const pageContext = useLiveRoomPageContext()
const footerHeightRef = ref(60)

const popupShow = computed(() => pageContext.showAnswerPopup.value)
const popupQuestionList = computed(() => pageContext.answerQuestions.value)
const popupValue = computed(() => pageContext.answerValueMap.value as Record<string, string[]>)
const popupDisabled = computed(() => pageContext.answerOptionDisabled.value)
const popupSubmitDisabled = computed(() => pageContext.isAnswerSubmitDisabled.value)
const popupSubmitText = computed(() => pageContext.answerSubmitText.value)
const popupNoticeText = computed(() => pageContext.answerNoticeText.value)
const isSubmitting = computed(() => pageContext.isAnswerSubmitting.value)
const isAnswerCompleted = computed(() => pageContext.liveCourseDetailReactive.isCorrect)

const showNoticeText = computed(() => {
  return !!popupNoticeText.value && !pageContext.liveCourseDetailReactive.isCorrect
})

function handlePopupVisibleChange(value: boolean) {
  console.log('[JTLive][AnswerPopup] update:show', {
    visible: value,
    questionCount: popupQuestionList.value.length,
  })
  pageContext.handleAnswerPopupVisibleChange(value)
}

function handleValueChange(value: Record<string, string[]>) {
  pageContext.updateAnswerValueMap(value)
}

function submitAnswer() {
  console.log('[JTLive][AnswerPopup] submit click', {
    questionCount: popupQuestionList.value.length,
    submitDisabled: popupSubmitDisabled.value,
  })
  pageContext.handleSubmitAnswer()
}

onMounted(() => {
  console.log('[JTLive][AnswerPopup] mounted', {
    visible: popupShow.value,
    questionCount: popupQuestionList.value.length,
  })
})

watch(
  () => popupShow.value,
  (value) => {
    console.log('[JTLive][AnswerPopup] visible changed', {
      visible: value,
      questionCount: popupQuestionList.value.length,
      disabled: popupDisabled.value,
      submitDisabled: popupSubmitDisabled.value,
    })
  },
  { immediate: true },
)

watch(
  () => popupQuestionList.value.length,
  (value) => {
    console.log('[JTLive][AnswerPopup] question count changed', {
      questionCount: value,
      visible: popupShow.value,
    })
  },
  { immediate: true },
)
</script>

<style scoped lang="less">
.exam-title-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px 0;
  height: 43px;
  box-sizing: border-box;

  .boder {
    width: 4px;
    background: #FF4D00;
    border-radius: 2px;

    &.long {
      height: 14px;
    }

    &.short {
      height: 12px;
    }

    &.left {
      margin-right: 5px;
    }

    &.right {
      margin-left: 5px;
    }
  }

  p {
    font-size: 18px;
    color: #333333;
    line-height: 19px;
    font-weight: 600;
  }
}

.question-wrapper {
  height: calc(100% - 43px);
  width: 100%;
  box-sizing: border-box;

  .question-list {
    width: 100%;
    overflow: auto;
  }

  .footer {
    width: 100%;
  }
}

.btn-wrapper {
  width: 100%;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  padding: 12px 12px calc(env(safe-area-inset-bottom) + 12px);
  box-sizing: border-box;
  flex-wrap: wrap;
  background: #fff;

  .btn-notice {
    width: 100%;
    color: #999999;
    margin-bottom: 10px;
    text-align: center;
  }

  .footer-btn {
    display: flex;
    align-items: center;
  }
}
</style>
