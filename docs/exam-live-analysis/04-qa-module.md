# 04 - 答题考核模块分析

> **目标**: 理解答题系统的实现方式

---

## 一、模块概述

### 1.1 功能特性

- 支持单选/多选题
- 答题次数限制
- 答题时间窗口
- 积分/红包奖励
- 答题状态持久化

### 1.2 核心组件

| 组件 | 路径 | 功能 |
|------|------|------|
| `CourseQuestionsWrapper` | `components/CourseQuestionsWrapper/index.vue` | 答题组件容器 |
| `QuestionsPopup` | `views/StreamRoomStyleView/components/QuestionsPopup/` | 答题弹窗 |

---

## 二、数据结构

### 2.1 题目数据结构

```typescript
// 题目列表
interface QuestionList {
  questionId: string           // 题目ID
  questionTitle: string        // 题目标题
  answerCount: number          // 答案数量 (1=单选, >1=多选)
  questionList: QuestionItem[] // 选项列表
}

// 选项
interface QuestionItem {
  id: string           // 选项ID
  number: string       // 选项编号 (A, B, C, D)
  name: string         // 选项内容
}

// 答题状态
interface ExamAnswerStatus {
  isMediaEnd: boolean          // 视频是否完播
  isAlreadyAnswer: boolean     // 是否已答题
  isCanAnswer: boolean         // 是否可以答题
  isRepeatPlay: boolean        // 是否重复播放
  isCanReset: boolean          // 是否允许重置
  newMemberMoney: string       // 新会员奖励金额
  answerMoney: string          // 答题奖励金额
  answerMaxCount: number       // 最大答题次数
  isInit: number               // 初始化状态
  isGroupMgrDeleted: boolean   // 群管是否被删除
}
```

### 2.2 状态定义

```typescript
// useAnswerStatus.ts
const examAnswerStatusReactive = reactive<ExamAnswerStatus>({
  isMediaEnd: false,
  isAlreadyAnswer: false,
  isCanAnswer: false,
  isRepeatPlay: false,
  isCanReset: false,
  newMemberMoney: '0',
  answerMoney: '0',
  answerMaxCount: 3,
  isInit: 0,
  isGroupMgrDeleted: false
})
```

---

## 三、答题流程

### 3.1 流程图

```
┌─────────────────┐
│   视频播放中    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  到达答题时间点  │ ◀── courseDetail.questionTime
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  检查答题权限   │
│ - 是否完播?     │
│ - 是否已答题?   │
│ - 次数是否用完? │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
┌───────┐ ┌───────┐
│ 无权限 │ │ 有权限 │
│ 显示   │ │ 弹出   │
│ 提示   │ │ 答题框 │
└───────┘ └───┬───┘
              │
              ▼
       ┌──────────────┐
       │  用户选择答案  │
       └──────┬───────┘
              │
              ▼
       ┌──────────────┐
       │  提交答案     │
       │ answerQuestion│
       └──────┬───────┘
              │
         ┌────┴────┐
         │         │
         ▼         ▼
    ┌────────┐ ┌────────┐
    │ 答对   │ │ 答错   │
    │ 显示   │ │ 显示   │
    │ 奖励   │ │ 错误   │
    └────────┘ └────────┘
```

### 3.2 答题触发条件

```typescript
// 触发答题弹窗的条件
const shouldShowQA = computed(() => {
  // 1. 视频已完播
  if (!examAnswerStatusReactive.isMediaEnd) return false

  // 2. 未答过题 (或允许重置)
  if (examAnswerStatusReactive.isAlreadyAnswer && !examAnswerStatusReactive.isCanReset) {
    return false
  }

  // 3. 答题次数未用完
  if (!isCanAnswerByAnswerCount(courseDetailReactive.answerCount)) {
    return false
  }

  // 4. 有权限
  if (!isCanAnswerByAuthStatus(courseDetailReactive.status)) {
    return false
  }

  // 5. 签到完成
  if (!isCheckInAllSuccess) return false

  return true
})
```

### 3.3 答题提交

