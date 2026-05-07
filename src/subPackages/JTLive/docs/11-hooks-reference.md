# JTLive Hooks 参考手册

> 创建时间：2026-04-06
> 最后更新：2026-05-05
> 维护者：JTLive Team

## 📋 概述

本文档提供 JTLive 分包所有组合式函数（Hooks）的完整参考，包括函数签名、参数说明、返回值类型。

---

## 🎯 Hooks 分类

### 1. 核心层 Hooks（hooks/）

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

#### 1.2 useJTLiveLogin

**功能**：JTLive 登录流程封装，负责短链 state 解析、Token 获取、登录后跳转衔接
**路径**：`hooks/useJTLiveLogin.ts`

#### 1.3 usePermission

**功能**：登录态、互动权限、发言权限和禁言能力判断
**路径**：`hooks/usePermission.ts`

#### 1.4 useLocalTimeCalibration

**功能**：本地时间与服务端时间差校准（@copyFrom S 分包）
**路径**：`hooks/useLocalTimeCalibration.ts`

#### 1.5 useVirtualNumber

**功能**：虚拟人数 Hook，根据配置在范围内随机波动展示在线人数
**路径**：`hooks/useVirtualNumber.ts`

#### 1.6 config

**功能**：评论模块等基础配置读取入口（IM/评论/播放器配置）
**路径**：`hooks/config.ts`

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

> 2026-05-05 更新：补充 16 个缺失的页面层 Hooks，修正 useLiveWatchProgress → useLiveWatchSession

#### 4.1 useLiveRoomPage

**功能**：页面组合 Hook，统一拼装初始化、会话、UI 与业务特性输出；唯一页面级暂停/恢复编排层
**路径**：`pages/index/hooks/useLiveRoomPage.ts`

#### 4.2 useLiveRoomPageContext

**功能**：页面上下文的 provide/inject 封装
**路径**：`pages/index/hooks/useLiveRoomPageContext.ts`

#### 4.3 useLiveRoomPageSession

**功能**：页面参数解析、初始化触发、onHide/onShow 回调、卸载清理、分享参数组装
**路径**：`pages/index/hooks/useLiveRoomPageSession.ts`

#### 4.4 useLiveInit

**功能**：页面初始化总控，串联权限、详情、播放器、IM、进出房和清理流程；区分"暂离恢复"与"真正离房"
**路径**：`pages/index/hooks/useLiveInit.ts`

#### 4.5 useLiveBootstrap

**功能**：初始化前置数据装配，负责系统变量、state 解析、直播详情和状态归一化
**路径**：`pages/index/hooks/useLiveBootstrap.ts`

#### 4.6 usePlayerControl

**功能**：页面层播放器轻桥接，负责把页面初始化状态写入 Player Store
**路径**：`pages/index/hooks/usePlayerControl.ts`

#### 4.7 useIMConnect

**功能**：页面侧 IM 连接桥接层，负责唯一会话抢占、严格串行的连接/断开/重连、消息归一化和评论发送
**路径**：`pages/index/hooks/useIMConnect.ts`

#### 4.8 useLiveRoomFeatures

**功能**：业务能力总装配层，组合商品、红包、优惠券、签到、答题、完播奖励等功能
**路径**：`pages/index/hooks/useLiveRoomFeatures.ts`

#### 4.9 useLiveRoomUI

**功能**：页面显示态、评论输入态和播放器事件到 UI 的映射
**路径**：`pages/index/hooks/useLiveRoomUI.ts`

#### 4.10 useLiveWatchSession

**功能**：观看计时唯一真实时间源，维护 watchedSeconds / isTracking / isMediaCompleted
**路径**：`pages/index/hooks/useLiveWatchSession.ts`
> 注：前身为 `useLiveWatchProgress`，已重命名为 `useLiveWatchSession` 以区分 modules/watch 下的会话引擎

#### 4.11 useLiveStore

**功能**：商品入口、推荐商品卡、小黄车推送、商品详情弹层联动
**路径**：`pages/index/hooks/useLiveStore.ts`

#### 4.12 useLiveRedPacket

**功能**：红包入口、红包弹层、倒计时与奖励联动管理
**路径**：`pages/index/hooks/useLiveRedPacket.ts`

#### 4.13 useLiveCoupon

**功能**：优惠券列表、发券弹层和领券动作管理
**路径**：`pages/index/hooks/useLiveCoupon.ts`

#### 4.14 useLiveAnswer

**功能**：答题入口、答题校验、答题奖励结果与自动弹出逻辑
**路径**：`pages/index/hooks/useLiveAnswer.ts`

#### 4.15 useLiveCheckIn

**功能**：课程签到时机判断、签到弹窗展示与签到结果状态
**路径**：`pages/index/hooks/useLiveCheckIn.ts`

#### 4.16 useCompletionReward

**功能**：完播奖励入口、奖励拉取和奖励弹层状态管理
**路径**：`pages/index/hooks/useCompletionReward.ts`

#### 4.17 useLiveLottery

**功能**：抽奖弹层和抽奖结果管理
**路径**：`pages/index/hooks/useLiveLottery.ts`

#### 4.18 useLiveWelfare

**功能**：福袋弹层和福袋倒计时管理
**路径**：`pages/index/hooks/useLiveWelfare.ts`

#### 4.19 useLivePointsNotice

**功能**：积分提示弹层和积分提醒展示时机控制
**路径**：`pages/index/hooks/useLivePointsNotice.ts`

#### 4.20 useLiveSystemMessage

**功能**：系统消息处理
**路径**：`pages/index/hooks/useLiveSystemMessage.ts`

#### 4.21 useLiveActivityRedPacket

**功能**：活动红包处理（区别于 useLiveRedPacket 的普通红包）
**路径**：`pages/index/hooks/useLiveActivityRedPacket.ts`

#### 4.22 useRewardData

**功能**：奖励数据管理
**路径**：`pages/index/hooks/useRewardData.ts`

#### 4.23 useRewardTracks

**功能**：奖励轨道追踪管理
**路径**：`pages/index/hooks/useRewardTracks.ts`

#### 辅助文件（非 Hook）

| 文件 | 功能 |
|------|------|
| `pages/index/hooks/interactionPayload.ts` | 交互载荷工具 |
| `pages/index/hooks/rewardTypes.ts` | 奖励相关类型定义 |
| `pages/index/hooks/watch/` | 观看相关辅助目录 |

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

#### 5.11 usePreview

**功能**：商品图/视频预览逻辑
**路径**：`components/store/StorePopup/pages/GoodsDetail/hooks/usePreview.ts`

---

## 📊 Hooks 统计

| 类别 | 数量 | 路径 |
|------|------|------|
| 核心层 Hooks + 配置 | 6 | `hooks/` |
| 评论模块 Hooks | 1 | `modules/im/hooks/` |
| 播放器模块 Hooks | 1 | `modules/player/` |
| 页面层 Hooks | 23 | `pages/index/hooks/` |
| 组件层 Hooks | 11 | `components/*/hooks/` |
| **总计** | **42** | - |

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
