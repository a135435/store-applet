# 07 - 商城系统模块分析

> **目标**: 理解商城系统的实现方式

---

## 一、模块概述

### 1.1 功能特性

- 商品列表 (分类、搜索)
- 商品详情 (轮播图、规格选择)
- 购物车功能
- 订单确认
- 地址管理
- 优惠券选择
- 积分商品
- 小程序支付跳转

### 1.2 核心组件

| 组件 | 路径 | 功能 |
|------|------|------|
| `StorePopup` | `StorePopup/index.vue` | 商城主弹窗容器 |
| `GoodsList` | `StorePopup/Pages/GoodsList/` | 商品列表页 |
| `GoodsDetail` | `StorePopup/Pages/GoodsDetail/` | 商品详情页 |
| `ConfirmOrder` | `StorePopup/Pages/ConfirmOrder/` | 确认订单页 |
| `AddressList` | `StorePopup/Pages/AddressList/` | 地址列表页 |
| `EditAddress` | `StorePopup/Pages/EditAddress/` | 编辑地址页 |
| `GoodsSkuModal` | `StorePopup/components/GoodsSkuModal/` | SKU 选择弹窗 |
| `IntegralModal` | `StorePopup/components/IntegralModal/` | 积分商品弹窗 |

---

## 二、页面路由结构

### 2.1 路由定义

```typescript
// StorePopup/index.vue
const pageIndexMap = {
  1: 'GoodsList',      // 商品列表
  2: 'GoodsDetail',    // 商品详情
  3: 'ConfirmOrder',   // 确认订单
  4: 'AddressList',    // 地址列表
  5: 'EditAddress'     // 编辑地址
}

const currentPage = ref(1)
const pageStack = ref<number[]>([1])

// 页面跳转
const navigateTo = (page: number) => {
  pageStack.value.push(page)
  currentPage.value = page
}

// 返回上一页
const goBack = () => {
  if (pageStack.value.length > 1) {
    pageStack.value.pop()
    currentPage.value = pageStack.value[pageStack.value.length - 1]
  }
}
```

### 2.2 页面流程图

```
┌─────────────────────────────────────────────────────────────────┐
│                         StorePopup                               │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                     GoodsList (商品列表)                    │  │
│  │  - 分类标签                                                 │  │
│  │  - 商品卡片列表                                             │  │
│  │  - 搜索功能                                                 │  │
│  └─────────────────────────┬──────────────────────────────────┘  │
│                            │ 点击商品                             │
│                            ▼                                     │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                   GoodsDetail (商品详情)                    │  │
│  │  - 商品轮播图                                               │  │
│  │  - 商品信息                                                 │  │
│  │  - 规格选择 → GoodsSkuModal                                 │  │
│  │  - 购买按钮                                                 │  │
│  └─────────────────────────┬──────────────────────────────────┘  │
│                            │ 点击购买                             │
│                            ▼                                     │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                 ConfirmOrder (确认订单)                     │  │
│  │  - 收货地址 → AddressList/EditAddress                       │  │
│  │  - 商品信息                                                 │  │
│  │  - 优惠券选择 → CouponUseDialog                             │  │
│  │  - 提交订单                                                 │  │
│  └─────────────────────────┬──────────────────────────────────┘  │
│                            │ 提交订单                             │
│                            ▼                                     │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                     支付流程                                │  │
│  │  - 跳转小程序收银台                                         │  │
│  │  - wx-open-launch-weapp                                     │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                 AddressList (地址列表)                      │  │
│  │  - 地址卡片列表                                             │  │
│  │  - 设为默认                                                 │  │
│  │  - 删除地址                                                 │  │
│  │  - 新增/编辑 → EditAddress                                  │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                 EditAddress (编辑地址)                      │  │
│  │  - 收货人信息                                               │  │
│  │  - 手机号                                                   │  │
│  │  - 省市区选择                                               │  │
│  │  - 详细地址                                                 │  │
│  └────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 三、核心数据结构

### 3.1 商品数据

```typescript
// 商品信息
interface GoodsInfo {
  id: string
  name: string
  coverImage: string
  images: string[]
  price: number
  originalPrice: number
  description: string
  stock: number
  salesCount: number
  categoryId: string
  categoryName: string

