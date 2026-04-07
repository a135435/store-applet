# 图片处理优化指南

> 创建时间：2026-04-01
> 状态：文档记录（暂未实施）

## 概述

本文档记录了图片工具函数的使用方法，供未来迁移时参考。当前项目已实施阶段 1（自动扫描），阶段 2（工具函数）可根据需要逐步引入。

---

## 阶段 1：自动扫描（已实施）✅

### 实施内容
- ✅ 自动扫描 `src/static/images` 目录
- ✅ 替代手动维护的 282 张图片列表
- ✅ 保留现有 CDN（`https://paint.olynez.cn`）

### 核心文件
- `scripts/plugins/scanImages.ts` - 自动扫描工具
- `scripts/plugins/transform.ts` - Vite 插件（已集成自动扫描）
- `scripts/plugins/delFileByPath.ts` - 删除文件插件（已集成自动扫描）

---

## 阶段 2：图片工具函数（待实施）⏳

### 1. 创建工具函数

**文件路径**：`src/utils/imageUtils.ts`

```typescript
/**
 * 图片工具函数
 * 用于统一管理静态图片资源的 URL 生成
 */

const STATIC_IMAGE_PREFIX = '/static/images'

/**
 * 获取静态图片 URL
 * @param path 相对于 /static/images/ 的路径
 * @returns 完整的图片 URL
 *
 * @example
 * // 开发环境
 * getStaticImageUrl('home/banner.png')
 * // 返回: /static/images/home/banner.png
 *
 * @example
 * // 生产环境（.env.production 中配置了 VITE_CDN_URL）
 * getStaticImageUrl('home/banner.png')
 * // 返回: https://paint.olynez.cn/static/images/home/banner.png
 */
export function getStaticImageUrl(path: string): string {
  const baseUrl = import.meta.env.VITE_CDN_URL || ''
  return `${baseUrl}${STATIC_IMAGE_PREFIX}/${path}`
}

/**
 * 获取带版本号的静态图片 URL（用于缓存控制）
 * @param path 相对于 /static/images/ 的路径
 * @returns 带版本号参数的完整图片 URL
 *
 * @example
 * getStaticImageV2Url('home/banner.png')
 * // 返回: https://paint.olynez.cn/static/images/v2/home/banner.png?v=1.0.0
 */
export function getStaticImageV2Url(path: string): string {
  const baseUrl = import.meta.env.VITE_CDN_URL || ''
  const version = import.meta.env.VITE_STATIC_VERSION || ''
  return `${baseUrl}${STATIC_IMAGE_PREFIX}/v2/${path}?v=${version}`
}

/**
 * 批量获取静态图片 URL
 * @param paths 图片路径数组
 * @returns 图片 URL 数组
 */
export function getStaticImageUrls(paths: string[]): string[] {
  return paths.map(path => getStaticImageUrl(path))
}
```

### 2. 环境变量配置

**开发环境** (`env/.env.development`):
```bash
# 开发环境不使用 CDN，直接使用本地文件
VITE_CDN_URL =
```

**生产环境** (`env/.env.production`):
```bash
# 生产环境使用 CDN
VITE_CDN_URL = 'https://paint.olynez.cn'

# 静态资源版本号（用于缓存控制）
VITE_STATIC_VERSION = '1.0.0'
```

### 3. 使用示例

#### 3.1 在 Vue 组件中使用

**旧代码（直接引用）**:
```vue
<template>
  <image src="/static/images/home/banner.png" />
</template>

<script setup>
import bannerImg from '@/static/images/home/banner.png'
</script>
```

**新代码（使用工具函数）**:
```vue
<template>
  <image :src="bannerUrl" />
</template>

<script setup>
import { getStaticImageUrl } from '@/utils/imageUtils'

const bannerUrl = getStaticImageUrl('home/banner.png')
</script>
```

#### 3.2 在 JavaScript/TypeScript 中使用

```typescript
import { getStaticImageUrl } from '@/utils/imageUtils'

// 单个图片
const logoUrl = getStaticImageUrl('common/logo.png')

// 多个图片
const tabbarIcons = [
  getStaticImageUrl('tabbar/home.png'),
  getStaticImageUrl('tabbar/cart.png'),
  getStaticImageUrl('tabbar/user.png')
]
```

#### 3.3 在样式中使用（需要额外处理）

由于 CSS 中的 `background-image` 无法直接使用 JavaScript 变量，建议：

**方案 1：使用内联样式**
```vue
<template>
  <view :style="{ backgroundImage: `url(${bgUrl})` }"></view>
</template>

<script setup>
import { getStaticImageUrl } from '@/utils/imageUtils'
const bgUrl = getStaticImageUrl('home/background.png')
</script>
```

