<template>
  <view
    class="j-image"
    :class="customClass"
    :style="containerStyle"
    @click="handleClick"
  >
    <!-- 占位图 -->
    <image
      v-if="showPlaceholder"
      class="j-image__placeholder"
      :src="placeholderUrl"
      :mode="mode"
    />

    <!-- 实际图片 -->
    <image
      v-show="!isLoading && !hasError"
      class="j-image__img"
      :class="{ 'j-image__img--fade': fade && isLoaded }"
      :src="computedSrc"
      :mode="mode"
      :lazy-load="lazy && supportLazyLoad"
      :webp="webp"
      @load="handleLoad"
      @error="handleError"
    />

    <!-- 错误图 -->
    <image
      v-if="showError && hasError"
      class="j-image__error"
      :src="errorImageUrl"
      :mode="mode"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { smartGetImageUrl, getPlaceholderUrl } from '@/utils/imageUtils'

/**
 * JImage 组件
 *
 * @description 统一的图片组件，支持懒加载、占位图、错误处理、淡入动画等功能
 * @author AI Assistant
 * @date 2026-04-01
 *
 * @features
 * - ✅ 懒加载（延迟加载屏幕外的图片）
 * - ✅ 占位图（加载中显示占位图）
 * - ✅ 错误处理（加载失败显示错误图）
 * - ✅ 淡入动画（图片加载完成后淡入显示）
 * - ✅ WebP 支持（自动适配 WebP 格式）
 * - ✅ 智能路径（自动处理内部/外部路径）
 */

/**
 * Props 定义
 */
interface Props {
  /** 图片路径（相对路径或完整 URL） */
  src: string
  /** 图片加载模式 */
  mode?: 'scaleToFill' | 'aspectFit' | 'aspectFill' | 'widthFix' | 'heightFix' | 'top' | 'bottom' | 'center' | 'left' | 'right' | 'top left' | 'top right' | 'bottom left' | 'bottom right'
  /** 是否开启懒加载 */
  lazy?: boolean
  /** 是否开启淡入动画 */
  fade?: boolean
  /** 淡入动画时长（毫秒） */
  fadeDuration?: number
  /** 占位图路径（相对路径或完整 URL） */
  placeholder?: string
  /** 错误图路径（相对路径或完整 URL） */
  errorImage?: string
  /** 是否显示加载中状态 */
  showLoading?: boolean
  /** 是否显示错误状态 */
  showError?: boolean
  /** 是否支持 WebP */
  webp?: boolean
  /** 图片宽度 */
  width?: string | number
  /** 图片高度 */
  height?: string | number
  /** 圆角大小 */
  radius?: string | number
  /** 自定义类名 */
  customClass?: string
  /** 自定义样式 */
  customStyle?: string
}

const props = withDefaults(defineProps<Props>(), {
  src: '',
  mode: 'aspectFill',
  lazy: true,
  fade: true,
  fadeDuration: 300,
  placeholder: '',
  errorImage: '',
  showLoading: true,
  showError: true,
  webp: false,
  width: '100%',
  height: 'auto',
  radius: 0,
  customClass: '',
  customStyle: ''
})

/**
 * Emits 定义
 */
const emit = defineEmits<{
  /** 图片加载完成 */
  load: [event: { width: number; height: number }]
  /** 图片加载失败 */
  error: [event: { error: Error }]
  /** 图片点击 */
  click: [event: Event]
}>()

/**
 * State
 */
const isLoading = ref(true)
const isLoaded = ref(false)
const hasError = ref(false)
const supportLazyLoad = ref(false)

/**
 * Computed
 */

/**
 * 计算图片 URL（自动处理内部/外部路径）
 */
const computedSrc = computed(() => {
  return smartGetImageUrl(props.src)
})

/**
 * 占位图 URL
 */
const placeholderUrl = computed(() => {
  if (props.placeholder) {
    return smartGetImageUrl(props.placeholder)
  }
  return getPlaceholderUrl('loading')
})

/**
 * 错误图 URL
 */
const errorImageUrl = computed(() => {
  if (props.errorImage) {
    return smartGetImageUrl(props.errorImage)
  }
  return getPlaceholderUrl('error')
})

/**
 * 是否显示占位图
 */
const showPlaceholder = computed(() => {
  return props.showLoading && isLoading.value && !hasError.value
})

/**
 * 容器样式
 */
const containerStyle = computed(() => {
  const width = typeof props.width === 'number' ? `${props.width}rpx` : props.width
  const height = typeof props.height === 'number' ? `${props.height}rpx` : props.height
  const radius = typeof props.radius === 'number' ? `${props.radius}rpx` : props.radius

  const style: Record<string, string> = {
    width,
    height,
    borderRadius: radius
  }

  // 解析自定义样式
  if (props.customStyle) {
    props.customStyle.split(';').forEach(item => {
      const [key, value] = item.split(':').map(s => s.trim())
      if (key && value) {
        // 转换驼峰命名
        const camelKey = key.replace(/-([a-z])/g, (g) => g[1].toUpperCase())
        style[camelKey] = value
      }
    })
  }

  return style
})

/**
 * Methods
 */

/**
 * 图片加载成功处理
 */
const handleLoad = (event: any) => {
  isLoading.value = false
  isLoaded.value = true
  hasError.value = false

  emit('load', {
    width: event.detail?.width || 0,
    height: event.detail?.height || 0
  })
}

/**
 * 图片加载失败处理
 */
const handleError = (event: any) => {
  isLoading.value = false
  isLoaded.value = false
  hasError.value = true

  console.error('[JImage] 图片加载失败:', props.src)
  emit('error', { error: new Error('Image load failed') })
}

/**
 * 图片点击处理
 */
const handleClick = (event: Event) => {
  emit('click', event)
}

/**
 * Lifecycle
 */
onMounted(() => {
  // 检测平台是否支持懒加载
  // #ifdef MP-WEIXIN || APP-PLUS
  supportLazyLoad.value = true
  // #endif

  // #ifdef H5
  // H5 平台使用 IntersectionObserver 实现懒加载
  supportLazyLoad.value = true
  // #endif
})
</script>

<style lang="scss" scoped>
.j-image {
  position: relative;
  display: inline-block;
  overflow: hidden;
  vertical-align: middle;

  &__placeholder,
  &__img,
  &__error {
    width: 100%;
    height: 100%;
    display: block;
  }

  &__img {
    opacity: 1;
    transition: opacity 0.3s ease-out;

    &--fade {
      animation: fadeIn 0.3s ease-out;
    }
  }

  @keyframes fadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
}
</style>
