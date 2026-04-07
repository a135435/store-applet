# JTLive Hooks 参考手册

> 创建时间：2026-04-06
> 最后更新：2026-04-06
> 维护者：JTLive Team

## 📋 概述

本文档提供 JTLive 分包所有组合式函数（Hooks）的完整参考，包括函数签名、参数说明、返回值类型。

---

## 🎯 Hooks 分类

### 1. 核心层 Hooks（core/hooks）

#### 1.1 useRegisteredCountdown
```typescript
useRegisteredCountdown(options: {
  namespace: TimerNamespace
  label: string
}): {
  countdown: Ref<number>
  startCountdown: (seconds: number) => void
  stopCountdown: () => void
}
```

**功能**：注册式倒计时 Hook，使用全局定时器注册表

**参数**：
- `namespace`：定时器命名空间
- `label`：定时器标签

**返回值**：
- `countdown`：当前倒计时（秒）
- `startCountdown`：开始倒计时
- `stopCountdown`：停止倒计时

**使用示例**：
```typescript
import { useRegisteredCountdown, TimerNamespace } from '@/subPackages/JTLive/hooks'

const { countdown, startCountdown } = useRegisteredCountdown({
  namespace: TimerNamespace.UI,
  label: 'CommentInput'
})

// 开始 10 秒倒计时
startCountdown(10)

// 停止倒计时
stopCountdown()
```

---

### 2. 评论模块 Hooks（modules/im/hooks）

#### 2.1 useComment
```typescript
useComment(): {
  comments: Ref<Comment[]>
  sendComment: (text: string) => Promise<void>
  loadMore: () => Promise<void>
  hasMore: Ref<boolean>
}
```

**功能**：评论管理 Hook

**返回值**：
- `comments`：评论列表
- `sendComment`：发送评论
- `loadMore`：加载更多
- `hasMore`：是否有更多

---

### 3. 播放器模块 Hooks（modules/player）

#### 3.1 usePlayer
```typescript
usePlayer(options: PlayerInitOptions): BasePlayerHookReturn
```

**功能**：播放器控制 Hook

**参数**：
```typescript
interface PlayerInitOptions {
  playerId?: string
  playerType?: PlayerType
  src?: string
  autoplay?: boolean
  muted?: boolean
}
```

**返回值**：
```typescript
interface BasePlayerHookReturn {
  playerId: string
  playerType: PlayerType
  playState: Ref<PlayerStatus>
  isPlaying: Ref<boolean>
  currentTime: Ref<number>
  duration: Ref<number>

  play: () => Promise<void>
  pause: () => void
  seek: (time: number) => void
  setVolume: (volume: number) => void
  screenshot: () => Promise<string>
  // ... 更多方法
}
```

**使用示例**：
```typescript
import { usePlayer } from '@/subPackages/JTLive/modules/player'

const {
  playerId,
  isPlaying,
  currentTime,
  play,
  pause
} = usePlayer({
  src: 'https://example.com/live.m3u8',
  autoplay: true
})

// 播放
await play()

// 暂停
pause()
```

---

### 4. 页面层 Hooks（pages/index/hooks）

#### 4.1 useLiveRoomPage
```typescript
useLiveRoomPage(): {
  initStatus: Ref<InitStatus>
  courseStatus: Ref<CourseStatusEnum>
  liveCourseDetail: Ref<LiveCourseDetail>
  initRoom: (courseId: string) => Promise<void>
  destroyRoom: () => void
}
```

**功能**：直播间页面主 Hook

**返回值**：
- `initStatus`：初始化状态
- `courseStatus`：课程状态
- `liveCourseDetail`：课程详情
- `initRoom`：初始化房间
- `destroyRoom`：销毁房间

#### 4.2 useLiveStore
```typescript
useLiveStore(): {
  store: LiveStore
  products: Ref<Product[]>
  currentProduct: Ref<Product | null>
  loadProducts: () => Promise<void>
  openStore: () => void
  closeStore: () => void
}
```

**功能**：商店管理 Hook

#### 4.3 useLiveAnswer
```typescript
useLiveAnswer(): {
  questions: Ref<Question[]>
  currentQuestion: Ref<Question | null>
  answerQuestion: (questionId: string, answer: string) => Promise<void>
  openAnswer: () => void
  closeAnswer: () => void
}
```

**功能**：问答管理 Hook

#### 4.4 useLiveLottery
```typescript
useLiveLottery(): {
  lotteryInfo: Ref<LotteryInfo | null>
  participateLottery: () => Promise<void>
  openLottery: () => void
  closeLottery: () => void
}
```

**功能**：抽奖管理 Hook

#### 4.5 useLiveCoupon
```typescript
useLiveCoupon(): {
  coupons: Ref<Coupon[]>
  receiveCoupon: (couponId: string) => Promise<void>
  openCoupon: () => void
  closeCoupon: () => void
}
```

**功能**：优惠券管理 Hook

#### 4.6 useLiveRedPacket
```typescript
useLiveRedPacket(): {
  redPacketInfo: Ref<RedPacketInfo | null>
  grabRedPacket: () => Promise<void>
  openRedPacket: () => void
  closeRedPacket: () => void
}
```

**功能**：红包管理 Hook

#### 4.7 useLiveCheckIn
```typescript
useLiveCheckIn(): {
  checkInInfo: Ref<CheckInInfo | null>
  checkIn: () => Promise<void>
  openCheckIn: () => void
  closeCheckIn: () => void
}
```

**功能**：签到管理 Hook

#### 4.8 useLiveWatchProgress
```typescript
useLiveWatchProgress(): {
  progress: Ref<number>
  duration: Ref<number>
  reportProgress: () => void
  startWatch: () => void
  stopWatch: () => void
}
```