```typescript
// 答题提交
const answerSubmit = async (valueMap: Record<string, string>) => {
  // 1. 验证答题完整性
  const { questionList } = courseDetailReactive
  const selectedCount = Object.keys(valueMap).length

  if (selectedCount === 0) {
    showToast('请选择答案')
    return
  }

  // 2. 上报播放进度
  await postVideoProcess({
    courseId: courseDetailReactive.courseId,
    progress: playStatusReactive.nowTime,
    duration: playStatusReactive.totalTime
  })

  // 3. 提交答案
  const res = await answerQuestions({
    courseId: courseDetailReactive.courseId,
    answerList: Object.entries(valueMap).map(([questionId, answer]) => ({
      questionId,
      answer
    }))
  })

  // 4. 处理结果
  handleAnswerResult(res.data)
}

// 处理答题结果
const handleAnswerResult = (result: AnswerResult) => {
  const { type, data } = result

  switch (type) {
    case 'isHBAndPointsReturn':
      // 答题成功，显示奖励
      showRewardPopup({
        points: data.points,
        hbAmount: data.hbAmount
      })
      examAnswerStatusReactive.isAlreadyAnswer = true
      break

    case 'isAlreadyGetHBTodayReturn':
      // 今日已领取
      showToast('今日已领取过奖励')
      examAnswerStatusReactive.isAlreadyAnswer = true
      break

    case 'isAfterCourseSyncReturn':
      // 课程已更新
      showToast('课程已更新，请刷新重试')
      break

    case 'answerError':
      // 答题错误
      showToast('回答错误，请重试')
      courseDetailReactive.answerCount++
      break
  }
}
```

---

## 四、权限控制

### 4.1 答题次数判断

```typescript
function isCanAnswerByAnswerCount(count: number) {
  // 允许重置时，总是可以答题
  if (examAnswerStatusReactive.isCanReset) return true

  // -1 表示不允许答题
  if (count === -1) return false

  // 次数未超过最大值
  return count < examAnswerStatusReactive.answerMaxCount
}
```

### 4.2 权限状态判断

```typescript
function isCanAnswerByAuthStatus(status: CourseStatusEnum) {
  const noAuthKeyList = [
    CourseStatusEnum.FEExpriration,   // 过期
    CourseStatusEnum.block,           // 拉黑
    CourseStatusEnum.noAuth,          // 无权限
    CourseStatusEnum.expriration,     // 视频过期
    CourseStatusEnum.notMember,       // 非会员
    CourseStatusEnum.notConfirm       // 未确认
  ]

  return !noAuthKeyList.includes(status)
}
```

---

## 五、UI 组件

### 5.1 答题弹窗组件

```vue
<!-- QuestionsPopup/index.vue -->
<template>
  <van-popup
    v-model:show="visible"
    :close-on-click-overlay="false"
    round
    class="qa-popup"
  >
    <div class="qa-container">
      <!-- 标题 -->
      <div class="qa-header">
        <text class="title">课程考核</text>
        <text class="subtitle">请完成以下题目</text>
      </div>

      <!-- 题目列表 -->
      <div class="qa-content">
        <div
          v-for="(question, qIndex) in questionList"
          :key="question.questionId"
          class="question-item"
        >
          <text class="question-title">
            {{ qIndex + 1 }}. {{ question.questionTitle }}
          </text>

          <div class="options">
            <div
              v-for="option in question.questionList"
              :key="option.id"
              class="option-item"
              :class="{
                selected: isSelected(question.questionId, option.id),
                multi: question.answerCount > 1
              }"
              @click="handleSelect(question, option)"
            >
              <span class="option-number">{{ option.number }}</span>
              <span class="option-text">{{ option.name }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 提交按钮 -->
      <div class="qa-footer">
        <van-button
          type="primary"
          block
          :disabled="!canSubmit"
          @click="handleSubmit"
        >
          提交答案
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
const props = defineProps<{
  questionList: QuestionList[]
  visible: boolean
}>()

const emits = defineEmits<{
  submit: [answers: Record<string, string>]
  close: []
}>()

// 选中的答案
const selectedMap = ref<Record<string, string>>({})

// 是否选中
const isSelected = (questionId: string, optionId: string) => {
  return selectedMap.value[questionId] === optionId
}

// 选择答案
const handleSelect = (question: QuestionList, option: QuestionItem) => {
  if (question.answerCount === 1) {
    // 单选
    selectedMap.value[question.questionId] = option.id
  } else {
    // 多选 (简化处理，实际需要数组)
    selectedMap.value[question.questionId] = option.id
  }
}

// 是否可以提交
const canSubmit = computed(() => {
  return props.questionList.every(q => selectedMap.value[q.questionId])
})

// 提交
const handleSubmit = () => {
  emits('submit', selectedMap.value)
}
</script>
```

