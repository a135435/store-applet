<!--
 * @module components/comment/CourseCommentInput
 * @description 评论输入框组件 - 直播模式
 * @author JTLive Team
 * @date 2026-04-14
 *
 * @description
 * 提供评论输入和发送功能，支持：
 * - 文本输入：限制最大长度
 * - 发送限制：冷却时间（默认 10 秒）
 * - 禁言处理：全员禁言或用户被禁言
 * - 发送状态：发送中显示加载状态
 * - 键盘事件：支持键盘高度变化通知
 *
 * @props
 * - disabled: boolean - 是否禁用输入框
 * - maxLength: number - 最大输入长度（默认 200）
 * - disabledPlaceholder: string - 禁用时的提示文字
 * - sendInterval?: number - 发送间隔（秒，默认 10）
 * - sending?: boolean - 是否正在发送
 * - sendSuccessToken?: number - 发送成功标识（用于重置状态）
 *
 * @emits
 * - sendCourseComment: (value: string) - 发送评论事件
 * - previewStatus: (value: boolean) - 预览状态变化事件
 * - keyboardHeightChange: (value: number) - 键盘高度变化事件
 *
 * @example
 * ```vue
 * <CourseCommentInput
 *   :disabled="isMuted"
 *   :max-length="200"
 *   :sending="isSending"
 *   :send-success-token="sendSuccessToken"
 *   @sendCourseComment="handleSendComment"
 *   @previewStatus="handlePreviewStatus"
 *   @keyboardHeightChange="handleKeyboardHeightChange"
 * />
 * ```
 -->
<template>
  <van-config-provider :theme-vars="themeVars">
    <view class="input-area stream">
      <view class="course-comment-input-wrapper stream">
        <van-field ref="inputRef" :maxlength="props.maxLength" :value="inputVal" autosize :border="false"
          :disabled="computedDisabled" :adjust-position="false" :cursor-spacing="commentCursorSpacing"
          :confirm-hold="true" :always-embed="true" confirm-type="send" :placeholder="placeholderComputed"
          placeholder-style="color: rgba(255, 255, 255, 0.58);" :custom-style="vanFieldCustomStyle" @focus="handleFocus"
          @blur="handleBlur" @change="handleChange" @confirm="handleSend"
          @keyboardheightchange="handleKeyboardHeightChange" />
      </view>
      <!-- 发送中状态 -->
      <view v-if="sending" class="countdown-btn">
        <text>...</text>
      </view>
      <!-- 发送按钮 -->
      <view v-else-if="!props.disabled && props.maxLength !== 0 && !inputConfigReactive.disabled"
        class="send-btn-wrapper stream" :class="{ 'send-btn-wrapper--disabled': !canSend }" @tap="handleSend">
        <image class="sendBtn stream" :src="StreamCommentSendIconSrc" mode="aspectFit" />
      </view>
      <!-- 冷却倒计时 -->
      <view v-else-if="inputConfigReactive.disabled && countdown > 0" class="countdown-btn">
        <text>{{ countdown }}s</text>
      </view>
    </view>
  </van-config-provider>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import StreamCommentSendIconSrc from '@/static/images/course/streamCommentSend.png'

const props = withDefaults(
  defineProps<{
    disabled: boolean
    maxLength: number
    disabledPlaceholder?: string
    sendInterval?: number
    sending?: boolean
    sendSuccessToken?: number
  }>(),
  {
    disabled: false,
    maxLength: 200,
    disabledPlaceholder: '',
    sendInterval: 10,
    sending: false,
    sendSuccessToken: 0,
  },
)

const emit = defineEmits<{
  (e: 'sendCourseComment', value: string): void
  (e: 'previewStatus', value: boolean): void
  (e: 'keyboardHeightChange', value: number): void
}>()

const inputVal = ref('')
const inputRef = ref(null)
const isShowPreviewRef = ref(true)
const countdown = ref(0)
const commentCursorSpacing = 30

// Vant Field 自定义样式
const vanFieldCustomStyle = 'background: transparent; color: #fff;'

// 主题配置 - stream 模式
const themeVars = computed(() => ({
  fieldInputTextColor: '#fff',
  cellVerticalPadding: '6px',
}))

const inputConfigReactive = reactive({
  disabled: false,
  sendIntervalTime: props.sendInterval,
  timer: null as ReturnType<typeof setInterval> | null,
})

const computedDisabled = computed(() => {
  return props.disabled || props.maxLength === 0 || inputConfigReactive.disabled || props.sending
})

