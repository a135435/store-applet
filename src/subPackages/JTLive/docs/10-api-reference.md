# JTLive API 参考手册

> 创建时间：2026-04-06
> 最后更新：2026-04-06
> 维护者：JTLive Team

## 📋 概述

本文档提供 JTLive 分包所有 API 接口的完整参考，包括接口路径、参数说明、返回值类型。

---

## 🎯 API 模块分类

### 1. 评论相关接口（comments.ts）

#### 1.1 获取历史评论
```typescript
getCommentList(params: {
  courseId: string
  pageSize?: number
  lastId?: string
}): Promise<CommentListResponse>
```

**功能**：拉取历史评论列表

**参数**：
- `courseId`：课程 ID（必填）
- `pageSize`：每页数量（可选，默认 100）
- `lastId`：最后一条评论 ID（可选，用于分页）

**返回值**：
```typescript
interface CommentListResponse {
  list: Comment[]
  hasMore: boolean
  total: number
}
```

#### 1.2 发送评论
```typescript
sendComment(params: {
  courseId: string
  content: string
  type?: number
}): Promise<SendCommentResponse>
```

**功能**：发送课程评论

**参数**：
- `courseId`：课程 ID（必填）
- `content`：评论内容（必填）
- `type`：评论类型（可选，默认为 1）

**返回值**：
```typescript
interface SendCommentResponse {
  commentId: string
  timestamp: number
}
```

#### 1.3 轮询最新评论标记
```typescript
getLatestCommentMarker(params: {
  courseId: string
}): Promise<LatestMarkerResponse>
```

**功能**：获取最新评论标记（用于增量更新）

**参数**：
- `courseId`：课程 ID（必填）

**返回值**：
```typescript
interface LatestMarkerResponse {
  marker: string
  timestamp: number
}
```

---

### 2. IM 相关接口（im.ts）

#### 2.1 获取 IM 配置
```typescript
getIMConfig(params: {
  courseId: string
}): Promise<IMConfigResponse>
```

**功能**：获取腾讯云 IM 配置信息

**参数**：
- `courseId`：课程 ID（必填）

**返回值**：
```typescript
interface IMConfigResponse {
  sdkAppId: number
  userId: string
  userSig: string
  groupId: string
}
```

---

### 3. 直播相关接口（live.ts）

#### 3.1 获取直播课程详情
```typescript
getLiveCourseDetail(params: {
  courseId: string
}): Promise<LiveCourseDetailResponse>
```

**功能**：获取直播课程详细信息

**参数**：
- `courseId`：课程 ID（必填）

**返回值**：
```typescript
interface LiveCourseDetailResponse {
  courseId: string
  courseName: string
  courseStatus: CourseStatusEnum
  playbackUrl: string
  startTime: number
  endTime: number
  teacher: TeacherInfo
  // ... 更多字段
}
```

#### 3.2 获取直播观看进度
```typescript
getLiveWatchProgress(params: {
  courseId: string
}): Promise<WatchProgressResponse>
```

**功能**：获取用户的直播观看进度

**参数**：
- `courseId`：课程 ID（必填）

**返回值**：
```typescript
interface WatchProgressResponse {
  progress: number
  duration: number
  lastWatchTime: number
}
```

#### 3.3 上报观看进度
```typescript
reportWatchProgress(params: {
  courseId: string
  progress: number
  duration: number
}): Promise<BaseResponse>
```

**功能**：上报直播观看进度

**参数**：
- `courseId`：课程 ID（必填）
- `progress`：当前进度（秒）
- `duration`：总时长（秒）

**返回值**：
```typescript
interface BaseResponse {
  success: boolean
  message?: string
}
```

---

### 4. 商品相关接口（product.ts）

#### 4.1 获取商品列表
```typescript
getProductList(params: {
  courseId: string
  category?: string
}): Promise<ProductListResponse>
```

**功能**：获取直播课程关联的商品列表

**参数**：
- `courseId`：课程 ID（必填）
- `category`：商品分类（可选）

**返回值**：
```typescript
interface ProductListResponse {
  list: Product[]
  total: number
}

interface Product {
  productId: string
  productName: string
  price: number
  originalPrice: number
  stock: number
  image: string
  // ... 更多字段
}
```

#### 4.2 获取商品详情
```typescript
getProductDetail(params: {
  productId: string
}): Promise<ProductDetailResponse>
```

**功能**：获取商品详细信息

**参数**：
- `productId`：商品 ID（必填）

**返回值**：
```typescript
interface ProductDetailResponse {
  productId: string
  productName: string
  description: string
  images: string[]
  skuList: SKU[]
  // ... 更多字段
}
```

---

## 📊 API 统计

| 模块 | 接口数量 | 文件路径 |
|------|---------|---------|
| 评论模块 | 3 | `services/api/comments.ts` |
| IM 模块 | 1 | `services/api/im.ts` |
| 直播模块 | 3 | `services/api/live.ts` |
| 商品模块 | 2 | `services/api/product.ts` |
| **总计** | **9** | - |

---

## 🔧 使用示例

### 示例 1：获取评论列表

```typescript
import { getCommentList } from '@/subPackages/JTLive/services/api/comments'

// 获取第一页评论
const result = await getCommentList({
  courseId: 'course-123',
  pageSize: 50
})

console.log('评论列表:', result.list)
console.log('是否有更多:', result.hasMore)
```

### 示例 2：发送评论

```typescript
import { sendComment } from '@/subPackages/JTLive/services/api/comments'

// 发送文本评论
const result = await sendComment({
  courseId: 'course-123',
  content: '老师讲得真好！',
  type: 1
})

console.log('评论 ID:', result.commentId)
```

### 示例 3：获取 IM 配置

```typescript
import { getIMConfig } from '@/subPackages/JTLive/services/api/im'

// 获取 IM 配置
const config = await getIMConfig({
  courseId: 'course-123'
})

console.log('SDK AppID:', config.sdkAppId)
console.log('User ID:', config.userId)
console.log('Group ID:', config.groupId)
```

---

## 🔗 相关文档

- [01-architecture.md](./01-architecture.md) - 架构总览
- [02-initialization.md](./02-initialization.md) - 初始化流程
- [03-modules.md](./03-modules.md) - 模块说明
- [04-components.md](./04-components.md) - 组件设计
- [09-component-index.md](./09-component-index.md) - 组件索引

---

## 📝 维护说明

### 添加新接口

当添加新 API 接口时，请更新本文档：

1. 在对应的模块下添加接口说明
2. 包含以下信息：
   - 接口名称和函数签名
   - 功能描述
   - 参数说明
   - 返回值类型
   - 使用示例（可选）

### 错误处理

所有 API 接口都应该使用统一的错误处理机制：

```typescript
import { JRequest } from '@/services'

try {
  const result = await JRequest.get({ url: '/api/xxx' })
  // 处理成功结果
} catch (error) {
  // 处理错误
  console.error('API 调用失败:', error)
}
```

---

**文档维护**：本文档由 AI 自动生成（2026-04-06），请根据项目变化及时更新。