---

## 六、小程序适配

### 6.1 答题组件实现

```vue
<!-- components/QAPopup/index.vue -->
<template>
  <view class="qa-popup" v-if="visible">
    <view class="qa-mask" @tap="handleMaskClick" />
    <view class="qa-container">
      <!-- 标题 -->
      <view class="qa-header">
        <text class="title">课程考核</text>
      </view>

      <!-- 题目 -->
      <scroll-view class="qa-content" scroll-y>
        <view
          v-for="(question, qIndex) in questionList"
          :key="question.questionId"
          class="question-item"
        >
          <text class="question-title">
            {{ qIndex + 1 }}. {{ question.questionTitle }}
          </text>

          <!-- 选项 -->
          <view class="options">
            <view
              v-for="option in question.questionList"
              :key="option.id"
              class="option-item"
              :class="{ selected: isSelected(question.questionId, option.id) }"
              @tap="handleSelect(question, option)"
            >
              <text class="option-number">{{ option.number }}</text>
              <text class="option-text">{{ option.name }}</text>
            </view>
          </view>
        </view>
      </scroll-view>

      <!-- 按钮 -->
      <view class="qa-footer">
        <button
          class="submit-btn"
          :disabled="!canSubmit"
          @tap="handleSubmit"
        >
          提交答案
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

const props = defineProps<{
  visible: boolean
  questionList: QuestionList[]
}>()

const emits = defineEmits<{
  submit: [answers: Record<string, string>]
  close: []
}>()

const selectedMap = ref<Record<string, string>>({})

const isSelected = (questionId: string, optionId: string) => {
  return selectedMap.value[questionId] === optionId
}

const handleSelect = (question: QuestionList, option: QuestionItem) => {
  selectedMap.value = {
    ...selectedMap.value,
    [question.questionId]: option.id
  }
}

const canSubmit = computed(() => {
  return props.questionList.every(q => selectedMap.value[q.questionId])
})

const handleSubmit = () => {
  emits('submit', { ...selectedMap.value })
}
</script>

<style lang="scss">
.qa-popup {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
}

.qa-mask {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
}

.qa-container {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 90%;
  max-width: 600rpx;
  background: #fff;
  border-radius: 20rpx;
  overflow: hidden;
}

.qa-header {
  padding: 30rpx;
  text-align: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);

  .title {
    color: #fff;
    font-size: 36rpx;
    font-weight: bold;
  }
}

.qa-content {
  max-height: 60vh;
  padding: 30rpx;
}

.question-item {
  margin-bottom: 30rpx;

  .question-title {
    font-size: 28rpx;
    color: #333;
    margin-bottom: 20rpx;
  }
}

.option-item {
  display: flex;
  align-items: center;
  padding: 20rpx;
  margin-bottom: 15rpx;
  background: #f5f5f5;
  border-radius: 10rpx;
  border: 2rpx solid transparent;

  &.selected {
    background: #e8f4ff;
    border-color: #1989fa;
  }

  .option-number {
    width: 50rpx;
    height: 50rpx;
    line-height: 50rpx;
    text-align: center;
    background: #fff;
    border-radius: 50%;
    margin-right: 20rpx;
    font-size: 24rpx;
  }

  .option-text {
    flex: 1;
    font-size: 26rpx;
    color: #333;
  }
}

.qa-footer {
  padding: 30rpx;
  border-top: 1rpx solid #eee;

  .submit-btn {
    width: 100%;
    height: 80rpx;
    line-height: 80rpx;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: #fff;
    border: none;
    border-radius: 40rpx;
    font-size: 28rpx;

    &[disabled] {
      opacity: 0.5;
    }
  }
}
</style>
```

---

## 七、API 接口

| API | 函数 | 用途 |
|-----|------|------|
| `/applet/answerQuestions` | `answerQuestion` | 提交答案 |
| `/applet/live/answerDetail` | `getAnswerDetail` | 获取答题详情 |

---

## 八、关键文件

| 文件 | 功能 |
|------|------|
| `src/views/Exam/components/CourseQuestionsWrapper/index.vue` | 答题容器 |
| `src/views/Exam/hooks/useAnswerStatus.ts` | 答题状态 |
| `src/views/Exam/views/StreamRoomStyleView/components/QuestionsPopup/` | 答题弹窗 |