**方案 2：继续使用 Vite 插件处理**（已实施）
```vue
<template>
  <!-- Vite 插件会自动替换为 CDN 地址 -->
  <view style="background-image: url('/static/images/home/background.png')"></view>
</template>
```

---

## 迁移策略

### 渐进式迁移原则

1. **新代码使用工具函数**
   - 新开发的页面和组件使用 `getStaticImageUrl()`
   - 享受统一管理的好处

2. **旧代码保持不变**
   - 现有代码继续使用直接引用
   - Vite 插件已自动处理 CDN 替换

3. **按需迁移**
   - 优先迁移高频使用模块
   - 不强制一次性全部迁移

### 迁移优先级

| 优先级 | 模块 | 理由 |
|--------|------|------|
| **高** | 新功能开发 | 立即享受工具函数好处 |
| **高** | 公共组件 | 复用性强，影响范围大 |
| **中** | 首页、分类页 | 高频访问页面 |
| **低** | 其他页面 | 可逐步迁移 |

---

## 收益分析

### 使用工具函数的好处

| 维度 | 直接引用 | 工具函数 | 收益 |
|------|---------|---------|------|
| **开发体验** | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | 统一管理，易于维护 |
| **CDN 切换** | ⭐⭐（需改代码） | ⭐⭐⭐⭐⭐（改环境变量） | 灵活性提升 |
| **缓存控制** | ⭐⭐ | ⭐⭐⭐⭐⭐（版本号） | 缓存管理更方便 |
| **类型安全** | ⭐⭐⭐ | ⭐⭐⭐⭐⭐（TypeScript） | 减少错误 |

### 保留 Vite 插件的好处

| 维度 | 仅工具函数 | 插件 + 工具函数 | 收益 |
|------|-----------|---------------|------|
| **旧代码兼容** | ❌ 需全部改写 | ✅ 自动处理 | 兼容性好 |
| **维护成本** | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | 双保险 |
| **灵活性** | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | 最优方案 |

---

## 最佳实践

### 1. 命名规范
```typescript
// ✅ 推荐：使用常量存储图片 URL
const HOME_BANNER = getStaticImageUrl('home/banner.png')
const USER_AVATAR_DEFAULT = getStaticImageUrl('user/default-avatar.png')

// ❌ 不推荐：直接在模板中调用
<image :src="getStaticImageUrl('home/banner.png')" />
```

### 2. 集中管理
```typescript
// src/constants/images.ts
export const IMAGES = {
  HOME: {
    BANNER: getStaticImageUrl('home/banner.png'),
    LOGO: getStaticImageUrl('home/logo.png')
  },
  USER: {
    AVATAR_DEFAULT: getStaticImageUrl('user/default-avatar.png')
  }
}

// 使用
import { IMAGES } from '@/constants/images'
const banner = IMAGES.HOME.BANNER
```

### 3. 错误处理
```typescript
export function getStaticImageUrl(path: string): string {
  if (!path) {
    console.warn('[imageUtils] 图片路径不能为空')
    return ''
  }

  const baseUrl = import.meta.env.VITE_CDN_URL || ''
  return `${baseUrl}${STATIC_IMAGE_PREFIX}/${path}`
}
```

---

## 注意事项

1. **环境变量必须以 `VITE_` 开头**才能暴露给客户端代码
2. **开发环境建议不使用 CDN**，便于调试
3. **生产环境必须配置 CDN**，否则图片无法加载
4. **路径参数不需要前导斜杠**（`home/banner.png` 而非 `/home/banner.png`）
5. **Vite 插件仍然生效**，旧代码无需修改

---

## 常见问题

### Q1: 开发环境图片加载失败？
**A**: 检查 `env/.env.development` 中是否配置了 `VITE_CDN_URL`，开发环境应留空。

### Q2: 生产环境图片没有使用 CDN？
**A**: 检查 `env/.env.production` 中 `VITE_CDN_URL` 是否正确配置。

### Q3: 旧代码需要全部改写吗？
**A**: 不需要。Vite 插件会自动处理旧代码中的图片路径，新旧方式可以共存。

### Q4: 如何更新缓存？
**A**: 修改 `VITE_STATIC_VERSION` 环境变量，或使用 `getStaticImageV2Url()` 函数。

---

## 相关文档

- [图片组件设计文档](./image-component-guide.md)
- [迁移计划文档](./image-migration-plan.md)
- [项目根文档](../.claude/CLAUDE.md)

---

**文档维护**: 本文档由 AI 生成（2026-04-01），根据项目实际情况更新。
