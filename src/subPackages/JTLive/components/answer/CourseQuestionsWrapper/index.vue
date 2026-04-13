<!--
 * @module components/answer/CourseQuestionsWrapper
 * @description 答题题目包装器组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 答题题目展示组件，支持单选/多选题的渲染和交互。
 * 提供考试模式和结果模式两种展示样式。
 *
 * @features
 * - 进度条展示：考试模式显示答题进度
 * - 单选/多选支持：根据题目类型自动切换交互逻辑
 * - 选项高亮：选中选项自动高亮显示
 * - 结果展示：结果模式下显示正确/错误答案对比
 * - 禁用控制：支持全局禁用选项点击
 *
 * @props
 * - value: 已选答案映射（questionId -> optionId[]）
 * - questionList: 题目列表
 * - examMode: 是否考试模式（显示进度条）
 * - disabled: 是否禁用选项点击
 * - forceCompleted: 是否强制显示为已完成
 * - type: 展示类型（Exam/Result）
 * - answerStatusList: 答题结果列表（结果模式）
 *
 * @emits
 * - update:value: 答案变更
 -->
<template>
  <view class="course-question-wrapper">
    <view v-if="props.examMode" class="answer-progress-wrapper course-item-box-shadow">
      <view class="progress-wrapper">
        <view
          class="progress-inner"
          :style="{
            width: `${progressPercentComputed}%`,
          }"
        />
      </view>
      <view class="question-count question-count--summary">
        {{ progressSummaryText }}
      </view>
    </view>

    <view class="course-qa-list">
      <view
        v-for="(question, questionIndex) in props.questionList"
        :id="`question-${question.questionId}`"
        :key="question.questionId"
        class="question-item course-item-box-shadow"
      >
        <view
          :class="[
            'course-qa-item',
            `${questionIndex + 1 === props.questionList.length ? 'last' : ''}`,
            { 'disaplay-result': props.type === CourseQuestionsWrapperTypeEnum.Result },
          ]"
        >
          <p class="qa-title">
            <span class="question-type">{{ question.answerCount === 1 ? '单选题' : '多选题' }}</span>
            <span class="question-content">{{ `${questionIndex + 1}. ${question.questionTitle}` }}</span>
          </p>

          <ul class="qa-options-list">
            <li
              v-for="(option, optionIndex) in question.questionList"
              :key="option.id"
              :class="[
                'qa-option-item',
                `${optionIndex + 1 === question.questionList.length ? 'last' : ''}`,
                { selected: isSelected(option.questionId, option.id) },
                { exam: props.examMode },
                { disabled: props.disabled },
              ]"
              @click="handleOptionClick(option.id, option.questionId, question.answerCount)"
            >
              <p class="option-number">
                {{ option.number }}
              </p>
              <p class="option-content">
                {{ option.name }}
              </p>
            </li>
          </ul>
        </view>

        <view
          v-if="props.type === CourseQuestionsWrapperTypeEnum.Result && props.answerStatusList[questionIndex]"
          :class="[
            'question-result-wrapper',
            isAnswerCorrect(
              props.answerStatusList[questionIndex].selected,
              props.answerStatusList[questionIndex].correct,
            )
              ? 'correct'
              : 'error',
          ]"
        >
          <span class="selected-value">已选答案:{{ props.answerStatusList[questionIndex].selected.join(' ') }}</span>
          <span class="correct-value">正确答案:{{ props.answerStatusList[questionIndex].correct.join(' ') }}</span>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { JTLiveQuestionGroup } from '@/subPackages/JTLive/types/room'
import { CourseQuestionsWrapperTypeEnum, type CourseQuestionsWrapperResultItem } from './type'

type CourseQuestionsWrapperProps = {
  value: Record<string, string[]>
  questionList: JTLiveQuestionGroup[]
  examMode: boolean
  disabled: boolean
  forceCompleted?: boolean
  type?: CourseQuestionsWrapperTypeEnum
  answerStatusList?: CourseQuestionsWrapperResultItem[]
}

const props = withDefaults(defineProps<CourseQuestionsWrapperProps>(), {
  value: () => ({}),
  questionList: () => [],
  examMode: false,
  disabled: true,
  forceCompleted: false,
  type: CourseQuestionsWrapperTypeEnum.Exam,
  answerStatusList: () => [],
})

const emits = defineEmits<{
  (e: 'update:value', value: Record<string, string[]>): void
}>()

const selectedCountComputed = computed(() => {
  if (props.forceCompleted) {
    return props.questionList.length
  }

  return Object.values(props.value).filter(item => Array.isArray(item) && item.length !== 0).length
})

const progressPercentComputed = computed(() => {
  if (!props.questionList.length) {
    return 0
  }

  return Math.floor((selectedCountComputed.value / props.questionList.length) * 100)
})

const progressSummaryText = computed(() => {
  return `${selectedCountComputed.value}/${props.questionList.length}`
})

