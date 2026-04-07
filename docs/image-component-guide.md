# 图片组件设计文档

> 创建时间：2026-04-01
> 状态：文档记录（暂未实施）

## 概述

本文档设计了统一的图片组件（JImage），用于提供懒加载、占位图、错误处理等功能，提升用户体验和性能。

---

## 设计目标

### 核心功能
1. **懒加载**：延迟加载屏幕外的图片，提升首屏性能
2. **占位图**：加载中显示占位图，避免布局抖动
3. **错误处理**：加载失败显示错误提示
4. **淡入动画**：图片加载完成后淡入显示
5. **WebP 支持**：自动适配 WebP 格式（如果浏览器支持）

### 兼容性
- ✅ 微信小程序
- ✅ H5
- ✅ App
- ⚠️ 不支持的平台会降级处理

---

## 组件设计

### 1. Props 定义

```typescript
interface JImageProps {
  /** 图片路径（相对于 /static/images/ 或完整 URL） */
  src: string

  /** 图片加载模式 */
  mode?: 'scaleToFill' | 'aspectFit' | 'aspectFill' | 'widthFix' | 'heightFix'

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
```

### 2. 默认配置

```typescript
const defaultProps: JImageProps = {
  src: '',
  mode: 'aspectFill',
  lazy: true,          // 默认开启懒加载
  fade: true,          // 默认开启淡入动画
  fadeDuration: 300,   // 淡入时长 300ms
  placeholder: 'common/loading.png',  // 默认占位图
  errorImage: 'common/error.png',     // 默认错误图
  showLoading: true,
  showError: true,
  width: '100%',
  height: 'auto',
  radius: 0,
  customClass: '',
  customStyle: ''
}
```

### 3. 事件定义

```typescript
interface JImageEvents {
  /** 图片加载完成 */
  onLoad: (event: { width: number; height: number }) => void

  /** 图片加载失败 */
  onError: (event: { error: Error }) => void

  /** 图片点击 */
  onClick: (event: Event) => void
}
```

---

## 组件实现

### 完整代码示例

**文件路径**：`src/components/JImage/index.vue`

```vue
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
import { getStaticImageUrl } from '@/utils/imageUtils'

// Props
interface Props {
  src: string
  mode?: 'scaleToFill' | 'aspectFit' | 'aspectFill' | 'widthFix' | 'heightFix'
  lazy?: boolean
  fade?: boolean
  fadeDuration?: number
  placeholder?: string
  errorImage?: string
  showLoading?: boolean
  showError?: boolean
  width?: string | number
  height?: string | number
  radius?: string | number
  customClass?: string
  customStyle?: string
}

const props = withDefaults(defineProps<Props>(), {
  src: '',
  mode: 'aspectFill',
  lazy: true,
  fade: true,
  fadeDuration: 300,
  placeholder: 'common/loading.png',
  errorImage: 'common/error.png',
  showLoading: true,
  showError: true,
  width: '100%',
  height: 'auto',
  radius: 0,
  customClass: '',
  customStyle: ''
})

// Emits
const emit = defineEmits<{
  load: [event: { width: number; height: number }]
  error: [event: { error: Error }]
  click: [event: Event]
}>()

// State
const isLoading = ref(true)
const isLoaded = ref(false)
const hasError = ref(false)
const supportLazyLoad = ref(false)

// Computed
const computedSrc = computed(() => {
  // 如果是完整 URL，直接返回
  if (props.src.startsWith('http://') || props.src.startsWith('https://')) {
    return props.src
  }
  // 否则使用工具函数处理
  return getStaticImageUrl(props.src)
})

const placeholderUrl = computed(() => {
  if (props.placeholder.startsWith('http')) {
    return props.placeholder
  }
  return getStaticImageUrl(props.placeholder)
})

const errorImageUrl = computed(() => {
  if (props.errorImage.startsWith('http')) {
    return props.errorImage
  }
  return getStaticImageUrl(props.errorImage)
})

const showPlaceholder = computed(() => {
  return props.showLoading && isLoading.value && !hasError.value
})

const containerStyle = computed(() => {
  const width = typeof props.width === 'number' ? `${props.width}rpx` : props.width
  const height = typeof props.height === 'number' ? `${props.height}rpx` : props.height
  const radius = typeof props.radius === 'number' ? `${props.radius}rpx` : props.radius

  return {
    width,
    height,
    borderRadius: radius,
    ...parseCustomStyle(props.customStyle)
  }
})

// Methods
const handleLoad = (event: any) => {
  isLoading.value = false
  isLoaded.value = true
  hasError.value = false

  emit('load', {
    width: event.detail.width,
    height: event.detail.height
  })
}

const handleError = (event: any) => {
  isLoading.value = false
  isLoaded.value = false
  hasError.value = true

  console.error('[JImage] 图片加载失败:', props.src)
  emit('error', { error: new Error('Image load failed') })
}

const handleClick = (event: Event) => {
  emit('click', event)
}

const parseCustomStyle = (style: string) => {
  if (!style) return {}
  // 简单的样式字符串解析
  const result: Record<string, string> = {}
  style.split(';').forEach(item => {
    const [key, value] = item.split(':').map(s => s.trim())
    if (key && value) {
      result[key] = value
    }
  })
  return result
}

// Lifecycle
onMounted(() => {
  // 检测平台是否支持懒加载
  // #ifdef MP-WEIXIN || APP-PLUS
  supportLazyLoad.value = true
  // #endif
})
</script>

<style lang="scss" scoped>
.j-image {
  position: relative;
  display: inline-block;
  overflow: hidden;

  &__placeholder,
  &__img,
  &__error {
    width: 100%;
    height: 100%;
    display: block;
  }

  &__img--fade {
    animation: fadeIn 300ms ease-out;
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
```