  // SKU 相关
  skuList: SkuItem[]
  specList: SpecItem[]

  // 积分商品
  isIntegralGoods: boolean
  integralPrice: number
}

// SKU 项
interface SkuItem {
  id: string
  specCombination: Record<string, string>  // 规格组合 { 颜色: '红色', 尺寸: 'M' }
  price: number
  stock: number
  image: string
}

// 规格项
interface SpecItem {
  name: string           // 规格名称 (如: 颜色)
  values: string[]       // 规格值 (如: ['红色', '蓝色'])
}
```

### 3.2 订单数据

```typescript
// 订单信息
interface OrderInfo {
  orderId: string
  orderNo: string
  goodsList: OrderGoodsItem[]
  address: AddressInfo
  totalPrice: number
  discountPrice: number
  couponId: string
  couponName: string
  payPrice: number
  status: OrderStatus
  createTime: string
}

// 订单商品项
interface OrderGoodsItem {
  goodsId: string
  goodsName: string
  goodsImage: string
  skuId: string
  skuName: string
  price: number
  quantity: number
}

// 地址信息
interface AddressInfo {
  id: string
  name: string
  mobile: string
  province: string
  city: string
  district: string
  address: string
  isDefault: boolean
}
```

---

## 四、SKU 选择逻辑

### 4.1 SKU 选择器

```typescript
// useGoodsSku.ts
interface SkuSelector {
  selectedSpecs: Record<string, string>   // 已选规格 { 颜色: '红色' }
  selectedSku: SkuItem | null             // 当前选中 SKU
  quantity: number                        // 数量
}

// 选择规格
const selectSpec = (specName: string, specValue: string) => {
  selectedSpecs.value[specName] = specValue

  // 查找匹配的 SKU
  const matchedSku = findMatchedSku(selectedSpecs.value)
  if (matchedSku) {
    selectedSku.value = matchedSku
  }
}

// 查找匹配的 SKU
const findMatchedSku = (specs: Record<string, string>) => {
  return skuList.find(sku => {
    return Object.entries(specs).every(([key, value]) => {
      return sku.specCombination[key] === value
    })
  })
}

// 检查规格是否可选
const isSpecSelectable = (specName: string, specValue: string) => {
  // 模拟选择该规格
  const tempSpecs = { ...selectedSpecs.value, [specName]: specValue }

  // 查找是否有匹配的 SKU 且有库存
  const matchedSku = findMatchedSku(tempSpecs)
  return matchedSku && matchedSku.stock > 0
}
```

### 4.2 SKU 弹窗组件

```vue
<!-- GoodsSkuModal/index.vue -->
<template>
  <view v-if="visible" class="sku-modal">
    <view class="mask" @tap="handleClose" />
    <view class="container">
      <!-- 商品信息 -->
      <view class="goods-info">
        <image class="image" :src="selectedSku?.image || goods.coverImage" />
        <view class="info">
          <text class="price">¥{{ selectedSku?.price || goods.price }}</text>
          <text class="stock">库存: {{ selectedSku?.stock || goods.stock }}</text>
          <text class="selected">已选: {{ selectedSpecsText }}</text>
        </view>
      </view>

      <!-- 规格选择 -->
      <view class="spec-section">
        <view
          v-for="spec in goods.specList"
          :key="spec.name"
          class="spec-group"
        >
          <text class="spec-name">{{ spec.name }}</text>
          <view class="spec-values">
            <view
              v-for="value in spec.values"
              :key="value"
              class="spec-value"
              :class="{
                selected: selectedSpecs[spec.name] === value,
                disabled: !isSpecSelectable(spec.name, value)
              }"
              @tap="handleSelectSpec(spec.name, value)"
            >
              {{ value }}
            </view>
          </view>
        </view>
      </view>

      <!-- 数量选择 -->
      <view class="quantity-section">
        <text class="label">数量</text>
        <view class="quantity-control">
          <view class="btn" @tap="decreaseQuantity">-</view>
          <text class="value">{{ quantity }}</text>
          <view class="btn" @tap="increaseQuantity">+</view>
        </view>
      </view>

      <!-- 操作按钮 -->
      <view class="action-section">
        <button class="buy-btn" @tap="handleBuy">立即购买</button>
      </view>
    </view>
  </view>
