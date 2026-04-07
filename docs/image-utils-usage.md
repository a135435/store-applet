# 图片工具函数和组件使用示例

> 创建时间：2026-04-01
> 状态：已实施

## 快速开始

### 1. 使用图片工具函数

#### 1.1 基础用法

```vue
<template>
  <view class="page">
    <!-- 使用工具函数 -->
    <image :src="bannerUrl" mode="aspectFill" />
  </view>
</template>

<script setup lang="ts">
import { getStaticImageUrl } from '@/utils/imageUtils'

// 获取图片 URL
const bannerUrl = getStaticImageUrl('home/banner.png')
</script>
```

#### 1.2 批量获取图片

```vue
<script setup lang="ts">
import { getStaticImageUrls } from '@/utils/imageUtils'

// 批量获取图片 URL
const tabbarIcons = getStaticImageUrls([
  'tabbar/home.png',
  'tabbar/cart.png',
  'tabbar/user.png'
])

// 结果：['/static/images/tabbar/home.png', '/static/images/tabbar/cart.png', '/static/images/tabbar/user.png']
// 生产环境：['https://paint.olynez.cn/static/images/tabbar/home.png', ...]
</script>
```

#### 1.3 智能处理内外部 URL

```vue
<script setup lang="ts">
import { smartGetImageUrl } from '@/utils/imageUtils'

// 内部路径 - 自动添加 CDN
const internalImage = smartGetImageUrl('home/banner.png')
// 生产环境：https://paint.olynez.cn/static/images/home/banner.png

// 外部 URL - 直接返回
const externalImage = smartGetImageUrl('https://example.com/image.jpg')
// 结果：https://example.com/image.jpg
</script>
```

#### 1.4 使用带版本号的图片（缓存控制）

```vue
<script setup lang="ts">
import { getStaticImageV2Url } from '@/utils/imageUtils'

// 获取带版本号的图片 URL
const imageWithVersion = getStaticImageV2Url('home/banner.png')
// 生产环境：https://paint.olynez.cn/static/images/v2/home/banner.png?v=1.0.0
</script>
```

---

### 2. 使用 JImage 组件

#### 2.1 基础用法

```vue
<template>
  <view class="page">
    <!-- 使用组件（自动处理路径） -->
    <JImage src="home/banner.png" />
  </view>
</template>

<script setup lang="ts">
import JImage from '@/components/JImage/index.vue'
</script>
```

#### 2.2 懒加载

```vue
<template>
  <!-- 默认开启懒加载 -->
  <JImage src="product/list-item.png" lazy />

  <!-- 关闭懒加载（首屏图片） -->
  <JImage src="home/banner.png" :lazy="false" />
</template>
```

#### 2.3 自定义尺寸

```vue
<template>
  <!-- 固定宽高 -->
  <JImage
    src="home/banner.png"
    width="750rpx"
    height="400rpx"
  />

  <!-- 响应式 -->
  <JImage
    src="product/item.png"
    width="100%"
    height="auto"
  />
</template>
```

#### 2.4 圆角图片

```vue
<template>
  <!-- 圆形头像 -->
  <JImage
    src="user/avatar.png"
    width="100rpx"
    height="100rpx"
    :radius="50"
  />

  <!-- 圆角卡片 -->
  <JImage
    src="product/card.png"
    width="300rpx"
    height="200rpx"
    radius="16rpx"
  />
</template>
```

#### 2.5 自定义占位图和错误图

```vue
<template>
  <JImage
    src="home/banner.png"
    placeholder="common/custom-loading.png"
    errorImage="common/custom-error.png"
  />
</template>
```

#### 2.6 事件处理

```vue
<template>
  <JImage
    src="home/banner.png"
    @load="handleLoad"
    @error="handleError"
    @click="handleClick"
  />
</template>

<script setup lang="ts">
const handleLoad = (event: { width: number; height: number }) => {
  console.log('图片加载成功', event.width, event.height)
}

const handleError = (event: { error: Error }) => {
  console.error('图片加载失败', event.error)
}

const handleClick = (event: Event) => {
  console.log('图片被点击')
}
</script>
```

#### 2.7 淡入动画

```vue
<template>
  <!-- 默认开启淡入动画 -->
  <JImage src="home/banner.png" fade />

  <!-- 关闭淡入动画 -->
  <JImage src="home/banner.png" :fade="false" />
</template>
```

---

## 迁移示例

### 示例 1：首页 Banner

**旧代码**：
```vue
<template>
  <image src="/static/images/home/banner.png" mode="aspectFill" />
</template>
```

**新代码（方式 1：使用工具函数）**：
```vue
<template>
  <image :src="bannerUrl" mode="aspectFill" />
</template>

<script setup lang="ts">
import { getStaticImageUrl } from '@/utils/imageUtils'

const bannerUrl = getStaticImageUrl('home/banner.png')
</script>
```

**新代码（方式 2：使用组件）**：
```vue
<template>
  <JImage src="home/banner.png" mode="aspectFill" />
</template>

<script setup lang="ts">
import JImage from '@/components/JImage/index.vue'
</script>
```