---

## 使用示例

### 1. 基础用法

```vue
<template>
  <!-- 使用相对路径 -->
  <JImage src="home/banner.png" />

  <!-- 使用完整 URL -->
  <JImage src="https://example.com/image.jpg" />
</template>
```

### 2. 懒加载

```vue
<template>
  <!-- 默认开启懒加载 -->
  <JImage src="home/banner.png" lazy />

  <!-- 关闭懒加载 -->
  <JImage src="home/banner.png" :lazy="false" />
</template>
```

### 3. 自定义尺寸

```vue
<template>
  <!-- 固定宽高 -->
  <JImage src="home/banner.png" width="750rpx" height="400rpx" />

  <!-- 响应式宽度 -->
  <JImage src="home/banner.png" width="100%" height="auto" />
</template>
```

### 4. 圆角图片

```vue
<template>
  <!-- 圆形头像 -->
  <JImage src="user/avatar.png" width="100rpx" height="100rpx" :radius="50" />

  <!-- 圆角卡片 -->
  <JImage src="product/card.png" width="300rpx" height="200rpx" radius="16rpx" />
</template>
```

### 5. 事件处理

```vue
<template>
  <JImage
    src="home/banner.png"
    @load="handleLoad"
    @error="handleError"
    @click="handleClick"
  />
</template>

<script setup>
const handleLoad = (event) => {
  console.log('图片加载成功', event.width, event.height)
}

const handleError = (event) => {
  console.error('图片加载失败', event.error)
}

const handleClick = (event) => {
  console.log('图片被点击')
}
</script>
```

### 6. 自定义占位图和错误图

```vue
<template>
  <JImage
    src="home/banner.png"
    placeholder="common/custom-loading.png"
    errorImage="common/custom-error.png"
  />
</template>
```

---

## 性能优化建议

### 1. 懒加载策略
- **首屏图片**：关闭懒加载，避免延迟
- **列表图片**：开启懒加载，提升性能
- **详情页图片**：开启懒加载，按需加载

### 2. 图片格式
- **优先使用 WebP**：体积减少 25-35%
- **降级方案**：不支持 WebP 时使用 PNG/JPG

### 3. 图片尺寸
- **使用合适的尺寸**：避免加载过大图片
- **使用 CDN 缩略图**：根据场景选择不同尺寸

### 4. 缓存策略
- **版本号控制**：使用 `getStaticImageV2Url()` 添加版本号
- **CDN 缓存**：配置合理的缓存过期时间

---

## 兼容性说明

| 平台 | 懒加载 | WebP | 淡入动画 | 备注 |
|------|--------|------|----------|------|
| 微信小程序 | ✅ | ✅ | ✅ | 完全支持 |
| H5 | ✅ | ✅ | ✅ | 完全支持 |
| App | ✅ | ✅ | ✅ | 完全支持 |
| 支付宝小程序 | ⚠️ | ✅ | ✅ | 懒加载降级处理 |
| 百度小程序 | ⚠️ | ✅ | ✅ | 懒加载降级处理 |

---

## 注意事项

1. **占位图和错误图**：需要提前准备好对应的图片资源
2. **懒加载限制**：部分平台不支持原生懒加载，会降级处理
3. **性能监控**：建议添加图片加载性能监控
4. **内存管理**：大量图片时注意内存占用，及时销毁不可见图片

---

## 相关文档

- [图片工具函数使用指南](./image-optimization-guide.md)
- [迁移计划文档](./image-migration-plan.md)
- [项目根文档](../.claude/CLAUDE.md)

---

**文档维护**: 本文档由 AI 生成（2026-04-01），根据项目实际情况更新。