**功能**：观看进度管理 Hook

---

### 5. 组件层 Hooks（components/*/hooks）

#### 5.1 useFeedback
```typescript
useFeedback(): {
  submitFeedback: (content: string) => Promise<void>
  uploadImage: (file: File) => Promise<string>
}
```

**功能**：反馈提交 Hook
**路径**：`components/feedback/FeedbackButton/hooks/useFeedback.ts`

#### 5.2 useManagementInfo
```typescript
useManagementInfo(): {
  managerInfo: Ref<ManagerInfo | null>
  loadManagerInfo: () => Promise<void>
}
```

**功能**：管理信息 Hook
**路径**：`components/management/ManagementInformation/hooks/useManagementInfo.ts`

#### 5.3 useCart
```typescript
useCart(): {
  cartItems: Ref<CartItem[]>
  addToCart: (sku: SKU) => void
  removeFromCart: (skuId: string) => void
  updateQuantity: (skuId: string, quantity: number) => void
  clearCart: () => void
}
```

**功能**：购物车管理 Hook
**路径**：`components/store/StorePopup/components/GoodsSkuModal/hooks/useCart.ts`

#### 5.4 useIntegral
```typescript
useIntegral(): {
  integralBalance: Ref<number>
  useIntegral: (amount: number) => void
  loadIntegralBalance: () => Promise<void>
}
```

**功能**：积分管理 Hook
**路径**：`components/store/StorePopup/components/IntegralModal/hooks/useIntegral.ts`

#### 5.5 useSkuBuy
```typescript
useSkuBuy(): {
  selectedSku: Ref<SKU | null>
  selectSku: (sku: SKU) => void
  buyNow: () => Promise<void>
  addToCart: () => void
}
```

**功能**：SKU 购买 Hook
**路径**：`components/store/StorePopup/hooks/useSkuBuy.ts`

#### 5.6 useEditAddress
```typescript
useEditAddress(): {
  addressForm: Ref<AddressForm>
  saveAddress: () => Promise<void>
  loadAddress: (addressId: string) => Promise<void>
  validateForm: () => boolean
}
```

**功能**：编辑地址 Hook
**路径**：`components/store/StorePopup/pages/EditAddress/hooks/useEditAddress.ts`

#### 5.7 useGoodsInfo
```typescript
useGoodsInfo(): {
  goodsInfo: Ref<Goods | null>
  loadGoodsInfo: (goodsId: string) => Promise<void>
}
```

**功能**：商品信息 Hook
**路径**：`components/store/StorePopup/pages/GoodsDetail/hooks/useGoodsInfo.ts`

#### 5.8 useCureInfo
```typescript
useCureInfo(): {
  cureInfo: Ref<CureInfo | null>
  loadCureInfo: (goodsId: string) => Promise<void>
}
```

**功能**：药品说明 Hook
**路径**：`components/store/StorePopup/pages/GoodsDetail/hooks/useCureInfo.ts`

#### 5.9 useGoodsData
```typescript
useGoodsData(): {
  goodsList: Ref<Goods[]>
  loadGoods: (categoryId?: string) => Promise<void>
  hasMore: Ref<boolean>
  loadMore: () => Promise<void>
}
```

**功能**：商品列表数据 Hook
**路径**：`components/store/StorePopup/pages/GoodsList/hooks/useGoodsData.ts`

#### 5.10 useCateData
```typescript
useCateData(): {
  categories: Ref<Category[]>
  loadCategories: () => Promise<void>
  currentCategory: Ref<string>
  selectCategory: (categoryId: string) => void
}
```

**功能**：分类数据 Hook
**路径**：`components/store/StorePopup/pages/GoodsList/hooks/useCateData.ts`

---

## 📊 Hooks 统计

| 类别 | 数量 | 路径 |
|------|------|------|
| 核心层 Hooks | 1 | `hooks/` |
| 评论模块 Hooks | 1 | `modules/im/hooks/` |
| 播放器模块 Hooks | 1 | `modules/player/` |
| 页面层 Hooks | 9 | `pages/index/hooks/` |
| 组件层 Hooks | 10 | `components/*/hooks/` |
| **总计** | **22** | - |

---

## 🔧 使用规范

### 命名规范
- 所有 Hook 以 `use` 开头
- 使用 camelCase 命名
- 示例：`useLiveRoom`, `usePlayer`, `useComment`

### 返回值规范
- 返回对象，包含响应式数据和方法
- 响应式数据使用 `Ref` 或 `ComputedRef`
- 方法使用普通函数

### 使用示例
```typescript
// ✅ 正确：解构使用
const { comments, sendComment } = useComment()

// ❌ 错误：直接调用
useComment().sendComment('test')
```

---

## 🔗 相关文档

- [01-architecture.md](./01-architecture.md) - 架构总览
- [03-modules.md](./03-modules.md) - 模块说明
- [09-component-index.md](./09-component-index.md) - 组件索引
- [10-api-reference.md](./10-api-reference.md) - API 参考

---

## 📝 维护说明

### 添加新 Hook

当添加新 Hook 时，请更新本文档：

1. 在对应的分类下添加 Hook 说明
2. 包含以下信息：
   - Hook 名称和函数签名
   - 功能描述
   - 参数说明
   - 返回值类型
   - 使用示例

### 最佳实践

1. **单一职责**：每个 Hook 只负责一个功能
2. **可复用**：避免在 Hook 中硬编码业务逻辑
3. **类型安全**：使用 TypeScript 定义类型
4. **文档完善**：添加 JSDoc 注释

---

**文档维护**：本文档由 AI 自动生成（2026-04-06），请根据项目变化及时更新。
