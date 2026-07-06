[PROJECT_DOC.md](https://github.com/user-attachments/files/29689318/PROJECT_DOC.md)
# 九维商城小程序（jw-store-mp）项目文档

> **文档版本**：1.0.0  
> **最后更新**：2026-07-03  
> **当前分支**：`prod.1.3.7.3.20250916.courseAll.p6.1`

---

## 目录

- [1. 项目概述](#1-项目概述)
- [2. 技术栈](#2-技术栈)
- [3. 目录结构](#3-目录结构)
- [4. 核心架构设计](#4-核心架构设计)
- [5. 状态管理（Pinia Stores）](#5-状态管理pinia-stores)
- [6. 网络请求层](#6-网络请求层)
- [7. 路由系统](#7-路由系统)
- [8. 缓存系统](#8-缓存系统)
- [9. Hooks 组合式函数](#9-hooks-组合式函数)
- [10. 业务模块详解](#10-业务模块详解)
- [11. 构建与部署](#11-构建与部署)
- [12. 环境配置](#12-环境配置)
- [13. 关键枚举定义](#13-关键枚举定义)
- [14. 开发指南](#14-开发指南)

---

## 1. 项目概述

### 1.1 项目简介

九维商城小程序（`jw-store-mp`）是一个基于 **uni-app + Vue 3** 构建的健康医药电商+社群综合平台。项目主要面向微信小程序端，同时具备多端编译能力（H5、App 等）。

### 1.2 核心业务领域

| 业务模块 | 说明 |
|---------|------|
| **商城核心** | 商品列表、商品详情、购物车、订单确认、收银台支付 |
| **医疗健康** | 在线问诊（医生列表、问诊聊天）、处方管理、用药人管理 |
| **分销系统** | 分销中心、客户管理、分销订单、邀请 |
| **积分商城** | 积分兑换、积分记录 |
| **社群业务** | 课程内容、社群登录、奖励中心（独立体系，命名空间为 `S`） |
| **内容运营** | 内容文章、视频、直播 |
| **用户中心** | 身份认证、收货地址、账户余额、经营资质 |

### 1.3 小程序基础信息

- **AppID（微信）**：`wx39e3ab933524e1c2`
- **uni-app AppID**：`__UNI__FA29B20`
- **版本号**：`1.0.0`（versionCode: 100）
- **Vue 版本**：Vue 3
- **自定义 TabBar**：是（`custom: true`）

---

## 2. 技术栈

### 2.1 核心框架

| 技术 | 版本 | 用途 |
|------|------|------|
| uni-app | 3.0.0-3081220230817001 | 跨端开发框架 |
| Vue 3 | ^3.2.45 | 前端框架 |
| TypeScript | ^4.9.4 | 类型系统 |
| Vite | 4.1.4 | 构建工具 |
| Pinia | ^2.0.33 | 状态管理 |

### 2.2 关键依赖

| 依赖 | 版本 | 用途 |
|------|------|------|
| `@tencentcloud/chat` | ^3.5.4 | 腾讯云 IM SDK（即时通讯） |
| `aegis-mp-sdk` | ^1.39.1 | 前端监控 |
| `crypto-js` | ^4.2.0 | 加密/解密 |
| `dayjs` | ^1.11.10 | 日期处理 |
| `js-base64` | ^3.7.8 | Base64 编解码 |
| `vue-i18n` | ^9.1.9 | 国际化 |

### 2.3 UI 组件

- **Vant Weapp**：微信小程序原生组件库（位于 `src/wxcomponents/vant/`）
- **mp-html**：富文本渲染组件
- **vision-player**：视频播放插件（`plugin://visionPlayer/vision-player`）
- **vod-player**：点播播放插件

### 2.4 开发依赖

| 依赖 | 用途 |
|------|------|
| `sass` / `less` | CSS 预处理器 |
| `sharp` | 图片处理（构建时压缩大图） |
| `cross-env` | 跨平台环境变量设置 |
| `module-alias` | 模块别名（预构建脚本） |
| `vue-tsc` | Vue TypeScript 类型检查 |
| `miniprogram-api-typings` | 小程序 API 类型定义 |

---

## 3. 目录结构

```
store-applet/
├── index.html                  # H5 入口 HTML
├── package.json                # 项目依赖与脚本配置
├── pnpm-lock.yaml              # pnpm 锁文件
├── pre_build_tsconfig.json     # 预构建 TypeScript 配置
├── PROJECT_DOC.md              # 本文档
├── scripts/                    # 构建脚本
│   ├── build.js                # 通用构建逻辑
│   ├── build.wx.js             # 微信小程序构建入口
│   ├── dev.wx.js               # 微信小程序开发入口
│   ├── fileUtils.js            # 文件工具（图片过滤/压缩）
│   ├── plugins/                # 构建插件
│   └── preBuild/               # 预构建输出目录（TS -> JS 编译）
└── src/                        # 源代码
    ├── App.vue                 # 应用根组件
    ├── main.ts                 # 应用入口
    ├── manifest.json           # uni-app 应用配置
    ├── pages.json              # 页面路由配置（由预构建生成）
    ├── env.d.ts                # 环境变量类型声明
    ├── uni.scss                # 全局样式变量
    ├── assets/                 # 资源文件
    ├── components/             # 公共组件
    │   ├── BannerContainer/    # 轮播容器
    │   ├── DialogModal/        # 对话框
    │   ├── IntegralGoodsModule/# 积分商品模块
    │   ├── LoadLoading/        # 加载动画
    │   ├── MaskBanner/         # 遮罩轮播
    │   ├── MediaPreview/       # 媒体预览
    │   ├── Navigation/         # 导航组件
    │   ├── PharmaceuticalInformation/ # 药品信息
    │   ├── PriceModal/         # 价格弹窗
    │   ├── S/                  # 社群相关组件
    │   ├── Tabbar/             # 自定义底部导航栏
    │   ├── TagBtn/             # 标签按钮
    │   ├── ToastBanner/        # 提示横幅
    │   ├── VideoComment/       # 视频评论
    │   ├── GoodsTitle.vue      # 商品标题
    │   └── Placeholder.vue     # 占位组件
    ├── config/                 # 配置
    │   ├── pagesConfig.ts      # 页面配置（预构建源）
    │   └── types.ts            # 配置类型
    ├── enum/                   # 枚举定义
    │   ├── S/                  # 社群枚举
    │   ├── cacheKeysEnum.ts    # 缓存键
    │   ├── goodsTypeEnum.ts    # 商品类型
    │   ├── IM.ts               # 即时通讯
    │   ├── inquiryEnum.ts      # 问诊
    │   ├── storeNamesEnum.ts   # 商城/Store 名称
    │   ├── systemConfigEnum.ts # 系统配置
    │   ├── userTypeEnum.ts     # 用户类型
    │   └── ...                 # 其他枚举
    ├── hooks/                  # 组合式函数
    │   ├── common/             # 通用 hooks
    │   ├── S/                  # 社群 hooks
    │   ├── payment.ts          # 支付
    │   ├── useLogin.ts         # 登录
    │   ├── useRoute.ts         # 路由
    │   ├── useShare.ts         # 分享
    │   ├── useChat.ts          # 聊天
    │   ├── useHomeData.ts      # 首页数据
    │   └── ...                 # 其他 hooks
    ├── layouts/                # 布局组件
    ├── pages/                  # 主包页面
    │   ├── Home/               # 首页
    │   ├── Cart/               # 购物车
    │   ├── Category/           # 分类
    │   ├── User/               # 个人中心
    │   ├── Login/              # 登录
    │   ├── Pay/                # 收银台
    │   ├── Search/             # 搜索
    │   ├── Therapy/            # 健康疗法
    │   ├── Webview/            # WebView
    │   └── ...                 # 其他页面
    ├── routes/                 # 路由配置
    │   ├── enums/              # 路由名称枚举
    │   ├── maps/               # 路由映射（15 个模块）
    │   ├── utils/              # 路由工具（跳转/URL 解析）
    │   └── types.ts            # 路由类型
    ├── services/               # API 服务层
    │   ├── api/                # API 接口（35 个模块）
    │   │   ├── S/              # 社群 API（14 个文件）
    │   │   ├── common/         # 公共 API
    │   │   ├── video/          # 视频 API
    │   │   ├── account.ts      # 账户/登录
    │   │   ├── product.ts      # 商品/购物车/积分商品
    │   │   ├── Order.ts        # 订单/售后/积分订单
    │   │   ├── payment.ts      # 支付
    │   │   └── ...             # 其他 API
    │   └── index.ts            # 请求实例
    ├── static/                 # 静态资源（图片/图标/CSS）
    ├── stores/                 # Pinia 状态管理
    │   ├── modules/            # 商城 Store（system/user/distribution）
    │   ├── S/                  # 社群 Store（user）
    │   └── index.ts            # Pinia 实例
    ├── style/ & styles/        # 全局样式
    ├── subPackages/            # 分包页面
    │   ├── User/               # 用户中心分包
    │   ├── Order/              # 订单分包
    │   ├── GoodsDetail/        # 商品详情分包
    │   ├── Distribute/         # 分销分包
    │   ├── Inquiry/            # 问诊分包
    │   ├── Prescription/       # 处方分包
    │   ├── PlaceOrder/         # 代下单分包
    │   ├── S/                  # 社群分包（434 文件，最大）
    │   ├── ContentArticle/     # 内容文章分包
    │   └── Live/               # 直播分包
    ├── type/                   # TypeScript 类型定义
    ├── utils/                  # 工具库
    │   ├── cache/              # 缓存系统（加密存储）
    │   ├── http/               # HTTP 请求封装
    │   ├── imSdkUtils/         # IM SDK 工具
    │   ├── notify/             # 通知工具
    │   ├── S/                  # 社群工具（26 个文件）
    │   ├── wxSdkUtils/         # 微信 SDK 工具
    │   ├── accountUtils.ts     # 账户工具
    │   ├── crypto.ts           # 加密/解密
    │   ├── envUtils.ts         # 环境判断
    │   ├── urlUtils.ts         # URL 工具
    │   └── ...                 # 其他工具
    └── wxcomponents/           # 微信原生组件（475 文件）
        ├── vant/               # Vant Weapp 组件库
        └── mp-html/            # 富文本组件
```

---

## 4. 核心架构设计

### 4.1 应用入口

**文件**：`src/main.ts`

```typescript
import { createSSRApp } from "vue";
import App from "./App.vue";
import { setupStores } from "./stores";

export function createApp() {
  const app = createSSRApp(App);
  setupStores(app);
  return { app };
}
```

采用 `createSSRApp` 创建应用，支持 SSR 模式。Pinia store 在应用创建时立即挂载。

### 4.2 App.vue 生命周期

`App.vue` 是应用根组件，在 `onLaunch` 和 `onShow` 生命周期中执行核心初始化逻辑：

```
onLaunch / onShow
    │
    ├── bootstrap()                    # 获取全局系统配置
    │   └── getGlobalConfigsFn()       # 设置支付方式/商城类型/分销/IM等
    │
    ├── checkState()                   # 检查进入场景
    │   ├── scene == 1167              # 公众号跳转 → 处理 extraData
    │   ├── scene in [1047,1048,1049]  # 扫码进入 → 处理分销/社群
    │   └── jumpToGoodsDetailByState() # 根据 state 跳转商品详情
    │
    └── useTabbar().loadNavigationConfig()  # 加载底部导航配置
```

**关键初始化项**：
- 微信小程序更新检测（`wx.getUpdateManager`）
- 全局系统配置获取（支付方式、商城类型、分销开关、IM SDK、审核模式等）
- 进入场景识别（扫码、公众号跳转、分销码等）
- 路由初始化（`useRoute().init()`）
- 底部导航配置加载

### 4.3 双体系架构

项目存在两套并行的业务体系：

| 体系 | 命名空间 | Store | API | 缓存 | 说明 |
|------|---------|-------|-----|------|------|
| **商城体系** | 默认 | `stores/modules/` | `services/api/` | `utils/cache/` | 电商核心业务 |
| **社群体系** | `S` | `stores/S/` | `services/api/S/` | `utils/S/cache/` | 社群课程业务 |

两套体系有各自独立的用户状态、Token 管理、缓存系统和加密机制，通过 `requestConfig.isSgToken` 区分请求所使用的 Token。

---

## 5. 状态管理（Pinia Stores）

### 5.1 Store 实例

**文件**：`src/stores/index.ts`

```typescript
import { createPinia } from "pinia";
export const stores = createPinia();
export const setupStores = app => { app.use(stores); };
```

### 5.2 商城 Store

#### 5.2.1 System Store（`stores/modules/system.ts`）

管理全局系统配置状态。

| 状态字段 | 类型 | 说明 |
|---------|------|------|
| `version` | string | 版本号（默认 `1.0.4`） |
| `isLimit` | boolean | 是否限制显示健康板块 |
| `isShowIntegralStore` | boolean | 是否开启积分商城 |
| `payMode` | StorePayMode | 支付方式（微信/富友） |
| `fyPayMode` | StoreFyPayMode | 富友支付子模式 |
| `storeType` | StoreTypeEnum | 商城类型（普通/医药） |
| `isUsingDistribution` | boolean | 是否开启分销 |
| `isAudit` | boolean | 是否审核模式 |
| `isAfterSaleEnabled` | boolean | 是否开启退款/售后 |
| `isMedicalModuleShow` | boolean | 是否显示医疗模块 |
| `imSdkAppId` | number | IM SDK AppID |
| `institutionName` | string | 医疗机构名称 |
| `homepageDisplayContent` | string | 首页展示内容类型 |

**关键 Getter**：
- `getStoreType`：判断是否为医药商城且需要限制显示
- `getIsAudit`：获取审核模式状态

#### 5.2.2 User Info Store（`stores/modules/user.ts`）

管理用户登录状态和个人信息。

| 状态字段 | 类型 | 说明 |
|---------|------|------|
| `userInfo` | UserInfoInterface | 用户信息（昵称/手机/身份证/性别等） |
| `_token` | string \| null | 登录 Token（持久化） |
| `_openId` | string \| null | 微信 OpenId（持久化） |
| `_unionId` | string | 微信 UnionId（持久化） |
| `isBindGroup` | boolean | 是否绑定群 |
| `defaultChannelId` | string | 默认公众号 EntityId |

**持久化机制**：Token、OpenId、UnionId、UserInfo 通过 `createCacheStorage` 自动持久化到 `uni.getStorageSync`，getter 首次访问时从缓存恢复。

**用户类型**（`UserType` 枚举）：
- `Member = 1`：会员
- `GroupMgr = 2`：群管

#### 5.2.3 Distribution Store（`stores/modules/distribution.ts`）

管理分销场景状态。

| 状态字段 | 类型 | 说明 |
|---------|------|------|
| `isDistributionScene` | boolean | 是否分销二维码进入 |
| `distributorId` | string | 分销员 ID |

### 5.3 社群 Store

#### 5.3.1 S User Store（`stores/S/user.ts`）

社群业务独立的用户状态管理，包含：
- `_token`：社群体系 Token
- `_userInfo`：社群用户信息
- `_officialState`：公众号 state（包含 corpId/agentId/qwId 等企微信息）
- `_courseState`：课程 state
- `_miniProgramState`：小程序 state
- `_routeConfig`：路由配置

---

## 6. 网络请求层

### 6.1 请求实例

**文件**：`src/services/index.ts`

```typescript
import { Request } from "@/utils/http/request/index";
import { getURLPrefix } from "@/utils/urlUtils";

export const JRequest = new Request({
  timeout: 60000,
  baseUrl: getURLPrefix(),
});
```

### 6.2 Request 类设计

**文件**：`src/utils/http/request/index.ts`

采用**单例模式**（`Request.instance`）确保全局唯一请求实例。

#### 核心特性：

**1. 请求拦截器**（`loadInterceptors`）

通过 `uni.addInterceptor("request", ...)` 拦截所有请求：
- 自动注入 Token 到请求头（`VITE_TOKEN_NAME`）
- 根据 URL 前缀区分使用商城 Token 还是社群 Token
- 支持 `/FEstoreToken` 标记强制使用商城 Token
- 自动拼接 baseUrl（排除已有完整 URL 的请求）
- 支持扩展请求头（`extendHeaders`）

**2. 响应处理**

```
响应码处理逻辑：
├── code == "200"    → 正常返回 data（或原始响应）
├── code == "1001"   → Token 过期 → 尝试无感刷新
├── code == "2002"   → 令牌过期 → 尝试刷新 / 白名单放行 / 登出
└── default          → reject(message)
```

**3. Token 无感刷新**

当 Token 过期时自动执行：
1. 检查是否正在刷新（`isRefreshing`）
2. 若正在刷新，将请求加入待处理队列（`pendingRequests`）
3. 调用 `refreshToken()`：获取新 `loginCode` → 调用登录接口 → 更新 Token
4. 刷新成功后重试原请求 + 队列中的请求
5. 刷新失败则执行 `logoutHandler()` 登出

**4. 社群加密**

社群 API 的 POST/PUT 请求会自动加密请求体：
- 匹配 `applet/` 路径的请求
- 使用 AES 加密（`crypto-js`）
- 加密后包装为 `{ dataJson: encryptedData }` 格式
- 可通过 `requestConfig.skipCrypto` 跳过

**5. 扩展响应头**

支持从响应头提取额外字段注入到响应体：
- `extendResHeaders: ['request-no']`：提取幂等性 ID
- 自动处理 header key 大小写映射

### 6.3 RequestConfig 配置项

```typescript
interface RequestConfig {
  withToken?: boolean;           // 是否已携带 Token（跳过自动注入）
  extendHeaders?: Record<string, any>;  // 扩展请求头
  extendResHeaders?: string[];   // 扩展响应头提取
  skipCrypto?: boolean;          // 跳过社群加密
  isSgToken?: boolean;           // 强制使用社群 Token
  isReturnRawResponse?: boolean; // 返回原始响应（含 code/message）
  enableTokenRefresh?: boolean;  // 是否启用无感刷新（默认 true）
}
```

### 6.4 API 模块组织

API 按业务域分文件组织，统一从 `services/api/` 导出：

| 文件 | 业务域 | 主要接口 |
|------|--------|---------|
| `account.ts` | 账户 | 登录、获取手机号、state 跳转 |
| `product.ts` | 商品 | 商品详情、分类、列表、购物车、积分商品、分销商品、文章 |
| `Order.ts` | 订单 | 订单 CRUD、确认订单、售后、积分订单、物流 |
| `payment.ts` | 支付 | 支付状态、预支付参数 |
| `placeOrder.ts` | 代下单 | 代下单相关 |
| `distribute.ts` | 分销 | 分销员、客户、订单 |
| `inquiry.ts` | 问诊 | 医生列表、问诊流程 |
| `prescription.ts` | 处方 | 处方管理 |
| `system.ts` | 系统 | 全局配置、显示状态 |
| `home.ts` | 首页 | 首页数据 |
| `user.ts` | 用户 | 地址、用药人、认证 |
| `integralStore.ts` | 积分 | 积分商城 |
| `S/*.ts` | 社群 | 社群独立 API 体系 |

---

## 7. 路由系统

### 7.1 路由枚举

**文件**：`src/routes/enums/routeNameEnum.ts`

使用 TypeScript `const enum` 定义所有路由名称，按业务域分组声明（多个同名的 `RouteName` enum 声明会自动合并）：

```typescript
export const enum RouteName {
    Home = 'jw-store-mp-home',
    Login = 'jw-store-mp-login',
    Cart = 'jw-store-mp-cart',
    GoodsDetail = 'jw-store-mp-goods-detail',
    OrderDetail = 'jw-store-mp-order-detail',
    // ... 共 50+ 路由
}
```

### 7.2 路由映射

**文件**：`src/routes/maps/index.ts`

每个业务模块有独立的 `.map.ts` 文件定义路由路径和样式：

```typescript
// account.map.ts 示例
export const User: RoutesMap = {
  [RouteName.User]: {
    path: "pages/User/index",
    style: { navigationBarTitleText: "", navigationStyle: "custom" }
  },
  [RouteName.UserSettings]: {
    path: "subPackages/User/setting/index",
    style: { navigationBarTitleText: "设置" }
  },
  // ...
}
```

所有映射在 `index.ts` 中合并为 `routesMap`：

```typescript
const MapsObject = {
  ...User, ...Cart, ...Cate, ...Independent, ...Order,
  ...Prescription, ...IntegralHome, ...Video, ...Distribute,
  ...S, ...Message, ...Inquiry, ...ContentArticle, ...Stream,
}
export const routesMap = MapsObject
```

### 7.3 路由跳转工具

**文件**：`src/routes/utils/navigateUtils.ts`

封装了 uni-app 原生跳转 API，支持通过 `RouteName` 和 `props` 参数跳转：

```typescript
// 使用示例
navigateTo({ url: RouteName.GoodsDetail, props: { id: productId } })
redirectTo({ url: RouteName.OrderDetail, props: { orderCode } })
reLaunch({ url: RouteName.Home })
switchTab({ url: RouteName.Cart })
navigateBack({ delta: 1 })
```

**内部实现**：`urlChangedByProps()` 将 `props` 对象序列化为 URL 查询参数。

### 7.4 路由监听

**文件**：`src/hooks/useRoute.ts`

通过 `wx.onAppRouteDone` 监听页面路由变化，维护当前路由信息的响应式引用（`routeRef`）。

---

## 8. 缓存系统

### 8.1 WebStorage 类

**文件**：`src/utils/cache/storage.ts`

封装了 `uni.getStorageSync` / `uni.setStorageSync`，提供以下能力：

| 特性 | 说明 |
|------|------|
| **加密存储** | 生产环境自动加密（AES），开发环境不加密 |
| **过期时间** | 支持 expire 配置（秒），过期自动清除 |
| **对象子键** | 支持按 objectKey 存取对象内的子属性 |
| **单例缓存** | `ssMap` 缓存 WebStorage 实例，避免重复创建 |

### 8.2 缓存配置

**文件**：`src/utils/cache/config.ts`

```typescript
export const CacheConfig: Record<string, CacheParams> = {
  Token:         { key: CacheKeysEnum.token },           // 无过期
  OpenId:        { key: CacheKeysEnum.openId },          // 无过期
  UserInfo:      { key: CacheKeysEnum.userInfo, expire: 604800 }, // 7天过期
  Video:         { key: CacheKeysEnum.video },           // 无过期
  sharingInfoKey:{ key: CacheKeysEnum.sharingInfoKey },  // 无过期
  UnionId:       { key: CacheKeysEnum.unionId },         // 无过期
};
```

### 8.3 缓存键枚举

**文件**：`src/enum/cacheKeysEnum.ts`

```typescript
export const enum CacheKeysEnum {
    userInfo = "jw-store-applet-userInfo",
    token = "jw-store-applet-token",
    openId = "jw-store-applet-openId",
    video = "jw-store-applet-video",
    sharingInfoKey = "jw-store-applet-sharingInfoKey",
    unionId = "jw-store-applet-unionId"
}
```

### 8.4 社群缓存

社群体系有独立的缓存系统（`utils/S/cache/`），包含独立的 `CacheConfig` 和 `storage` 实现。

### 8.5 清除策略

```typescript
// 清除所有缓存（可排除指定键）
clearAllStorage(exceptList: CacheKeysEnum[] = [])

// 登出时调用
logoutHandler() → clearAllStorage() → userStore.$reset()
```

---

## 9. Hooks 组合式函数

### 9.1 核心 Hooks

| Hook | 文件 | 功能 |
|------|------|------|
| `UserPayment` | `payment.ts` | 支付流程（微信支付/富友支付/支付状态轮询/跳转） |
| `UseLogin` | `useLogin.ts` | 登录流程（获取 code → 登录 → 存储 Token） |
| `useRoute` | `useRoute.ts` | 路由监听（`wx.onAppRouteDone`） |
| `useTabbar` | `useTabbar.ts` | 底部导航配置加载与状态管理 |
| `useShare` | `useShare.ts` | 代下单订单分享 |
| `useChat` | `useChat.ts` | IM 聊天 |
| `useHomeData` | `useHomeData.ts` | 首页数据获取 |
| `useContentData` | `useContentData.ts` | 内容数据 |
| `useCommon` | `useCommon.ts` | 通用工具 |
| `useRectInfo` | `useRectInfo.ts` | 元素尺寸信息 |
| `useSubscribeMessage` | `useSubscribeMessage.ts` | 订阅消息 |
| `useDistributeShare` | `useDistributeShare.ts` | 分销分享 |

### 9.2 支付流程（UserPayment）

```
paymentFn / fuiouPayFn
    │
    ├── 微信支付：uni.requestPayment()
    │   └── 成功/失败 → getPayStatusFn(orderCode)
    │
    └── 富友支付：uni.openEmbeddedMiniProgram()
        └── App.onShow 监听支付结果 → getPayStatusFn(orderCode)

getPayStatusFn(orderCode)
    │
    ├── 轮询 GetPayStatus（最多 5 次，每次间隔 1s）
    │   └── 成功 → jumpToOrder()
    │
    └── 轮询失败 → getQueryOrderPayment()
        └── 查询订单支付状态 → jumpToOrder()

jumpToOrder(orderCode, origin, state)
    ├── 直播间订单 → 显示返回弹窗
    ├── 问诊单 → 跳转问诊页面
    └── 普通订单 → redirectTo 订单详情
```

### 9.3 底部导航（useTabbar）

支持动态配置底部导航栏，通过后端接口 `listNavigationConfig()` 获取配置：

- **默认导航**：首页、积分商城、购物车、我的
- **分销场景导航**：商品、购物车、我的
- **后端配置导航**：根据 `pointPage` 映射到对应页面

导航页面枚举支持 12 种页面类型（首页、积分、购物车、个人中心、药品分类、疗法分类、视频、分销商品、问诊、消息、直播等）。

---

## 10. 业务模块详解

### 10.1 登录认证

**流程**：
1. `getLoginCode()`：调用 `wx.login()` 获取临时登录凭证
2. `accountLogin({ code })`：将 code 发送到后端 `/applet/login`
3. 后端返回 `{ token, nickname, mobile, name, idNo, gender, type }`
4. 存储 Token 和 UserInfo 到 Pinia + 本地缓存

**Token 刷新**：过期时自动重新执行上述流程（无感刷新）。

**登出**：`logoutHandler()` 清除所有缓存并重置 Store，跳转登录页。

### 10.2 商品与购物车

**商品 API**（`services/api/product.ts`）：
- 商品详情：`/applet/product/manage/detail`
- 分类列表：`/applet/product/cate/list`
- 商品分页：`/applet/product/manage/page`
- 搜索：`/applet/product/entity/pageSearchProduct`

**购物车 API**：
- 添加：`/applet/cartItem/add`
- 修改数量：`/applet/cartItem/updateNumber`
- 删除：`/applet/cartItem/delete`
- 分页：`/applet/cartItem/page`
- 计价：`/applet/cartItem/countPrice`

### 10.3 订单系统

**订单类型**：
- 普通商品订单（非处方）
- 处方药订单
- 疗法订单
- 问诊处方单（`formulary`）
- 积分订单
- 代下单

**关键流程**：
1. **确认订单**：`NonPres` / `Pres` / `TherapyPres` / `PresConfirmOrder`
2. **创建订单**：`CreateOrder`（需 `request-no` 幂等性 ID）
3. **支付**：`PayOrder` → 微信支付/富友支付
4. **支付状态查询**：`GetPayStatus`（轮询）
5. **确认收货**：`ConfirmSign`

**幂等性**：创建/取消/支付/删除订单需携带 `request-no` 请求头（通过 `GetRequestNo` 接口获取）。

### 10.4 售后系统

| 接口 | 路径 | 说明 |
|------|------|------|
| 申请退款 | `/applet/afterSaleRecord/refund` | PUT |
| 申请取消 | `/applet/afterSaleRecord/cancel` | PUT |
| 售后列表 | `/applet/afterSaleRecord/getMyList` | POST |
| 售后记录 | `/applet/afterSaleRecord/getMyRecord` | GET |
| 执行动作 | `/applet/afterSaleRecord/doAction` | POST |
| 删除记录 | `/applet/afterSaleRecord/delete` | DELETE |

### 10.5 支付系统

**支付方式**（`StorePayMode` 枚举）：
- `weChatPay`：微信支付
- `fuiouPay`：富友支付（通过 `openEmbeddedMiniProgram` 打开富友小程序）

**富友支付子模式**（`StoreFyPayMode`）：
- `currentApp = 1`：当前应用
- `fyApp = 2`：富友应用

### 10.6 分销系统

**进入场景**：扫描分销二维码（scene 参数 `a=1`）时，设置 `isDistributionScene=true` 和 `distributorId`。

**分销功能**：
- 分销中心
- 客户管理
- 分销订单
- 邀请客户

**分销商品 API**：
- 分类：`/applet/distributor/get/cateList`
- 搜索：`/applet/distributor/pageSearch`
- 登录后列表：`/applet/distributor/pageLogin`

### 10.7 社群业务（S 体系）

社群是独立的业务体系，包含：

**核心概念**：
- `miniProgramState`：小程序 state（扫码进入的标识）
- `officialState`：公众号 state（企微信息）
- `courseState`：课程 state

**登录流程**：
1. 扫码获取 `miniProgramState`
2. `getActualState()`：转换为实际 state
3. `getOfficialState()`：获取公众号信息
4. `miniAppLogin()`：社群登录

**DP 模式**：`QrLink_` 前缀的 state 走独立的 DP（Dealer Portal）流程。

**社群 API 模块**（`services/api/S/`）：
- `account.ts`：社群登录
- `product.ts`：社群商品
- `confirmOrder.ts`：确认订单
- `points.ts`：积分
- `stream.ts`：直播流
- `share.ts`：分享
- `comments.ts`：评论
- `dp.ts`：DP 模式
- `memberHB.ts`：会员
- `pool.ts`：资源池
- `wxapp.ts`：微信应用
- `system.ts`：系统配置

### 10.8 审核模式

系统支持审核模式（`isAudit`），审核模式下：
- 积分商品走独立接口（`auditGet` / `auditPage` / `auditSearch`）
- 社群功能受 `getAuditMode()` 控制
- 部分功能隐藏

### 10.9 内容文章

| 接口 | 路径 | 说明 |
|------|------|------|
| 文章分页 | `/article/applet/pageArticle` | POST |
| 分类列表 | `/articleCategory/applet/listArticleCategory` | POST |
| 增加浏览 | `/article/applet/addView` | POST |
| 文章详情 | `/article/applet/getArticleById` | GET |

---

## 11. 构建与部署

### 11.1 构建脚本

项目使用自定义构建脚本（`scripts/`）：

**开发**：`pnpm dev:mp-weixin` → `scripts/dev.wx.js` → `build(true)`

**生产**：`pnpm build:mp-weixin` → `scripts/build.wx.js` → `build(false)`

### 11.2 构建流程

```
build(isDev)
    │
    ├── 1. cleanupByDirectory('./scripts/preBuild')
    │      清理预构建输出目录
    │
    ├── 2. npx tsc --project pre_build_tsconfig.json
    │      编译 TypeScript 配置文件（src/config/ → scripts/preBuild/）
    │
    ├── 3. 覆盖 pages.json
    │      读取编译后的 prodConfig，写入 src/pages.json
    │      （动态控制页面注册，支持功能开关）
    │
    ├── 4. filterLargeImages()
    │      过滤大于 2KB 的图片，压缩大于 10KB 的图片
    │      输出到 ./large_images/images
    │
    └── 5. npx uni -p mp-weixin  (dev)
           npx uni build -p mp-weixin  (prod)
           执行 uni-app 编译
```

### 11.3 预构建配置

**文件**：`pre_build_tsconfig.json`

```json
{
  "compilerOptions": {
    "module": "CommonJS",
    "outDir": "./scripts/preBuild",
    "paths": {
      "@/*": ["./src/*"],
      "@vant/weapp/*": ["/wxcomponents/vant/*"]
    }
  },
  "include": ["src/config/**/*.ts", "vite-env.d.ts"]
}
```

预构建将 `src/config/pagesConfig.ts` 编译为 JS，用于动态生成 `pages.json`。这使得页面注册可以在代码中管理，支持按需注释启用/禁用功能模块。

### 11.4 pagesConfig.ts 动态页面配置

**文件**：`src/config/pagesConfig.ts`

通过 `routesMap` 引用构建页面配置，支持：
- 按需启用/禁用页面（注释/取消注释）
- 分包配置
- 全局样式
- TabBar 配置

### 11.5 小程序优化配置

```json
{
  "optimization": { "subPackages": true },
  "componentPlaceholder": {
    "goods-sku-modal": "view",
    "integral-modal": "view",
    "doctor-card": "view",
    "drug-abnormal": "view",
    "content-article-list": "view"
  }
}
```

- **分包优化**：`subPackages: true` 启用分包懒加载
- **组件占位**：异步组件加载时显示占位视图

### 11.6 可用脚本

| 命令 | 说明 |
|------|------|
| `pnpm dev:mp-weixin` | 开发模式（微信小程序） |
| `pnpm build:mp-weixin` | 生产构建（微信小程序） |
| `pnpm dev:h5` | 开发模式（H5） |
| `pnpm build:h5` | 生产构建（H5） |
| `pnpm dev:app` | 开发模式（App） |
| `pnpm build:app` | 生产构建（App） |
| `pnpm type-check` | TypeScript 类型检查 |

---

## 12. 环境配置

### 12.1 环境判断

**文件**：`src/utils/envUtils.ts`

```typescript
isProdEnv()  // import.meta.env.PROD
isTestEnv()  // PROD && VITE_SYS_ENV == 'TEST'
isDevEnv()   // import.meta.env.DEV
```

### 12.2 URL 前缀管理

**文件**：`src/utils/urlUtils.ts`

项目使用多域名前缀，根据环境动态切换：

| 函数 | 用途 | 说明 |
|------|------|------|
| `getURLPrefix()` | 商城 API 基础 URL | dev/prod 环境变量切换 |
| `getOssUrlPrefix()` | OSS 资源前缀 | 生产环境从 hostname 推导 |
| `getApiUrlPrefix()` | Store-API 前缀 | 生产环境从 hostname 推导 |
| `getImgUrlPrefix()` | 图片前缀 | 生产环境从 hostname 推导 |
| `getBasicPlatformPrefix()` | Basic-API 前缀 | dev/prod 环境变量切换 |
| `getStorePCPrefix()` | PC 商城前缀 | 从生产 URL 推导 |

**生产环境域名推导逻辑**：
```
hostname: xxx-m.example.com
→ OSS:  xxx-oss.example.com
→ API:  xxx-api.example.com
（去掉 -m 后缀，添加 -oss/-api 前缀）
```

### 12.3 环境变量

项目使用 Vite 环境变量（需在 `.env` 文件中配置）：

| 变量名 | 用途 |
|--------|------|
| `VITE_DEV_STORE_BASE_URL` | 开发环境商城 API |
| `VITE_PROD_STORE_BASE_URL` | 生产环境商城 API |
| `VITE_DEV_BASIC_BASE_URL` | 开发环境 Basic API |
| `VITE_PROD_BASIC_BASE_URL` | 生产环境 Basic API |
| `VITE_DEV_PREFIX` | 开发环境通用前缀 |
| `VITE_API_URL` | 测试环境 API URL |
| `VITE_DEV_BASE_URL` | 开发环境基础 URL |
| `VITE_TOKEN_NAME` | Token 请求头名称 |
| `VITE_SYS_ENV` | 系统环境标记（TEST） |

---

## 13. 关键枚举定义

### 13.1 商城名称与支付（`storeNamesEnum.ts`）

```typescript
StoreNamesEnum    // Store 标识：USER_INFO / SYSTEM / DISTRIBUTION
StoreQualityEnum  // 商城性质：public / private
StorePayMode      // 支付方式：notPay / weChatPay / fuiouPay
StoreFyPayMode    // 富友模式：currentApp(1) / fyApp(2)
StoreTypeEnum     // 商城类型：common(1) / medicine(2)
NowOrderType      // 订单来源：StoreOrder('store') / LiveStreamOrder('sg')
DistributionScene // 分销场景：unDistribution('0') / isDistribution('1')
PointChannel      // 积分渠道：mall(0) / group(1) / store(2)
```

### 13.2 用户类型（`userTypeEnum.ts`）

```typescript
UserType           // 会员(1) / 群管(2)
IsDistributor      // 非分销员(0) / 分销员(1)
isBindPhysType     // 未绑定(0) / 已绑定(1)
UserTypeEnum       // 小程序用户(0) / 医生(1)
titleTypeEnum      // 主任医师(1) ~ 医士(5)
OnlineStatusEnum   // Online / PushOnline / Offline
LastContentTypeEnum // TEXT / IMG / PRES_CARD / FORMULARY_CARD / SYS
```

---

## 14. 开发指南

### 14.1 新增页面

1. **创建页面文件**：在 `src/pages/` 或 `src/subPackages/<模块>/` 下创建 `.vue` 文件

2. **注册路由名称**：在 `src/routes/enums/routeNameEnum.ts` 添加枚举值

3. **注册路由映射**：在对应的 `src/routes/maps/*.map.ts` 中添加路径配置

4. **启用页面**：在 `src/config/pagesConfig.ts` 中将路由添加到 `pages` 或 `subPackages` 数组

5. **跳转使用**：
   ```typescript
   import { navigateTo } from '@/routes/utils/navigateUtils';
   import { RouteName } from '@/routes/enums/routeNameEnum';
   
   navigateTo({ url: RouteName.YourPage, props: { id: '123' } });
   ```

### 14.2 新增 API 接口

1. 在 `src/services/api/` 对应业务文件中添加接口枚举和函数：

```typescript
const enum YourApiEnum {
    yourApi = "/applet/your-api/path",
}

export async function yourApiFunction(params: YourParams) {
    return JRequest.post({
        url: YourApiEnum.yourApi,
        params,
        requestConfig: {
            withToken: false,        // 自动注入 Token
            extendResHeaders: ['request-no'],  // 提取响应头
        }
    });
}
```

### 14.3 新增 Store

1. 在 `src/stores/modules/` 下创建 `.ts` 文件
2. 使用 `defineStore` + `WithoutSetup` 模式
3. 在 `src/stores/index.ts` 中无需额外注册

### 14.4 新增组件

- **公共组件**：放置在 `src/components/` 下
- **页面私有组件**：放置在页面的 `components/` 子目录下
- **Vant 组件**：已在 `pages.json` 全局注册，直接使用 `<van-xxx>` 标签

### 14.5 编码规范

- 使用 TypeScript 强类型
- 枚举使用 `const enum`（编译时内联，减少包体积）
- API 路径使用 `const enum` 集中管理
- Store 持久化通过 `createCacheStorage` 统一处理
- 注释和日志输出使用中文
- 条件编译使用 `// #ifdef MP-WEIXIN` 语法

### 14.6 注意事项

1. **双 Token 体系**：商城和社群有独立的 Token，请求时通过 URL 前缀或 `isSgToken` 区分
2. **幂等性**：订单操作需携带 `request-no` 请求头
3. **缓存加密**：生产环境缓存自动加密，开发环境不加密
4. **预构建**：修改 `src/config/pagesConfig.ts` 后会自动重新生成 `pages.json`
5. **分包体积**：注意控制分包大小，大图片会被构建脚本自动压缩
6. **审核模式**：部分功能需同时实现正常版本和审核版本

---

## 附录

### A. 关键文件索引

| 文件 | 说明 |
|------|------|
| `src/main.ts` | 应用入口 |
| `src/App.vue` | 根组件（生命周期初始化） |
| `src/manifest.json` | uni-app 应用配置 |
| `src/pages.json` | 页面路由配置（自动生成） |
| `src/config/pagesConfig.ts` | 页面配置源文件 |
| `src/stores/index.ts` | Pinia 实例 |
| `src/services/index.ts` | HTTP 请求实例 |
| `src/utils/http/request/index.ts` | Request 类实现 |
| `src/routes/maps/index.ts` | 路由映射汇总 |
| `src/routes/enums/routeNameEnum.ts` | 路由名称枚举 |
| `src/utils/cache/storage.ts` | 缓存存储实现 |
| `src/utils/cache/config.ts` | 缓存配置 |
| `src/utils/envUtils.ts` | 环境判断 |
| `src/utils/urlUtils.ts` | URL 前缀管理 |
| `scripts/build.js` | 构建脚本 |
| `pre_build_tsconfig.json` | 预构建 TS 配置 |

### B. 微信小程序场景值

项目中处理的关键场景值：

| 场景值 | 说明 |
|--------|------|
| 1047 | 扫描小程序码 |
| 1048 | 长按图片识别小程序码 |
| 1049 | 手机相册选取小程序码 |
| 1167 | 公众号自定义菜单跳转 |
| 1194 | 朋友圈广告 |

### C. 分包概览

| 分包 | 根路径 | 主要页面 |
|------|--------|---------|
| User | `subPackages/User` | 地址、设置、认证、用药人、余额、资质 |
| Order | `subPackages/Order` | 订单列表、详情、退款、物流、售后 |
| PlaceOrder | `subPackages/PlaceOrder` | 代下单、补充信息、结果 |
| Distribute | `subPackages/Distribute` | 分销中心、客户、订单、邀请 |
| GoodsDetail | `subPackages/GoodsDetail` | 商品详情 |
| ContentArticle | `subPackages/ContentArticle` | 文章列表、详情 |
| S | `subPackages/S` | 社群（Demo、WebView、注册、奖励中心） |