const placeholderComputed = computed(() => {
  if (props.disabled) {
    return props.disabledPlaceholder || '当前不可评论'
  }
  if (props.maxLength === 0) {
    return '当前允许最大输入字数为0'
  }
  if (props.sending) {
    return '发送中...'
  }
  if (inputConfigReactive.disabled && countdown.value > 0) {
    return `${countdown.value}秒后可再评论`
  }
  return '请输入'
})

const canSend = computed(() => {
  const content = inputVal.value.trim()
  return !!content && !computedDisabled.value
})

// 监听预览状态变化
watch(isShowPreviewRef, (newVal) => {
  if (!newVal) {
    nextTick(() => {
      inputRef.value?.focus()
    })
  }
  emit('previewStatus', newVal)
})

// 监听禁用状态变化
watch(
  () => props.disabled,
  (newVal) => {
    if (newVal) {
      stopIntervalCountdown()
      inputConfigReactive.disabled = false
      countdown.value = 0
    }
  },
)

// 监听发送成功标识
watch(
  () => props.sendSuccessToken,
  (newVal, oldVal) => {
    if (newVal === oldVal || newVal === 0) {
      return
    }
    // 发送成功后清空输入框并收起键盘
    inputVal.value = ''
    isShowPreviewRef.value = true
    emit('previewStatus', true)
    uni.hideKeyboard()
    // 开始冷却倒计时
    startCountdown()
  },
)

// 监听发送间隔变化（0 = 不限制）
watch(
  () => props.sendInterval,
  (newVal) => {
    if (typeof newVal === 'number') {
      inputConfigReactive.sendIntervalTime = newVal
    }
  },
)

function handleFocus() {
  isShowPreviewRef.value = false
  emit('previewStatus', false)
}

function handleBlur() {
  emit('keyboardHeightChange', 0)
  if (!inputVal.value.trim()) {
    isShowPreviewRef.value = true
  }
}

function handleChange(event: any) {
  const value = event?.detail?.value ?? event?.detail ?? ''
  inputVal.value = String(value).slice(0, props.maxLength)
}

function handleSend() {
  const content = inputVal.value.trim()
  if (!content || computedDisabled.value) {
    return
  }

  emit('sendCourseComment', content)
  // 发送后立即开始冷却（如果父组件没有通过 sendSuccessToken 控制）
  if (!props.sendSuccessToken) {
    inputVal.value = ''
    isShowPreviewRef.value = true
    startCountdown()
  }
}

function handleKeyboardHeightChange(event: any) {
  const height = Number(event?.detail?.height ?? event?.height ?? 0)
  emit('keyboardHeightChange', Number.isFinite(height) ? height : 0)
}

function startCountdown() {
  // 间隔为 0 表示不限制，跳过倒计时
  if (!inputConfigReactive.sendIntervalTime || inputConfigReactive.sendIntervalTime <= 0) {
    return
  }

  stopIntervalCountdown()
  inputConfigReactive.disabled = true
  countdown.value = inputConfigReactive.sendIntervalTime

  inputConfigReactive.timer = setInterval(() => {
    if (countdown.value > 0) {
      countdown.value--
    } else {
      stopIntervalCountdown()
      inputConfigReactive.disabled = false
    }
  }, 1000)
}

function stopIntervalCountdown() {
  if (inputConfigReactive.timer) {
    clearInterval(inputConfigReactive.timer)
    inputConfigReactive.timer = null
  }
}

onMounted(() => {
  inputConfigReactive.sendIntervalTime = props.sendInterval
})

onUnmounted(() => {
  stopIntervalCountdown()
})
</script>

<style lang="scss">
.input-area {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 72rpx;
  box-sizing: border-box;
  border-radius: 32rpx;
  overflow: hidden;
  background-color: rgba(0, 0, 0, 0.4);

  &.stream {
    border-radius: 16px;
  }
}

.course-comment-input-wrapper {
  flex: 1;
  min-width: 0;

  &.stream {
    overflow: hidden;
  }
}

.send-btn-wrapper {
  cursor: pointer;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;

  &.stream {
    height: 72rpx;
    width: 72rpx;
    margin: 0 0 0 -4rpx;
    opacity: 1;
    transition: opacity 0.2s ease;
  }

  &--disabled {
    opacity: 0.4;
  }
}

.sendBtn {
  flex-shrink: 0;

  &.stream {
    height: 40rpx;
    width: 40rpx;
  }
}

.countdown-btn {
  flex-shrink: 0;
  min-width: 64rpx;
  height: 40rpx;
  margin: 0 16rpx 0 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 12rpx;
  border-radius: 20rpx;
  background: rgba(255, 255, 255, 0.2);

  text {
    font-size: 24rpx;
    color: rgba(255, 255, 255, 0.8);
  }
}
</style>