function isSelected(questionId: string, optionId: string) {
  return Array.isArray(props.value[questionId]) && props.value[questionId].includes(optionId)
}

function handleOptionClick(optionKey: string, questionId: string, count: number) {
  if (props.disabled) {
    return
  }

  const nextValue = { ...props.value }
  let answerList = Array.isArray(nextValue[questionId]) ? [...nextValue[questionId]] : []
  const optionIndex = answerList.indexOf(optionKey)

  if (optionIndex === -1) {
    if (count === 1) {
      answerList = [optionKey]
    }
    else {
      answerList.push(optionKey)
    }
  }
  else {
    answerList.splice(optionIndex, 1)
  }

  nextValue[questionId] = answerList
  emits('update:value', nextValue)
}

function isAnswerCorrect(selected: string[], correctAnswer: string[]) {
  const selectedList = Array.isArray(selected) ? selected : []
  const correctAnswerList = Array.isArray(correctAnswer) ? correctAnswer : []

  for (const item of selectedList) {
    if (!correctAnswerList.includes(item)) {
      return false
    }
  }

  return true
}
</script>

<style scoped lang="less">
@import "@/styles/defaultVar.less";
@import "@/styles/courseDefault.less";

.course-question-wrapper {
  width: 100%;
  padding: 12px 12px 0;
  box-sizing: border-box;

  .course-qa-list {
    .question-item {
      margin-bottom: 10px;
      border-radius: 12px;
      overflow: hidden;
    }

    .course-qa-item {
      width: 100%;
      box-sizing: border-box;
      padding: @default-padding;
      background: #fff;

      &.disaplay-result {
        margin-bottom: 0;
        border-top-right-radius: 10px;
        border-top-left-radius: 10px;
        border-bottom-left-radius: 0;
        border-bottom-right-radius: 0;
      }

      .qa-title {
        position: relative;
        color: #333333;
        font-weight: 600;
        line-height: 23px;
        margin-bottom: 15px;
        font-size: 16px;
        word-break: break-all;

        .question-type {
          position: absolute;
          top: 0;
          left: 0;
          z-index: 2;
          line-height: 19px;
          font-weight: 100;
          font-size: 12px;
          color: #fff;
          background: linear-gradient(106deg, #FFA98A 0%, #FF4747 80%);
          border-radius: 5px;
          padding: 2px 3px;
          box-sizing: border-box;
        }

        .question-content {
          display: inline-block;
          text-indent: 50px;
        }
      }

      .qa-option-item {
        color: #333;
        display: flex;
        align-items: center;
        line-height: 16px;
        font-size: 14px;
        box-sizing: border-box;
        padding: 9px 17px;
        border-radius: 8px;
        background: #F6F6F6;
        margin-bottom: 8px;
        transition: 0.2s background-color ease-in-out;
        cursor: pointer;

        .option-number {
          font-weight: 600;
          border-right: 1px #DCDCDC solid;
          padding-right: 12px;
        }

        .option-content {
          flex: 1;
          padding-left: 12px;
          box-sizing: border-box;
        }

        &.last {
          margin-bottom: 0;
        }

        &.disabled {
          color: #999999;
        }

        &.selected.exam {
          background-color: #ECEEFF;
        }

        &.selected {
          background-color: #E7F1FF;
        }
      }
    }
  }

  .question-result-wrapper {
    display: flex;
    justify-content: flex-end;
    height: 38px;
    width: 100%;
    align-items: center;
    padding: 6px 12px;
    border-bottom-left-radius: 10px;
    border-bottom-right-radius: 10px;
    box-sizing: border-box;
    margin-bottom: 10px;

    &.correct {
      background: #E5F7E9;
      color: #00B42A;
    }

    &.error {
      background: rgba(255, 71, 71, 0.1);
      color: #FF4747;
    }

    .selected-value {
      padding-right: 8px;
      margin-right: 8px;
      border-right: 1px solid rgba(0, 0, 0, 0.05);
    }

    .correct-value {
      color: #333333;
    }
  }
}

.answer-progress-wrapper {
  height: 48px;
  background: #fff;
  border-radius: 12px;
  display: flex;
  padding: 14px 16px;
  width: 100%;
  box-sizing: border-box;
  align-items: center;
  justify-content: flex-start;
  margin-bottom: 12px;

  .question-count {
    color: #666666;
    font-size: 14px;
    font-weight: 600;
  }

  .progress-wrapper {
    flex: 1;
    height: 8px;
    background: #F8F8F8;
    border-radius: 99px;
    overflow: hidden;
    position: relative;
    margin-right: 10px;

    .progress-inner {
      position: relative;
      left: 0;
      top: 0;
      z-index: 10;
      transition: width ease-in-out 0.2s;
      border-radius: 99px;
      width: 0%;
      background: linear-gradient(90deg, #809DFF 0%, #4051FF 100%);
      height: 100%;
    }
  }

  .question-count--summary {
    flex-shrink: 0;
    min-width: 56px;
    text-align: right;
    color: #4051FF;
  }
}
</style>