</template>
```

---

## 五、支付流程

### 5.1 小程序支付跳转

```typescript
// H5 跳转小程序支付
const handlePayment = (orderNo: string) => {
  // 使用 wx-open-launch-weapp 跳转小程序
  const weappElement = document.querySelector('#wx-launch-weapp')

  weappElement.setAttribute('path', `/pages/pay/index?orderNo=${orderNo}`)
  weappElement.click()
}
```

### 5.2 小程序内支付

```typescript
// 小程序支付
const handlePayment = async (orderNo: string) => {
  // 1. 获取支付参数
  const res = await QueryOrderPayment({ orderNo })
  const { timeStamp, nonceStr, package: pkg, signType, paySign } = res.data

  // 2. 调用微信支付
  uni.requestPayment({
    provider: 'wxpay',
    timeStamp,
    nonceStr,
    package: pkg,
    signType,
    paySign,
    success: () => {
      // 支付成功
      uni.showToast({ title: '支付成功', icon: 'success' })
      navigateTo('/pages/order/detail?orderNo=' + orderNo)
    },
    fail: (err) => {
      // 支付失败
      if (err.errMsg.includes('cancel')) {
        uni.showToast({ title: '已取消支付', icon: 'none' })
      } else {
        uni.showToast({ title: '支付失败', icon: 'error' })
      }
    }
  })
}
```

---

## 六、API 接口

### 6.1 商品相关

| API | 函数 | 用途 |
|-----|------|------|
| `/applet/goods/list` | `getGoodsList` | 获取商品列表 |
| `/applet/goods/detail` | `getGoodsDetail` | 获取商品详情 |
| `/applet/goods/category` | `getCategoryList` | 获取分类列表 |

### 6.2 订单相关

| API | 函数 | 用途 |
|-----|------|------|
| `/applet/order/create` | `createOrder` | 创建订单 |
| `/applet/order/createPointOrder` | `createPointOrder` | 创建积分订单 |
| `/applet/order/payment` | `queryOrderPayment` | 查询支付参数 |
| `/applet/order/detail` | `getOrderDetail` | 获取订单详情 |
| `/applet/order/list` | `getOrderList` | 获取订单列表 |

### 6.3 地址相关

| API | 函数 | 用途 |
|-----|------|------|
| `/applet/address/list` | `getAddressList` | 获取地址列表 |
| `/applet/address/add` | `addAddress` | 新增地址 |
| `/applet/address/update` | `updateAddress` | 更新地址 |
| `/applet/address/delete` | `deleteAddress` | 删除地址 |
| `/applet/address/default` | `setDefaultAddress` | 设为默认 |

---

## 七、小程序实现

### 7.1 目录结构

```
components/Store/
├── StorePanel.vue          # 商城面板容器
├── GoodsList.vue           # 商品列表
├── GoodsDetail.vue         # 商品详情
├── ConfirmOrder.vue        # 确认订单
├── AddressList.vue         # 地址列表
├── EditAddress.vue         # 编辑地址
├── GoodsSkuModal.vue       # SKU 选择弹窗
└── IntegralModal.vue       # 积分商品弹窗
```

### 7.2 商城状态管理

```typescript
// stores/store.ts
import { defineStore } from 'pinia'

