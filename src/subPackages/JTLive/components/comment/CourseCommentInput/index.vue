<!--
 * @module components/comment/CourseCommentInput
 * @description 评论输入框组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 提供评论输入和发送功能，支持：
 * - 文本输入：限制最大长度
 * - 发送限制：冷却时间（默认 10 秒）
 * - 禁言处理：全员禁言或用户被禁言
 * - 发送状态：发送中显示加载状态
 *
 * @props
 * - disabled: boolean - 是否禁用输入框
 * - maxLength: number - 最大输入长度（默认 200）
 * - disabledPlaceholder: string - 禁用时的提示文字
 * - sendInterval: number - 发送间隔（秒，默认 10）
 * - sending: boolean - 是否正在发送
 * - sendSuccessToken: number - 发送成功标识（用于重置状态）
 *
 * @emits
 * - sendCourseComment: (value: string) - 发送评论事件
 * - previewStatus: (value: boolean) - 预览状态变化事件
 *
 * @features
 * - 自动聚焦：页面加载后自动聚焦
 * - 冷却倒计时：显示剩余冷却时间
 * - 注册式定时器：使用全局定时器注册表
 * - 发送节流：防止频繁发送
 * - 状态反馈：发送中显示加载状态
 *
 * @example
 * ```vue
 * <CourseCommentInput
 *   :disabled="isMuted"
 *   :max-length="200"
 *   :sending="isSending"
 *   @sendCourseComment="handleSendComment"
 * />
 * ```
 -->
<template>
  <view class="input-area stream">
    <view class="course-comment-input-wrapper">
      <van-field
        :maxlength="maxLength"
        :value="inputValue"
        autosize
        :border="false"
        :disabled="computedDisabled"
        :adjust-position="false"
        :cursor-spacing="commentCursorSpacing"
        :confirm-hold="true"
        :always-embed="true"
        confirm-type="send"
        :placeholder="computedPlaceholder"
        @focus="handleFocus"
        @blur="handleBlur"
        @input="handleChange"
        @confirm="handleSend"
        @keyboardheightchange="handleKeyboardHeightChange"
      />
    </view>
    <view v-if="sending" class="countdown-btn">
      <text>...</text>
    </view>
    <image
      v-else-if="!computedDisabled"
      class="send-btn"
      :class="{ 'send-btn--disabled': !canSend }"
      :src="sendIcon"
      mode="aspectFit"
      @tap="handleSend"
    />
    <view v-else-if="countdown > 0" class="countdown-btn">
      <text>{{ countdown }}s</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import sendIcon from '@/static/images/course/streamCommentSend.png'
import { TimerNamespace } from '@/subPackages/JTLive/core/utils'
import { useRegisteredCountdown } from '@/subPackages/JTLive/hooks/useRegisteredCountdown'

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

const inputValue = ref('')
const countdown = ref(0)
// 小程序键盘抬起时给输入框预留一点光标安全距离，避免输入栏被系统键盘压住。
const commentCursorSpacing = 30
const {
  startCountdown: startRegisteredCountdown,
  stopCountdown: stopRegisteredCountdown,
} = useRegisteredCountdown({
  namespace: TimerNamespace.UI,
  label: 'CourseCommentInput',
})

const isInCooldown = computed(() => countdown.value > 0)

const computedPlaceholder = computed(() => {
  if (props.disabled) {
    return props.disabledPlaceholder || '当前不可评论'
  }

  if (props.maxLength === 0) {
    return '当前不可评论'
  }

  if (props.sending) {
    return '发送中...'
  }

  if (isInCooldown.value) {
    return `${countdown.value}秒后可再评论`
  }

  return '请输入'
})

const computedDisabled = computed(() => {
  return props.disabled || props.maxLength === 0 || isInCooldown.value || props.sending
})

const canSend = computed(() => {
  const content = inputValue.value.trim()
  return !!content && !computedDisabled.value
})

watch(
  () => props.disabled,
  (newVal) => {
    if (newVal) {
      clearCountdown()
    }
  },
)

watch(
  () => props.sendSuccessToken,
  (newVal, oldVal) => {
    if (newVal === oldVal) {
      return
    }

    inputValue.value = ''
    emit('previewStatus', true)
    // 发送成功后自动收起键盘，避免遮挡直播画面
    uni.hideKeyboard()
    startCountdown()
  },
)

function handleFocus() {
  emit('previewStatus', false)
}

function handleBlur() {
  emit('keyboardHeightChange', 0)

  if (!inputValue.value.trim()) {
    emit('previewStatus', true)
  }
}

function handleChange(event: any) {
  const value = event?.detail?.value ?? event?.detail ?? ''
  inputValue.value = String(value).slice(0, props.maxLength)
}

function handleSend() {
  const content = inputValue.value.trim()
  if (!content || computedDisabled.value) {
    return
  }

  emit('sendCourseComment', content)
}

function handleKeyboardHeightChange(event: any) {
  const height = Number(event?.detail?.height ?? event?.height ?? 0)
  emit('keyboardHeightChange', Number.isFinite(height) ? height : 0)
}

function startCountdown() {
  clearCountdown()
  startRegisteredCountdown({
    seconds: props.sendInterval,
    onTick: (remainingSeconds) => {
      countdown.value = remainingSeconds
    },
    onFinished: () => {
      countdown.value = 0
    },
  })
}

function clearCountdown() {
  stopRegisteredCountdown()
  countdown.value = 0
}
</script>

<style scoped lang="scss">
.input-area {
  width: 100%;
  min-height: 72rpx;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  border-radius: 32rpx;
  overflow: hidden;
  background: transparent;
  --cell-background-color: transparent;
  --field-input-text-color: #fff;
  --field-placeholder-text-color: rgba(255, 255, 255, 0.58);
}

.course-comment-input-wrapper {
  flex: 1;
  min-width: 0;
}

.send-btn {
  flex-shrink: 0;
  width: 40rpx;
  height: 40rpx;
  margin: 0 16rpx 0 12rpx;
  opacity: 1;
  transition: opacity 0.2s ease;

  &--disabled {
    opacity: 0.4;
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

:deep(.van-cell) {
  background: transparent;
  padding: 10rpx 0 10rpx 24rpx;
}

:deep(.van-field__body) {
  align-items: center;
}

:deep(.van-field__control) {
  color: #fff !important;
  font-size: 28rpx;
  line-height: 40rpx;
}

:deep(.van-field__control::placeholder) {
  color: rgba(255, 255, 255, 0.58);
}
</style>