---

### 示例 2：商品列表

**旧代码**：
```vue
<template>
  <view v-for="item in products" :key="item.id">
    <image :src="item.image" mode="aspectFill" />
  </view>
</template>
```

**新代码**：
```vue
<template>
  <view v-for="item in products" :key="item.id">
    <JImage :src="item.image" mode="aspectFill" lazy />
  </view>
</template>

<script setup lang="ts">
import JImage from '@/components/JImage/index.vue'
</script>
```

---

### 示例 3：用户头像

**旧代码**：
```vue
<template>
  <image
    :src="userAvatar"
    mode="aspectFill"
    style="width: 100rpx; height: 100rpx; border-radius: 50rpx;"
  />
</template>

<script setup lang="ts">
const userAvatar = '/static/images/user/default-avatar.jpg'
</script>
```

**新代码**：
```vue
<template>
  <JImage
    :src="userAvatar"
    mode="aspectFill"
    width="100rpx"
    height="100rpx"
    :radius="50"
  />
</template>

<script setup lang="ts">
import { getStaticImageUrl } from '@/utils/imageUtils'
import JImage from '@/components/JImage/index.vue'

const userAvatar = getStaticImageUrl('user/default-avatar.jpg')
</script>
```

---

### 示例 4：Tabbar 图标（不使用 CDN）

**注意**：Tabbar 图标应该使用本地文件，不使用 CDN。

**正确做法**：
```vue
<template>
  <image src="/static/images/tabbar/home.png" />
</template>
```

**错误做法**：
```vue
<template>
  <!-- ❌ 不要对 tabbar 图标使用工具函数或组件 -->
  <JImage src="tabbar/home.png" />
</template>
```

---

## 常见场景

### 1. 首屏关键图片

```vue
<template>
  <!-- 关闭懒加载，立即加载 -->
  <JImage
    src="home/banner.png"
    :lazy="false"
    mode="aspectFill"
    width="750rpx"
    height="400rpx"
  />
</template>
```

### 2. 列表图片

```vue
<template>
  <view v-for="item in list" :key="item.id">
    <!-- 开启懒加载，节省流量 -->
    <JImage
      :src="item.image"
      lazy
      mode="aspectFill"
      width="100%"
      height="300rpx"
    />
  </view>
</template>
```

### 3. 动态图片（来自接口）

```vue
<template>
  <!-- smartGetImageUrl 自动处理内外部 URL -->
  <JImage :src="smartGetImageUrl(product.image)" />
</template>

<script setup lang="ts">
import { smartGetImageUrl } from '@/utils/imageUtils'
import JImage from '@/components/JImage/index.vue'

const product = {
  image: 'https://example.com/product.jpg' // 外部 URL
  // 或
  image: 'products/item1.png' // 内部路径
}
</script>
```

### 4. 占位图和错误图

```vue
<template>
  <JImage
    src="home/banner.png"
    placeholder="common/loading.png"
    errorImage="common/error.png"
    :showLoading="true"
    :showError="true"
  />
</template>
```

---

## 最佳实践

### 1. 集中管理图片常量

```typescript
// src/constants/images.ts
import { getStaticImageUrl } from '@/utils/imageUtils'

export const IMAGES = {
  HOME: {
    BANNER: getStaticImageUrl('home/banner.png'),
    LOGO: getStaticImageUrl('home/logo.png')
  },
  USER: {
    AVATAR_DEFAULT: getStaticImageUrl('user/default-avatar.jpg'),
    VIP_ICON: getStaticImageUrl('user/vip-icon.png')
  }
}

// 使用
import { IMAGES } from '@/constants/images'

const banner = IMAGES.HOME.BANNER
```

### 2. 根据场景选择方案

| 场景 | 推荐方案 | 理由 |
|------|---------|------|
| 首屏关键图片 | 工具函数 + 关闭懒加载 | 立即显示 |
| 列表图片 | JImage 组件 + 懒加载 | 节省流量 |
| 动态图片 | smartGetImageUrl | 自动处理内外部 URL |
| Tabbar 图标 | 直接引用路径 | 不使用 CDN |
| 高频使用图片 | 集中管理常量 | 便于维护 |

### 3. 性能优化建议

- ✅ 首屏关键图片关闭懒加载
- ✅ 列表图片开启懒加载
- ✅ 使用合适的图片尺寸
- ✅ 使用 WebP 格式（自动支持）
- ✅ 添加占位图提升体验

---

## 注意事项

1. **Tabbar 图标不使用 CDN**：tabbar 图标必须是本地文件
2. **开发环境不使用 CDN**：便于调试
3. **路径参数不需要前导斜杠**：`home/banner.png` 而非 `/home/banner.png`
4. **外部 URL 自动识别**：无需手动判断
5. **旧代码无需立即迁移**：Vite 插件仍然生效

---

## 相关文档

- [图片工具函数文档](./image-optimization-guide.md)
- [图片组件文档](./image-component-guide.md)
- [迁移计划文档](./image-migration-plan.md)

---

**文档维护**: 本文档由 AI 生成（2026-04-01），根据项目实际情况更新。