export const useStoreStore = defineStore('store', {
  state: () => ({
    visible: false,
    currentPage: 'GoodsList',
    pageStack: ['GoodsList'],

    // 商品相关
    goodsList: [] as GoodsInfo[],
    currentGoods: null as GoodsInfo | null,

    // 购物车相关
    cartItems: [] as CartItem[],

    // 地址相关
    addressList: [] as AddressInfo[],
    selectedAddress: null as AddressInfo | null,

    // 订单相关
    currentOrder: null as OrderInfo | null
  }),

  actions: {
    async fetchGoodsList(categoryId?: string) {
      const res = await getGoodsList({ categoryId })
      this.goodsList = res.data
    },

    async fetchGoodsDetail(goodsId: string) {
      const res = await getGoodsDetail({ goodsId })
      this.currentGoods = res.data
    },

    async createOrder(data: CreateOrderData) {
      const res = await createOrder(data)
      this.currentOrder = res.data
      return res.data
    },

    navigateTo(page: string) {
      this.pageStack.push(page)
      this.currentPage = page
    },

    goBack() {
      if (this.pageStack.length > 1) {
        this.pageStack.pop()
        this.currentPage = this.pageStack[this.pageStack.length - 1]
      }
    }
  }
})
```

### 7.3 商品列表组件

```vue
<!-- components/Store/GoodsList.vue -->
<template>
  <view class="goods-list">
    <!-- 分类标签 -->
    <scroll-view class="category-tabs" scroll-x>
      <view
        v-for="item in categories"
        :key="item.id"
        class="tab-item"
        :class="{ active: activeCategory === item.id }"
        @tap="handleCategoryChange(item.id)"
      >
        {{ item.name }}
      </view>
    </scroll-view>

    <!-- 商品列表 -->
    <scroll-view class="goods-scroll" scroll-y @scrolltolower="loadMore">
      <view class="goods-grid">
        <view
          v-for="goods in goodsList"
          :key="goods.id"
          class="goods-card"
          @tap="handleGoodsClick(goods)"
        >
          <image class="cover" :src="goods.coverImage" mode="aspectFill" />
          <view class="info">
            <text class="name">{{ goods.name }}</text>
            <view class="price-row">
              <text class="price">¥{{ goods.price }}</text>
              <text class="original">¥{{ goods.originalPrice }}</text>
            </view>
            <text class="sales">已售 {{ goods.salesCount }}</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useStoreStore } from '@/stores/store'

const storeStore = useStoreStore()
const activeCategory = ref('')
const categories = ref([])
const goodsList = ref([])

onMounted(async () => {
  // 加载分类
  const res = await getCategoryList()
  categories.value = [{ id: '', name: '全部' }, ...res.data]

  // 加载商品
  await loadGoods()
})

const handleCategoryChange = (categoryId: string) => {
  activeCategory.value = categoryId
  loadGoods()
}

const handleGoodsClick = (goods: GoodsInfo) => {
  storeStore.currentGoods = goods
  storeStore.navigateTo('GoodsDetail')
}

const loadGoods = async () => {
  await storeStore.fetchGoodsList(activeCategory.value)
  goodsList.value = storeStore.goodsList
}
</script>
```

---

## 八、关键文件

| 文件 | 功能 |
|------|------|
| `src/views/Exam/views/StreamRoomStyleView/components/StorePopup/index.vue` | 商城主容器 |
| `src/views/Exam/views/StreamRoomStyleView/components/StorePopup/Pages/GoodsList/` | 商品列表 |
| `src/views/Exam/views/StreamRoomStyleView/components/StorePopup/Pages/GoodsDetail/` | 商品详情 |
| `src/views/Exam/views/StreamRoomStyleView/components/StorePopup/Pages/ConfirmOrder/` | 确认订单 |
| `src/views/Exam/views/StreamRoomStyleView/components/StorePopup/components/GoodsSkuModal/` | SKU 选择 |
| `src/views/Exam/hooks/useStorePopup.ts` | 商城弹窗状态 |
| `src/views/Exam/hooks/useStoreAutoDownUp.ts` | 商品上下架 |
