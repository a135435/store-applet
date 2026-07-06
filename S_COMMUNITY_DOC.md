# S 社群业务模块详细文档

> **文档版本**：1.0.0  
> **最后更新**：2026-07-03  
> **模块路径**：`src/subPackages/S/` + `src/services/api/S/` + `src/stores/S/` + `src/utils/S/` + `src/hooks/S/` + `src/enum/S/`  
> **文件统计**：434+ 文件（最大业务模块）

---

## 目录

- [1. 模块概述](#1-模块概述)
- [2. 双体系架构设计](#2-双体系架构设计)
- [3. 目录结构](#3-目录结构)
- [4. 角色体系](#4-角色体系)
- [5. 核心概念：三种 State](#5-核心概念三种-state)
- [6. 登录认证体系](#6-登录认证体系)
- [7. DP 经销商门户模式](#7-dp-经销商门户模式)
- [8. API 服务层](#8-api-服务层)
- [9. 状态管理（Store）](#9-状态管理store)
- [10. 缓存系统](#10-缓存系统)
- [11. 加密与安全](#11-加密与安全)
- [12. 课程详情系统](#12-课程详情系统)
- [13. 视频播放与进度上报](#13-视频播放与进度上报)
- [14. 答题考核系统](#14-答题考核系统)
- [15. 直播互动功能](#15-直播互动功能)
- [16. 积分系统](#16-积分系统)
- [17. 红包与奖励系统](#17-红包与奖励系统)
- [18. 社群电商联动](#18-社群电商联动)
- [19. 系统配置变量](#19-系统配置变量)
- [20. 页面与组件](#20-页面与组件)
- [21. Hooks 组合式函数](#21-hooks-组合式函数)
- [22. 工具函数](#22-工具函数)
- [23. 区域登录限制](#23-区域登录限制)
- [24. 环境检测](#24-环境检测)
- [25. 关键枚举索引](#25-关键枚举索引)

---

## 1. 模块概述

### 1.1 业务定位

S 社群是九维商城小程序中一个**完全独立的知识付费+私域运营子系统**，与商城电商体系并行运行。其核心业务闭环为：

```
用户扫码进入 → 登录认证 → 观看课程视频/直播 → 完成答题考核 → 获得红包/积分奖励 → 跳转商城消费
```

### 1.2 核心能力

| 能力域 | 说明 |
|--------|------|
| 课程直播 | 录播课程 + 直播课程，支持轮播、片头视频、暖场视频 |
| 答题考核 | 课程配套答题，支持单选/多选，答对发红包/积分 |
| 直播互动 | 评论、福袋抽奖、连麦 RTC、签到、促转 |
| 积分体系 | 独立积分获取/消费，6 种规则、12 种来源 |
| 红包奖励 | 答题红包、新会员红包、微信商户转账领取 |
| 多租户 | DP 经销商门户模式，每个经销商可独立 API 域名 |
| 商城联动 | 课程关联商品，社群 Token 下单，跨体系 Token 调用 |

### 1.3 设计特点

- **完全独立**：自有 Token、缓存、API、Store、加密体系
- **双登录模式**：小程序直接登录 + WebView 混合登录
- **多租户支持**：DP 模式 + 动态 API 前缀路由
- **精细权限控制**：区域限制、审核模式、链接过期、角色区分
- **时间校准**：基于服务器时间戳的本地时间校准机制

---

## 2. 双体系架构设计

### 2.1 架构对比

项目存在两套并行的业务体系，S 社群与商城完全隔离：

| 维度 | 商城体系（默认） | 社群体系（S） |
|------|-----------------|--------------|
| Store 模块 | `stores/modules/user.ts` | `stores/S/user.ts` |
| 缓存配置 | `utils/cache/config.ts` | `utils/S/cache/config.ts` |
| 缓存键前缀 | `jw-store-applet-*` | `jw-root-*` |
| API 前缀函数 | `getURLPrefix()` | `getSPlatformPrefix()` |
| 环境变量 | `VITE_PROD_STORE_BASE_URL` | `VITE_PROD_S_BASE_URL` |
| 请求加密密钥 | `39fac687b17446f88de6f7cd395f47ca` | `39fac687b17446f88de6f7cd395f47ca`（请求体） |
| 缓存加密密钥 | `39fac687b17446f88de6f7cd395f47ca` | `jtsoft0123456789`（默认） |
| URL 包装函数 | 无（直接使用 baseUrl） | `sPlatformUrl(url)` / `sPlatformUrlWithStoreToken(url)` |

### 2.2 Token 路由逻辑

在 `Request` 类的拦截器中（`utils/http/request/index.ts`），根据 URL 和配置决定使用哪个 Token：

```
请求拦截逻辑：
├── URL 包含 sPrefix（社群API前缀）或 requestConfig.isSgToken == true
│   └── 使用社群 Token（sUserStore.token）
├── URL 包含 /FEstoreToken
│   └── 使用商城 Token（userStore.token）→ 移除 /FEstoreToken 标记
└── 其他默认
    └── 使用商城 Token（userStore.token）
```

**跨体系调用**：社群 API 需要使用商城 Token 时，通过 `sPlatformUrlWithStoreToken()` 在 URL 中添加 `/FEstoreToken` 标记。

### 2.3 API 前缀动态路由

社群 API 前缀不是固定的，通过 `getSPlatformPrefix()` 动态确定：

```
getSPlatformPrefix()
├── SApi 缓存 == 'dp'              → 从 DPConfig 缓存读取 api 字段（DP 经销商模式）
├── SApi 缓存 == 'dpComsDimain'    → 从 DpCosDomainApi 缓存读取（DP 域名模式）
├── 生产环境 + SApiMap[key] 有匹配 → SApiMap[key]（如 UAT1: sg-uat1-api.jiuwei.cloud）
├── 生产环境无匹配                  → VITE_PROD_S_BASE_URL
└── 开发环境                        → VITE_DEV_S_BASE_URL
```

**SApiMap 映射表**（`utils/S/SApiMap.ts`）：

```typescript
export const SApiMap = {
    UAT1: 'https://sg-uat1-api.jiuwei.cloud'
}
```

---

## 3. 目录结构

```
src/
├── subPackages/S/                    # 社群分包页面
│   ├── assets/                       # 社群静态资源（325 文件）
│   ├── components/                   # 社群公共组件（30 文件）
│   │   ├── CourseTitleWrapper/
│   │   ├── DemoShareBtn/
│   │   ├── examComponents/           # 答题相关组件
│   │   ├── JAnswerNoticePopup/       # 答题通知弹窗
│   │   ├── JAnswerPointAndHbPopup/   # 答题积分红包弹窗
│   │   ├── JCoursePanel/             # 课程面板
│   │   ├── JLoadingWrapper/
│   │   ├── JMedia/                   # 媒体播放
│   │   ├── JPointNoticeV2/           # 积分通知
│   │   ├── JPopupMobile/             # 手机号弹窗
│   │   ├── JPopupMore/               # 更多弹窗
│   │   ├── JPopupNotice/             # 通知弹窗
│   │   ├── JPopupNoticeNew/          # 新版通知弹窗
│   │   └── VirtualNumber/            # 虚拟人数
│   ├── Demo/                         # 课程详情主页（核心，70 文件）
│   │   ├── components/               # 页面级组件
│   │   │   ├── CartBtn/              # 购物车按钮
│   │   │   ├── ComplainBtn/          # 投诉按钮
│   │   │   ├── CourseCommentWrapper/ # 评论组件
│   │   │   ├── CourseDescWrapper/    # 课程描述
│   │   │   ├── CourseQuestionsWrapper/ # 答题组件
│   │   │   ├── VirtualNumber/        # 虚拟人数
│   │   │   └── Watermark/            # 水印
│   │   ├── hooks/                    # 页面级 hooks（10 个）
│   │   ├── views/                    # 视图
│   │   │   ├── CourseExamStyleView/  # 课程风格视图（录播）
│   │   │   └── StreamRoomStyleView/  # 直播间风格视图（41 文件）
│   │   │       └── components/
│   │   │           ├── DescPopup/    # 描述弹窗
│   │   │           ├── MoreBtnPopup/ # 更多按钮弹窗
│   │   │           ├── QuestionsPopup/ # 答题弹窗
│   │   │           ├── StorePopup/   # 商城弹窗（35 文件）
│   │   │           └── WXOfficalStatus/ # 公众号关注状态
│   │   ├── index.vue                 # 页面入口
│   │   └── type.ts                   # 类型定义
│   ├── SignUp/                       # 用户注册页
│   ├── WebView/                      # WebView 登录页
│   │   ├── index.vue                 # WebView 主页
│   │   └── Check.vue                 # Token 验证加载页
│   ├── RewardCenter/                 # 奖励中心
│   └── WXPayMCHConfirm/              # 微信支付商户确认
│
├── services/api/S/                   # 社群 API 接口层（14 文件）
│   ├── account.ts                    # 账户/登录
│   ├── system.ts                     # 系统配置
│   ├── wxapp.ts                      # 微信应用（商城联动）
│   ├── memberHB.ts                   # 会员红包
│   ├── dp.ts                         # DP 经销商门户
│   ├── product.ts                    # 商品/订单
│   ├── confirmOrder.ts               # 确认订单/支付
│   ├── points.ts                     # 积分系统
│   ├── stream.ts                     # 直播/课程/答题/评论/福袋/连麦
│   ├── share.ts                      # 分享
│   ├── comments.ts                   # 评论
│   ├── address.ts                    # 地址
│   ├── pool.ts                       # 投诉
│   └── index.ts                      # 导出汇总
│
├── stores/S/                         # 社群状态管理
│   └── user.ts                       # 社群用户 Store
│
├── utils/S/                          # 社群工具库（26 文件）
│   ├── cache/                        # 缓存系统
│   │   ├── config.ts                 # 缓存配置（30+ 项）
│   │   ├── storage.ts                # WebStorage 类
│   │   └── type.ts
│   ├── http/                         # HTTP 工具
│   ├── notify/                       # 通知
│   ├── wxSdkUtils/                   # 微信 SDK
│   ├── accountUtils.ts               # 账户工具（afterLogin/miniAppLoginFn）
│   ├── crypto.ts                     # 加密/解密
│   ├── envUtils.ts                   # 环境检测
│   ├── urlUtils.ts                   # URL 前缀管理
│   ├── SApiMap.ts                    # API 映射表
│   ├── memberLoginBanUtils.ts        # 区域登录限制
│   ├── eventsbusUtils.ts             # 事件总线
│   ├── dateUtils.ts                  # 日期工具
│   ├── domUtils.ts                   # DOM 工具
│   ├── commonUtils.ts                # 通用工具
│   ├── storeUtils.ts                 # 商城工具（防抖/价格/SKU）
│   ├── phoneUtils.ts                 # 手机号工具
│   ├── clipboardUtils.ts             # 剪贴板
│   ├── fileUtils.ts                  # 文件工具
│   ├── isUtils.ts                    # 类型判断
│   └── wxSDKUtils.ts / wxUtils.ts    # 微信 SDK 工具
│
├── hooks/S/                          # 社群 Hooks（5 文件）
│   ├── useSgLogin.ts                 # 社群登录
│   ├── useExamDeatil.ts              # 课程详情（核心）
│   ├── useExamSystemVar.ts           # 考试系统变量
│   ├── useMessage.ts                 # 消息提示
│   └── useTrace.ts                   # 前端监控（Aegis）
│
├── enum/S/                           # 社群枚举（5 文件）
│   ├── stores.ts                     # Store 名称
│   ├── cache.ts                      # 缓存键（30+ 项）
│   ├── cacheKeysEnum.ts              # 旧缓存键（兼容）
│   ├── systemVar.ts                  # 系统变量（100+ 项）
│   └── role.ts                       # 角色类型
│
└── components/S/                     # 社群全局组件
    └── OpenLoginDialog/              # 登录弹窗
```

---

## 4. 角色体系

**文件**：`enum/S/role.ts`

```typescript
export const enum RoleTypeEnum {
  Member = 1,    // 会员（普通用户）
  Admin = 2,     // 客服（群管）
  Dealer = 3,    // 经销商
}
```

### 角色权限差异

| 功能 | 会员(1) | 客服(2) | 经销商(3) |
|------|---------|---------|-----------|
| 观看课程 | 需在有效期内 | 可查看 | 可查看 |
| 答题考核 | 需完播后解锁 | 可直接答题 | 可直接答题 |
| 查看正确答案 | 不可见 | 可见 | 可见 |
| 视频地址 | 仅 success 状态可见 | 所有状态可见 | 所有状态可见 |
| 课程时间限制 | 受 playStartTime/playEndTime 限制 | 不受限制 | 不受限制 |

**经销商状态**（`DealerAndGroupMgrStatusEnum`）：
- `confirming(0)`：待确认
- `confirmed(1)`：已确认
- `rejected(2)`：已拒绝

---

## 5. 核心概念：三种 State

社群业务围绕 "state" 展开，存在三种层级的 state：

### 5.1 miniProgramState（小程序 State）

用户扫码进入的入口标识，存储在 `CacheConfig.MiniProgramState`（SESSION 级）。

**格式**：
- 普通模式：`xxx_key`（下划线分隔，第二段是 SApiMap 的 key）
- DP 模式：`QrLink_xxx`（经销商门户模式）

### 5.2 actualState（实际 State）

通过 `getActualState(miniProgramState)` 转换得到，包含课程实际 state 和登录方式。

| 字段 | 说明 |
|------|------|
| `state` | 课程实际 state（用于获取公众号信息） |
| `mixLogin` | 是否混合登录模式 |
| `domain` | 域名（DP 模式） |
| `isDPMode` | 是否 DP 模式 |
| `scene` | DP 场景类型 |
| `qwCode` | 企微二维码 |
| `createType` | 创建类型（'qw' 企微 / 'wx' 微信） |
| `officalAuthMap` | 公众号授权域名映射 |

### 5.3 officialState（公众号 State）

通过 `getOfficialState(state)` 获取，包含公众号和企微配置信息，存储在 `CacheConfig.State`（SESSION 级）和 `CacheConfig.OfficialState`。

| 字段 | 说明 |
|------|------|
| `id` | 公众号 ID |
| `appId` / `wxappid` | 微信 AppID |
| `wxappImg` | 公众号头像 |
| `name` | 公众号名称 |
| `corpId` | 企微企业 ID |
| `agentId` | 企微应用 ID |
| `qwId` | 企微用户 ID |
| `gmName` / `gmId` / `gmImg` | 客服信息 |
| `courseDto` | 课程 DTO |
| `dealerId` | 经销商 ID |
| `isShowMgrInfo` | 是否显示客服信息 |
| `officalAuthMap` | 授权域名映射（DP 模式） |
| `domain` | 域名 |
| `state` | 课程 state |

**企微环境判断**：`isLoginQWEnv()` 通过 `officialState.corpId && officialState.agentId` 判断。

---

## 6. 登录认证体系

### 6.1 登录入口

登录流程从 `App.vue` 的 `onShow` 生命周期触发：

```typescript
// App.vue
const codeScenes = [1047, 1048, 1049]  // 扫码场景
if (codeScenes.includes(options.scene) && isString(options.query.scene)) {
    if (options.query.scene.substring(0, 3) == "sg_" || 
        options.query.scene.startsWith('QrLink_')) {
        // 触发社群登录
    }
}
```

### 6.2 登录流程（useSgLogin Hook）

**文件**：`hooks/S/useSgLogin.ts`

核心函数 `sgLogin(miniProgramState)` 的完整流程：

```
sgLogin(miniProgramState)
│
├── 1. 参数校验
│   └── miniProgramState 为空 → throw 'state参数为空'
│
├── 2. 存储 miniProgramState
│   └── userStore.setMiniProgramState(miniProgramState)
│
├── 3. 解析并缓存 API 前缀
│   ├── QrLink_ 前缀 → DP 模式
│   │   ├── getDPStateDetail(miniProgramState)
│   │   ├── 缓存 DPConfig = {state, api, m, qwCode, officalAuthMap, scene, relationJumpAppletJson}
│   │   └── 缓存 SApi = 'dp'
│   └── 普通格式 → split('_')[1] 作为 key
│       └── 缓存 SApi = key
│
├── 4. 检查审核模式
│   ├── QrLink_ → isAuditMode = false（DP 模式跳过审核）
│   ├── 普通 → getAuditMode() 接口查询
│   └── 审核模式为 true → throw 'madeFalse'（静默退出）
│
├── 5. 转换 actualState
│   ├── QrLink_ → 从 DPConfig 缓存构造
│   │   {isDPMode:true, scene, state, domain:m, mixLogin:true, qwCode, createType, officalAuthMap}
│   └── 普通 → getActualState(miniProgramState) 接口获取
│   └── getOfficialState(state) → 获取公众号信息
│       └── 合并为 totalState → 存入 officialState + courseState
│
├── 6. 判断登录方式（mixLogin）
│   ├── mixLogin == true → 混合登录
│   │   ├── 检查已有 Token + appId 匹配
│   │   │   ├── 匹配 → navigateTo(Check) 验证页
│   │   │   └── 不匹配 → 清除旧 Token → navigateTo(SWebView) WebView 登录
│   │   └── 返回，不继续
│   │
│   └── mixLogin == false → 小程序直接登录
│       ├── getLoginCode() → wx.login() 获取 code
│       ├── miniAppLogin({code, miniProgramState}) → 获取社群 Token
│       ├── afterLogin(resp) → 存储 Token + UserInfo
│       ├── isAllowDrainage() → 检查是否允许引流
│       └── 跳转 Demo 课程页
│
└── 异常处理
    ├── 'madeFalse' → 静默退出（审核模式）
    └── 其他 → Toast 提示登录失败
```

### 6.3 登录响应处理（afterLogin）

**文件**：`utils/S/accountUtils.ts`

```typescript
export async function afterLogin(resp) {
  const { token } = resp
  if (token) {
    const {
      dealerStatus, unionId, isExist, token, nickName, type, id,
      groupMgrId, dealerId, status, mobile, img, registerTime,
      gmName, dealerName, money, number, isFirstWatchReward
    } = resp;

    userStore.setToken(token, resp.token);
    userStore.setUserInfo({
      id, groupMgrId, dealerId,
      name: nickName, type, status, mobile,
      avatarImg: img, registerTime,
      gmName, dealerName, token,
      money: isNaN(Number(money)) ? 0 : Number(money),
      number, unionId, isFirstWatchReward,
    });
    traceInstance?.setConfig({ uin: resp.id });
  }
}
```

### 6.4 miniAppLoginFn（增强版登录）

`miniAppLoginFn` 是 `afterLogin` 的增强版本，额外获取经销商配置：

```typescript
export async function miniAppLoginFn(miniProgramState) {
  // ... 登录流程同上 ...
  // 额外获取经销商配置
  const dealerConfig = await getDealerConfig(dealerId);
  userStore.setUserInfo({
    // ... 基础字段 ...
    isAttendClassPhoneVerify: Number(dealerConfig?.isAttendClassPhoneVerify),
    isRegistrationPhoneVerify: Number(dealerConfig?.isRegistrationPhoneVerify),
    isExamine: dealerConfig?.isExamine
  });
}
```

### 6.5 混合登录（WebView）

**文件**：`subPackages/S/WebView/index.vue`

混合登录模式通过 WebView 加载 H5 授权页面：

```typescript
// WebView 加载的 URL 逻辑
if (officalAuthMap[appId] 存在) {
    // 从授权域名列表中随机选择一个
    const oauthUrl = oauthList[random]
    srcRef = `${oauthUrl}/member/member-reg.html?param=${base64({i:appId, p:''})}`
} else {
    srcRef = `${officialState.domain}/mc?state=${officialState.state}`
}
```

**WebView 消息处理**：H5 页面通过 `postMessage` 传递登录 code，小程序接收后跳转 Check 页验证。

### 6.6 Check 验证页

**文件**：`subPackages/S/WebView/Check.vue`

验证已有 Token 是否有效：
1. 从缓存读取 code（WebView 传递）
2. 调用 `getWXUserInfo()` 获取用户信息
3. 调用 `afterLogin()` 存储登录状态
4. 获取系统配置（revertType 等）
5. 跳转课程页或显示错误

### 6.7 Token 存储

社群 Token 存储与商城不同，使用对象子键方式：

```typescript
// stores/S/user.ts
setToken(token: string, wxappid: string) {
    this._token = token;
    const authStorage = createCacheStorage(CacheConfig.Token);
    authStorage.set(token, 'value');      // 存储 token
    authStorage.set(wxappid, 'wxappId');   // 存储 wxappId（用于 appId 匹配验证）
}
```

---

## 7. DP 经销商门户模式

### 7.1 概述

DP（Dealer Portal）模式是社群的多租户解决方案，允许每个经销商有独立的 API 域名和配置。通过 `QrLink_` 前缀的 state 标识。

### 7.2 DP 服务

**文件**：`services/api/S/dp.ts`

```typescript
const enum DPApi {
    getStateDetail = "/get/state",
}

export const enum DPScene {
    Course = 1,         // 课程
    MemberSignup = 2,   // 会员注册
    MgrSignup,          // 客服注册
    DealerSignup,       // 经销商注册
}

// 调用 DP 服务（独立域名 VITE_DP_URL）
export async function getDPStateDetail(state: string) {
    return JRequest.get({
        url: `${getDPUrl(DPApi.getStateDetail)}?state=${state}`,
    });
}
```

### 7.3 DP 配置缓存

DP 模式获取的配置存储在 `CacheConfig.DPConfig`（SESSION 级）：

```typescript
{
    state: string,              // 课程 state
    api: string,                // 经销商 API 域名
    m: string,                  // 经销商域名
    qwCode: string,             // 企微二维码
    officalAuthMap: Record<string, string[]>,  // 授权域名映射
    scene: DPScene,             // 场景类型
    relationJumpAppletJson: any  // 关联跳转小程序配置
}
```

### 7.4 DP 模式特点

| 特点 | 说明 |
|------|------|
| 跳过审核模式 | `isAuditMode` 固定为 false |
| 混合登录 | `mixLogin` 固定为 true |
| 独立 API 域名 | 从 DPConfig.api 读取 |
| 不调 getActualState | 从 DPConfig 缓存直接构造 actualState |
| 不调 getOfficialState | DPConfig 中已包含 officalAuthMap |

---

## 8. API 服务层

### 8.1 API 模块概览

**目录**：`services/api/S/`

| 文件 | 业务域 | 主要接口 |
|------|--------|---------|
| `account.ts` | 账户 | 登录、注册、刷新用户、获取公众号信息 |
| `system.ts` | 系统 | 系统配置变量、用户 IP 信息 |
| `wxapp.ts` | 微信应用 | 公众号列表、直播课程、商城 Token（跨体系） |
| `memberHB.ts` | 红包 | 红包记录、领取奖励 |
| `dp.ts` | DP 门户 | DP State 详情 |
| `product.ts` | 商品 | 商品详情、分类、列表、订单 |
| `confirmOrder.ts` | 订单 | 创建订单、支付、查询状态 |
| `points.ts` | 积分 | 积分信息、任务、明细 |
| `stream.ts` | 直播 | 课程详情、答题、评论、福袋、连麦、签到 |
| `share.ts` | 分享 | 分享列表、会员子计数 |
| `comments.ts` | 评论 | 评论拉取、发送 |
| `address.ts` | 地址 | 地址 CRUD |
| `pool.ts` | 投诉 | 投诉记录 |

### 8.2 账户 API（account.ts）

```typescript
const enum AccountApi {
    getAppId = "/wxappEntity/get",                    // 获取公众号信息
    getUserInfo = "/wxappEntity/getWxUserInfo",       // 获取微信用户信息
    signUp = '/applet/acceptIt',                      // 注册
    subMemberSignUp = '/applet/memberPersonalCenter/acceptIt',  // 子会员注册
    refreshUserInfo = "/applet/updateUserInfo",       // 刷新用户信息
    login = '/applet/miniProgram/login',              // 小程序登录
    getActualState = '/applet/miniProgram/obtainActualState',   // 获取实际 state
    getAuditMode = '/applet/miniProgram/reviewMode',  // 获取审核模式
    allowDrainage = '/applet/miniProgram/allowDrainage',        // 是否允许引流
}
```

### 8.3 直播 API（stream.ts）

这是最大的 API 文件，包含课程、答题、评论、福袋、连麦等所有直播相关接口：

**课程相关**：
| 接口 | 路径 | 说明 |
|------|------|------|
| `getLiveList` | `/applet/live/getCourse` | 课程列表 |
| `getLiveDetail` | `/applet/live/answerDetail` | 课程详情（含答题） |
| `getStreamStatistics` | `/applet/live/statistics` | 直播统计 |
| `enterOrExitLive` | `/applet/live/enterOrExitLive` | 进入/退出直播间 |
| `getWatchSeconds` | `/applet/getWatchSeconds` | 获取已观看秒数 |
| `getChunkTime` | `/applet/getWatchTimeByChunkNumber` | 分段观看时间 |

**答题相关**：
| 接口 | 路径 | 说明 |
|------|------|------|
| `answerQuestions` | `/applet/answerQuestions` | 提交答题 |
| `postVideoProcess` | `/applet/anchorPoint/videoProcessV3` | 视频进度上报（V3） |

**评论相关**：
| 接口 | 路径 | 说明 |
|------|------|------|
| `getCurrentCommentsSize` | `/applet/live/getLatestCommentTime` | 最新评论时间 |
| `getCourseComment` | `/applet/live/getLiveComment` | 获取评论 |
| `getLiveComment` | `/applet/live/getLiveCourseComment` | 获取直播评论 |
| `sendCourseComment` | `/applet/live/sendLiveComment` | 发送评论 |

**福袋/抽奖**：
| 接口 | 路径 | 说明 |
|------|------|------|
| `lotteryGet` | `/applet/lottery/getLottery` | 获取福袋 |
| `lotteryJoin` | `/applet/lottery/joinLottery` | 参与福袋 |
| `lotteryCommit` | `/applet/lottery/commitLotteryInfo` | 提交福袋信息 |
| `lotteryQueryWinners` | `/applet/lottery/queryWinners` | 中奖名单 |
| `queryParticipantsCount` | `/applet/lottery/queryParticipantsCount` | 参与人数 |

**中奖相关**：
| 接口 | 路径 | 说明 |
|------|------|------|
| `tryWinPrize` | `/applet/live/tryWinPrize` | 触发中奖 |
| `winPrizeInfo` | `/applet/live/winPrizeInfo` | 当前中奖信息 |
| `commitPrizeGetInfo` | `/applet/live/prizeGetInfo` | 填写中奖信息 |
| `livePrizeRecordPage` | `/applet/live/livePrizeRecordPage` | 中奖记录 |

**连麦 RTC**：
| 接口 | 路径 | 说明 |
|------|------|------|
| `getRTCToken` | `/applet/course/getRtcToken` | 获取 RTC Token |
| `requestStreaming` | `/applet/live/lienMai` | 请求连麦 |
| `cancelRequestStreaming` | `/courseLive/refuseOrUnConnect` | 取消连麦 |
| `acceptInvite` | `/courseLive/lienMaiOrInvite` | 接受邀请 |
| `findLiveUserCount` | `/applet/live/findLiveUserCount` | 直播间人数 |

**签到**：
| 接口 | 路径 | 说明 |
|------|------|------|
| `courseSignIn` | `applet/signIn` | 签到（type: 1=成功, 2=弹窗） |

**短信**：
| 接口 | 路径 | 说明 |
|------|------|------|
| `sendSms` | `/applet/sms/sendSms` | 发送短信验证码 |
| `savePhone` | `/applet/sms/saveMemberPhone` | 保存手机号 |

**经销商配置**：
| 接口 | 路径 | 说明 |
|------|------|------|
| `getDealerConfig` | `/applet/dealer-member/getDealerConfig` | 经销商配置 |

### 8.4 订单 API（confirmOrder.ts）

社群订单使用 `isSgToken: true` 标记走社群 Token：

```typescript
const enum ConfirmOrder {
    CreateOrder = "/applet/sg/order/createOrder",
    GetRequestNo = "/applet/sg/order/getRequestNo",
    GetOrderAmount = "/applet/sg/order/getOrderAmount",
    QueryOrderPayment = "/applet/sg/order/queryOrderPayment",
    WXpay = "/applet/sg/order/h5Pay",
    GetPayStatus = "/applet/sg/order/getOrderH5PayStatus",
    CreatePointOrder = "/applet/sg/order/createPointOrder"
}
```

### 8.5 URL 包装函数

```typescript
// 社群 API URL 包装（使用社群 Token）
sPlatformUrl(url)  → `${getSPlatformPrefix()}${url}`

// 跨体系 URL 包装（使用商城 Token）
sPlatformUrlWithStoreToken(url)  → `${getSPlatformPrefix()}/FEstoreToken${url}`

// DP 服务 URL 包装
getDPUrl(url)  → `${import.meta.env.VITE_DP_URL}${url}`

// 资源 URL 转换
transformSgMinioSrc(fileSrc)  → `${apiPrefix}/upload/downloadFile?filePath=/${fileSrc}`
```

---

## 9. 状态管理（Store）

### 9.1 社群用户 Store

**文件**：`stores/S/user.ts`

```typescript
export const useUserStore = defineStore(StoreName.User, {
  state: () => ({
    _userInfo: null,           // 用户信息
    _token: null,              // 社群 Token
    _routeConfig: null,        // 路由配置
    _redirectUrl: null,        // 重定向 URL
    _courseState: null,        // 课程 state
    _officialState: {} as OfficialState,  // 公众号 state
    _miniProgramState: null,   // 小程序 state
  }),
  // ...
})
```

### 9.2 State 字段说明

| 字段 | 类型 | 存储方式 | 说明 |
|------|------|---------|------|
| `_token` | string | LOCAL（持久化） | 社群 Token，含 value 和 wxappId 两个子键 |
| `_userInfo` | object | SESSION | 用户信息（含 id/groupMgrId/dealerId/money 等） |
| `_routeConfig` | array | LOCAL | 路由配置 |
| `_redirectUrl` | string | 内存 | 重定向 URL |
| `_courseState` | string | SESSION | 课程 state |
| `_officialState` | OfficialState | SESSION | 公众号信息（含 corpId/agentId 等） |
| `_miniProgramState` | string | SESSION | 小程序 state（入口标识） |

### 9.3 OfficialState 接口

```typescript
interface OfficialState {
    id: any;
    appId: any;
    wxappImg: any;
    name: any;
    corpId: any;          // 企微企业 ID
    agentId: any;         // 企微应用 ID
    qwId: any;
    gmName: any;          // 客服名称
    courseDto: any;       // 课程 DTO
    dealerId: any;        // 经销商 ID
    gmId: any;            // 客服 ID
    gmImg: any;
    isShowMgrInfo: any;
    createType: 'qw' | 'wx';  // 创建类型
    officalAuthMap?: Record<string, string[]>;  // 授权域名映射
    domain?: string;
    state?: string;
}
```

### 9.4 关键 Actions

| Action | 说明 |
|--------|------|
| `setToken(token, wxappid)` | 存储 Token（含 wxappId 子键，用于混合登录 appId 匹配） |
| `setUserInfo(userInfo)` | 存储用户信息到 SESSION |
| `setOfficialState(state)` | 存储公众号 state |
| `setCourseState(state)` | 存储课程 state |
| `setMiniProgramState(state)` | 存储小程序 state |
| `setRouteConfig(config)` | 存储路由配置 |
| `clearLoginStatus()` | 清除登录状态（Token + UserInfo） |

---

## 10. 缓存系统

### 10.1 WebStorage 类

**文件**：`utils/S/cache/storage.ts`

与商城体系使用相同的 `WebStorage` 类实现，但加密密钥不同：

| 特性 | 说明 |
|------|------|
| 加密存储 | 生产环境自动加密（AES），开发环境不加密 |
| 加密密钥 | `jtsoft0123456789`（默认），部分缓存项 `hasEncrypt: false` |
| 过期时间 | 支持 expire 配置（秒） |
| 对象子键 | 支持按 objectKey 存取对象内的子属性 |
| 单例缓存 | `ssMap` 缓存实例，避免重复创建 |

### 10.2 缓存配置

**文件**：`utils/S/cache/config.ts`

共 30+ 缓存配置项，分为 LOCAL 和 SESSION 两类：

#### LOCAL（持久化缓存）

| 配置名 | 缓存键 | 加密 | 过期 | 说明 |
|--------|--------|------|------|------|
| `Token` | `jw-root-token` | 是 | 无 | 社群 Token |
| `RouteConfig` | `jw-root-route-config` | 是 | 无 | 路由配置 |
| `System` | `jw-root-system` | 是 | 无 | 系统配置 |
| `AdvertiserInfo` | `jw-root-advertiser-info` | 是 | 无 | 广告主信息 |
| `VideoProcess` | `jw-root-video-process` | 否 | 无 | 视频进度 |
| `VideoFinished` | `jw-root-video-finished` | 否 | 无 | 完播记录 |
| `LoginRetryTime` | `jw-root-login-retry-time` | 是 | 无 | 登录重试次数 |
| `UnResiterRetryTime` | `jw-root-unResiter-retry-time` | 是 | 无 | 未注册重试 |
| `Error` | `jw-root-error` | 是 | 无 | 错误记录 |
| `TempInput` | `jw-root-temp-input` | 是 | 无 | 临时输入 |
| `StreamProcessSeconds` | `jw-root-stream-process-seconds` | 否 | 无 | 直播进度秒数 |
| `IsAuthVaild` | `jw-root-is-auth-valid` | 否 | 3天 | 认证有效性 |
| `StateCache` | `jw-root-state-cache` | 否 | 3分钟 | State 缓存 |
| `IsWatched` | `jw-root-is-watched` | 否 | 2天 | 已观看记录 |
| `IsSkipAddCoursePlanNotice` | `jw-scrm-is-skip-courseplan-notice` | 否 | 无 | 跳过课程计划通知 |
| `livePrizeInfo` | `jw-root-stream-live-prize-info` | 是 | 无 | 直播奖品信息 |

#### SESSION（会话级缓存）

| 配置名 | 缓存键 | 加密 | 过期 | 说明 |
|--------|--------|------|------|------|
| `UserInfo` | `jw-root-userinfo` | 是 | 无 | 用户信息 |
| `State` | `jw-root-state` | 是 | 无 | 公众号 state |
| `MemberInfo` | `jw-root-member-info` | 是 | 无 | 会员信息 |
| `SystemVar` | `jw-root-system-var` | 是 | 无 | 系统变量 |
| `CampConfig` | `jw-root-camp` | 否 | 无 | 营期配置 |
| `IpResp` | `jw-root-ip-resp` | 否 | 无 | IP 信息 |
| `BanConfig` | `jw-root-ban-config` | 否 | 无 | 区域限制配置 |
| `DomainList` | `jw-root-domain-list` | 否 | 1秒 | 域名列表 |
| `ApiPrefix` | `jw-root-api-prefix` | 否 | 无 | API 前缀 |
| `CourseState` | `jw-root-course-state` | 否 | 无 | 课程 state |
| `OfficialState` | `jw-root-official-state` | 否 | 无 | 公众号信息 |
| `Code` | `jw-root-code` | 否 | 无 | 授权 code |
| `SApi` | `jw-root-sa` | 否 | 无 | API 路由标识 |
| `MiniProgramState` | `jw-root-mini-program-state` | 否 | 无 | 小程序 state |
| `DPConfig` | `jw-root-mp-dpConfig` | 否 | 无 | DP 配置 |
| `DpCosDomainApi` | `jw-root-mp-dp-cosdomain-api` | 否 | 无 | DP 域名 API |

### 10.3 关键缓存说明

**SApi**：决定 API 前缀路由的核心缓存
- 值为 `'dp'`：走 DPConfig.api（经销商独立域名）
- 值为 `'dpComsDimain'`：走 DpCosDomainApi
- 值为 SApiMap key：走映射表对应域名
- 值为空：走默认环境变量

**Token**：使用对象子键存储
- `Token.get('value')`：获取 token 值
- `Token.get('wxappId')`：获取 wxappId（用于混合登录 appId 匹配）

---

## 11. 加密与安全

### 11.1 请求体加密

**文件**：`utils/http/request/index.ts`

社群 API 的 POST/PUT 请求，匹配 `applet/` 路径的会自动 AES-CBC 加密请求体：

```typescript
// 加密条件：URL 包含 sPrefix + POST/PUT + 匹配 applet/ + 未设置 skipCrypto
if (url.includes(sPrefix)) {
    if ((type == 'POST' || type == 'PUT')) {
        if (/applet\/.*/.test(url) && !requestConfig.skipCrypto) {
            const _encConfig = encryption(
                JSON.stringify(data),
                cryptoKey,    // '39fac687b17446f88de6f7cd395f47ca'
                cryptoIV      // '5ad1ff0d20074e65'
            )
            data = { "dataJson": _encConfig }
        }
    }
}
```

### 11.2 缓存加密

**文件**：`utils/S/crypto.ts`

| 用途 | 算法 | 密钥 | IV |
|------|------|------|-----|
| 缓存加密 | AES-CBC | `jtsoft0123456789`（默认） | 同密钥 |
| 请求体加密 | AES-CBC | `39fac687b17446f88de6f7cd395f47ca` | `5ad1ff0d20074e65` |

```typescript
// 社群加密函数
function encryption(word, encrypt_key = SECRET_KEY, decrypt_iv = SECRET_KEY) {
    // AES-CBC + PKCS7
}
function decryption(word, decrypt_key = SECRET_KEY, decrypt_iv = SECRET_KEY) {
    // AES-CBC + PKCS7
}
```

### 11.3 开发环境跳过加密

```typescript
this.hasEncrypt = isDevEnv() ? false : hasEncrypt;
```

开发环境下缓存不加密，便于调试。

---

## 12. 课程详情系统

### 12.1 useExamDetail Hook

**文件**：`hooks/S/useExamDeatil.ts`

这是社群最核心的 Hook，管理课程详情的获取和状态。返回值：

```typescript
return {
    examRoomConfigReactive,     // 考场配置（响应式）
    courseDetailReactive,       // 课程详情（响应式）
    getExamDetail,              // 获取课程详情
    isExamDetailLoadingRef,     // 加载状态
    setExamRoomConfigVal,       // 设置配置值
    setExamDetailVal,           // 设置详情值
    stopCheckCourseEndTimer,    // 停止课程结束检查
    checkCourseEnd,             // 检查课程是否结束
    startCheckCourseEndTimer,   // 启动课程结束检查
    initExamDetail,             // 初始化（重置）
}
```

### 12.2 课程详情字段（CourseDetail）

共 70+ 字段，按功能分组：

#### 基本信息
| 字段 | 类型 | 说明 |
|------|------|------|
| `id` | string | 课程 ID |
| `shareId` | string | 分享 ID |
| `title` | string | 课程标题 |
| `img` | string | 课程封面 |
| `status` | CourseStatusEnum | 课程状态 |
| `shareDesc` | string | 分享描述（HTML） |
| `pureShareDesc` | string | 纯文本分享描述 |
| `shareName` | string | 分享名称 |
| `campName` | string | 营期名称 |
| `periodName` | string | 期数名称 |
| `studentCount` | number | 学员数量 |
| `courseTplId` | string | 课程模板 ID |

#### 视频信息
| 字段 | 类型 | 说明 |
|------|------|------|
| `videoEntityId` | string | 视频 ID |
| `mediaSrc` | string | 视频地址 |
| `videoCode` | string | 视频编码（courseId+videoEntityId） |
| `duration` | number | 视频时长（秒） |
| `playType` | 0 \| 1 | 0=录播，1=直播 |
| `vodFileId` | string | 点播文件 ID |
| `vodAppId` | string | 点播 AppID |
| `headVideoEntityId` | string | 暖场视频 ID |
| `warmUpVideoSrc` | string | 暖场视频地址 |
| `isVideoTitle` | 0 \| 1 | 是否允许跳过片头 |
| `videoTitleStartTime` | string | 片头开始时间 |
| `videoTitleEndTime` | string | 片头结束时间 |

#### 时间信息
| 字段 | 类型 | 说明 |
|------|------|------|
| `playStartTime` | string | 播放开始时间 |
| `playEndTime` | string | 播放结束时间 |
| `createTime` | string | 创建时间 |
| `timeChunks` | Array | 时间段（轮播） |
| `linkExpireDate` | string | 链接过期时间 |
| `completionTime` | number | 完播时间 |

#### 答题信息
| 字段 | 类型 | 说明 |
|------|------|------|
| `questionList` | QuestionList | 题目列表 |
| `correctAnswerMap` | Record<string, string[]> | 正确答案（仅客服/经销商可见） |
| `answerCount` | number | 答题次数 |
| `isCorrect` | boolean | 是否答对 |

#### 权限与状态
| 字段 | 类型 | 说明 |
|------|------|------|
| `status` | CourseStatusEnum | 课程状态 |
| `isNotReady` | boolean | 课程未就绪 |
| `isCompletePlay` | boolean | 是否完播 |
| `isCourseEnd` | boolean | 课程是否结束 |
| `isUploadCourseEnd` | boolean | 是否上传课程结束 |
| `isNewMember` | boolean | 是否新会员 |
| `dealerId` | string | 经销商 ID |
| `groupMgrId` | string | 客服 ID |
| `gmName` | string | 客服名称 |
| `watchSec` | number | 已观看秒数 |

#### 互动配置
| 字段 | 类型 | 说明 |
|------|------|------|
| `isChatRoom` | boolean | 是否连麦模式 |
| `chatRoomType` | number | 连麦方案 |
| `imGroupId` | string | IM 群组 ID |
| `isMute` | boolean | 是否禁言 |
| `isCloudStream` | boolean | 是否云直播 |
| `streamHostUserId` | string | 主播用户 ID |
| `cloudStreamSendInterval` | number | 云直播发送间隔 |
| `frontSignIn` | 0 \| 1 | 是否需要签到 |
| `frontRandomSignInCount` | number | 签到总次数 |
| `frontPopUpSignInCount` | number | 签到弹窗次数 |
| `frontNowSignInCount` | number | 签到成功次数 |

#### 商品配置
| 字段 | 类型 | 说明 |
|------|------|------|
| `appId` | string | 商城 AppID |
| `mallLink` | string | 商城链接 |
| `stoProductId` | string | 商城商品 ID |
| `productShowTime` | number | 商品推送时长（秒） |
| `productPosition` | 0 \| 1 | 商品位置（0=左，1=右） |
| `productSwitch` | 0 \| 1 | 是否显示商品 |
| `isShowProduct` | 0 \| 1 | 是否展示商品 |

#### 营销配置
| 字段 | 类型 | 说明 |
|------|------|------|
| `conversionSeconds` | number | 促转秒数 |
| `conversionUrl` | string | 促转 URL |
| `conversionProfileType` | enum | 促转类型（图片/视频） |
| `conversionProfile` | string | 促转素材 |
| `exclusiveLinkUrl` | string | 专属链接 |
| `dealerMemberMoney` | number | 经销商会员金额 |

#### 水印配置
| 字段 | 类型 | 说明 |
|------|------|------|
| `watermarkImgSrc` | string | 水印图片 |
| `watermarkImgFour` | string | 四分位水印 |
| `watermarkImgSixteen` | string | 十六分位水印 |

#### 其他
| 字段 | 类型 | 说明 |
|------|------|------|
| `lastPosition` | number | 上次播放位置 |
| `isUseRTM` | number | 是否使用 RTM |
| `minVirtualNum` | number | 最小虚拟人数 |
| `maxVirtualNum` | number | 最大虚拟人数 |
| `advertising` | string | 广告 |
| `mchType` | 'old' \| 'new' | 商户号类型 |

### 12.3 考场配置（ExamRoomConfig）

```typescript
interface ExamRoomConfig {
    userId: string,
    roleType: RoleTypeEnum,           // 用户角色
    roomStyle: RoomStyleEnum,         // 直播间风格
    displayCourseDetail: 0 | 1,       // 是否显示课程详情
    commentMaxLength: number,         // 评论最大字数
    enableComment: 0 | 1,             // 是否开启评论
    autoPlay: 0 | 1,                  // 自动播放
    displayProgress: 0 | 1,           // 是否显示进度条
    enablePause: 0 | 1,               // 是否允许暂停
    randomPauseTime: number,          // 随机暂停次数
    isCanSeek: boolean,               // 是否可以跳转
    ongoingTimeSecond: number,        // 锚点上传间隔
    periodPercent: number,            // 完播百分比
    isLiveCycle: 0 | 1,               // 是否轮播
    intervalTime: number,             // 轮播间隔（分钟）
    isStreamCycleMode: boolean,       // 是否直播间轮播
    isConversion: 0 | 1,              // 是否开启促转
    frontSupportShareTop: 0 | 1,      // 是否开启榜单
    isHasProduct: boolean,            // 是否有商品
}
```

### 12.4 课程状态枚举（CourseStatusEnum）

```typescript
export const enum CourseStatusEnum {
    idle = -1,           // 初始化状态
    success = 0,         // 状态正常
    block = 1,           // 拉黑
    noAuth = 2,          // 无权限
    expriration = 3,     // 视频过期
    linkFail = 4,        // 链接失效
    notFound = 5,        // 未找到课程
    notMember = 6,       // 非会员不能答题
    courseNotStreaming = 7,  // 课程未开始
    groupMgrDeleted = 8,     // 客服被解除
    kickoff = 9,         // 踢出房间
    notAvaiable = 10,    // 不在可见范围
    closeRegister = 15,  // 注册通道关闭
    notConfirm = 11,     // 待确认
    FECountDown = 18,    // 课程未开始（前端判断）
    FEExpriration = 1001,// 代码判断过期
}
```

### 12.5 直播间风格（RoomStyleEnum）

```typescript
export const enum RoomStyleEnum {
    NotReady = -1,   // 未就绪
    course = 1,      // 课程风格（录播）
    stream,          // 直播风格
}
```

对应两种视图组件：
- `CourseExamStyleView`：课程风格（录播课程）
- `StreamRoomStyleView`：直播间风格（直播课程，含评论/福袋/连麦等）

---

## 13. 视频播放与进度上报

### 13.1 进度上报 API

```typescript
// V3 版本（当前使用）
export function postVideoProcess(params: NewVideoProcessParams) {
    return JRequest.post({
        url: sPlatformUrl(StreamApi.videoProcessV3),  // /applet/anchorPoint/videoProcessV3
        params: { data: params },
        options: { timeout: 30000 }
    });
}
```

### 13.2 播放标记（VideoProcessPlayFlagEnum）

```typescript
export const enum VideoProcessPlayFlagEnum {
    init = 0,      // 初始播放
    finished = 1,  // 完整播放
    ongoing = 2,   // 视频时长类型（持续上报）
}
```

### 13.3 上报参数（NewVideoProcessParams）

```typescript
interface NewVideoProcessParams {
    courseId: string,
    playFlag: 2,                    // 播放标记
    shareId: string,
    wxappEntityId: string,
    createBy: string,               // 用户 ID
    groupMgrId: string,
    dealerId: string,
    videoPlayStartTime: string,     // 视频播放开始时间
    videoPlayEndTime: string,       // 视频播放结束时间
    courseStartDate: string,        // 课程开始日期
    courseEndDate: string,          // 课程结束日期
    isLiveCycle: 0 | 1,            // 是否轮播
    durationTime: number,           // 持续时间
    videoId: string,
    periodPercent: number,          // 完播百分比
    periodInterval: number,         // 轮播间隔
    courseType: 0 | 1,             // 课程类型
    lastPosition: number,           // 上次位置
}
```

### 13.4 已观看秒数

```typescript
// 获取用户已观看秒数（会员）
export function getWatchSeconds(params: { createBy, courseId }) {
    return JRequest.post({
        url: sPlatformUrl(StreamApi.getWatchSeconds),  // /applet/getWatchSeconds
        params: { data: params },
    });
}
```

### 13.5 直播轮播时间计算

**文件**：`subPackages/S/Demo/hooks/useStreamIntervalData.ts`

直播风格课程支持轮播（`isLiveCycle`），该 Hook 计算轮播时间段：

- `timeChunks`：轮播时间段数组 `[{st, et}, ...]`
- `getChunks()`：获取当前所在时间段
- `getStreamProgress()`：获取当前播放进度
- `isNowTimeInStreamInterval()`：是否在轮播间隔中
- `calcNextRoundStartTimestamp()`：计算下一轮开始时间
- `getThisChunkPlayedTimeSec()`：获取当前段已播放秒数（调接口）

### 13.6 本地时间校准

**文件**：`subPackages/S/Demo/hooks/useLocalTimeCalibration.ts`

基于服务器时间戳校准本地时间，防止用户修改系统时间作弊：

```typescript
function calcDiff(comparativeTimestamp: number) {
    const nowTimestamp = new Date().getTime()
    // 差值小于 2 秒视为正常，否则使用服务器时间
    _diff = Math.abs(comparativeTimestamp - nowTimestamp) < 2000 
        ? 0 
        : comparativeTimestamp - nowTimestamp
}

function getDateAfterCalibration() {
    return new Date(new Date().getTime() + _diff)
}
```

---

## 14. 答题考核系统

### 14.1 答题数据结构

```typescript
type QuestionList = Array<{
    questionId: string,
    answerCount: number,           // 已答次数
    questionTitle: string,         // 题目标题
    questionList: Array<{
        id: string,
        name: string,
        number: 'A' | 'B' | 'C' | 'D',
        questionId: string,
    }>
}>
```

### 14.2 答题提交

```typescript
interface AnswerQuestionsParams {
    courseId: string,
    shareId: string,
    dealerId: string,
    groupMgrId: string,
    createBy: string,              // 用户 ID
    videoCode: string,
    videoId: string,
    questionAnswerIds: Record<string, Array<string>>,  // { questionId: [answerId, ...] }
    wxappEntityId: string,
    playType: 0 | 1,
    completionSeconds?: number,
}

export function answerQuestions(params: AnswerQuestionsParams) {
    return JRequest.post({
        url: sPlatformUrl(StreamApi.answerQuestion),  // /applet/answerQuestions
        params: { data: params },
        requestConfig: { isReturnRawResponse: true }
    });
}
```

### 14.3 答题返回类型

答题接口返回多种类型，需根据 `data` 内容判断：

| 返回类型 | 判断条件 | 说明 |
|---------|---------|------|
| `HBAndPointsReturn` | 对象含 answerMoney | 答对，红包+积分 |
| `OnlyPointReturn` | 对象含 answerPoint | 红包禁用，仅积分 |
| `ErrorAnswerReturn` | 对象含 isCorrect=false | 答错 |
| `AlreadyGetHBTodayReturn` | `'210'` | 今日已领红包 |
| `HBRulesBanedReturn` | `'恭喜考核正确'` | 红包禁用旧返回 |
| `AfterCourseSyncReturn` | 对象含 noAnswer | 课程有更新 |

```typescript
// 完整返回类型
export type OnlyPointReturn = {
    answerPoint: number,           // 考核奖励积分
    continuousAnswerPoint: number, // 连续考核奖励积分
    continuousAnswerDay: number,   // 连续考核奖励天数
}

export type HBAndPointsReturn = {
    answerMoney: string,           // 考核奖励金额（元）
    newMemberMoney: string,        // 新会员奖励金额（元）
} & Partial<OnlyPointReturn>

export type ErrorAnswerReturn = {
    isCorrect: boolean,
    answerCount: number,           // 当前考核次数
}
```

### 14.4 答题状态管理

**文件**：`subPackages/S/Demo/hooks/useAnswerStatus.ts`

```typescript
interface ExamAnswerStatus {
    isMediaEnd: boolean,           // 视频是否完播
    isAlreadyAnswer: boolean,      // 是否已答题
    isCanAnswer: boolean,          // 是否可以答题
    isRepeatPlay: boolean,         // 是否重复播放
    isCanReset: boolean,           // 答错超限是否允许重置
    newMemberMoney: string,        // 新会员奖励金额
    answerMoney: string,           // 本次答题金额
    answerMaxCount: number,        // 最大答错次数（默认3）
    isInit: number,                // 视频初始化状态
    isGroupMgrDeleted: boolean,    // 客服是否被解除
    answerTimestamp?: number,      // 提交答题时间
    videoPlayStartTime?: string,   // 初次播放时间
    isOverMoneyLimit?: boolean,    // 是否超过金额限制
    isEnableMoneyLimit?: boolean,  // 是否开启金额限制
}
```

### 14.5 系统变量配置

**文件**：`subPackages/S/Demo/hooks/useExamSystemVar.ts`

答题相关的系统变量配置：

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `maxResetCount` | 3 | 答错满 X 次重置进度 |
| `canReset` | false | 答错满预设次数后是否重置 |
| `ongoingUpdateTimeMin` | 30 | 进度上传间隔最小值（秒） |
| `ongoingUpdateTimeMax` | 60 | 进度上传间隔最大值（秒） |
| `isCanAnswerWhenCompleted` | true | 完播后刷新页面是否允许答题 |
| `isShowExamMgrInfo` | true | 是否显示客服信息 |
| `isShowFollowwxOffical` | true | 答对是否显示公众号关注 |
| `allowAnswerAfterPlayEndTime` | true | 超过课程时间是否允许答题 |
| `limitMemberMoney` | false | 是否限制红包金额 |
| `memberMoneyUpperLimit` | 0 | 红包余额上限 |
| `isShowHbAmount` | true | 是否显示红包金额 |
| `liveCommentSendIntervalTime` | 10 | 评论发送间隔（秒） |
| `streamPlaybackMode` | '0' | 录播直播风格进度设置 |
| `isShowWatermark` | false | 是否显示视频水印 |

---

## 15. 直播互动功能

### 15.1 评论系统

#### 评论类型（CommentTypeEnum）

```typescript
export const enum CommentTypeEnum {
    comment = 1,           // 评论
    delete = 2,            // 删除
    block = 3,             // 禁言
    deleteAndBlock = 4,    // 删除并禁言
    muteAll = 5,           // 全员禁言并清空
    relieveMute = 6,       // 解除禁言
    kickOff = 7,           // 踢出直播间
    productSortChange = 20,    // 商品变动
    recommendProductChange = 21, // 推荐商品变动
    liveNotice = 11,       // 直播公告
    relieveMuteAll = 12,   // 解除全员禁言
    inviteLink = 13,       // 邀请连麦
    notLink = 14,          // 拒接连麦
    rejectLink = 14,       // 拒绝连麦
    agreeLink = 15,        // 同意连麦
    cancelLink = 16,       // 取消连麦
    popup = 17,            // 弹窗
    initStorage = 18,      // 初始化存储信息
    verifyUseridNotify = "verify_userid_notify",  // 息屏亮屏
    imLoginNotify = "im_login_notify",            // 重新绑定
}
```

#### 评论角色（CommentUserEnum）

```typescript
export const enum CommentUserEnum {
    Streamer = 100,    // 主播
    StreamMgr = 200,   // 助教
}
```

#### 评论拉取机制

评论通过轮询拉取，基于时间戳增量获取：

```typescript
export function getLiveComment(params: {
    courseId: string,
    courseTplId?: string,
    searchMills: number    // 搜索时间戳（毫秒）
}) {
    return JRequest.get({
        url: sPlatformUrl(CommentApi.getLiveComment),  // /applet/live/getLiveCourseComment
        params
    });
}
```

### 15.2 福袋抽奖

```
福袋流程：
1. lotteryGet(courseTplId)      → 获取福袋信息
2. queryParticipantsCount(lotteryId) → 查看参与人数
3. lotteryJoin(params)           → 参与福袋
4. lotteryCommit(params)         → 提交中奖信息
5. lotteryQueryWinners(lotteryId) → 查看中奖名单
```

### 15.3 连麦 RTC

```
连麦流程：
1. getRTCToken(courseTplId)     → 获取 RTC Token
   返回：{ appId, uid, channelName, token, validTime, roomId }

2. requestStreaming(params)     → 会员请求连麦
   参数：{ courseTplId, nickName, img, memberId }

3. acceptInvite(params)         → 主播接受邀请
   参数：{ courseTplId, memberId }

4. cancelRequestStreaming(params) → 取消连麦
   参数：{ courseTplId, memberId, type: 1|5 }
```

### 15.4 签到

```typescript
export const enum CourseSignInTypeEnum {
    successSignIn = 1,   // 签到成功
    signInPopup = 2,     // 签到弹窗
}

export function courseSignIn(courseId: string, type: CourseSignInTypeEnum) {
    return JRequest.get({
        url: sPlatformUrl(StreamApi.courseSignIn),  // applet/signIn
        params: { courseId, type }
    });
}
```

### 15.5 中奖系统

```
中奖流程：
1. tryWinPrize(params)          → 触发中奖处理
2. winPrizeInfo(livePrizeId)    → 获取当前中奖信息
3. commitPrizeGetInfo(params)   → 填写中奖信息
4. livePrizeRecordPage(params)  → 中奖记录分页查询
```

### 15.6 进入/退出直播间

```typescript
export function enterOrExitLive(courseTplId: string, entryOrExit: 0 | 1, isCloudStream = false) {
    // entryOrExit: 0=退出, 1=进入
    // isCloudStream: 是否云直播（使用不同接口）
    return JRequest.get({
        url: sPlatformUrl(isCloudStream 
            ? StreamApi.enterOrExitCloudLive    // /liveVisitorEntity/enterOrExitLive
            : StreamApi.enterOrExitLive),       // /applet/live/enterOrExitLive
        params: { courseTplId, entryOrExit }
    });
}
```

---

## 16. 积分系统

### 16.1 积分规则类型

```typescript
export const enum PointRuleTypeEnum {
    DAY = 'DAY',                        // 连续完播
    NEW_REGISTER = 'NEW_REGISTER',      // 新注册
    FIRST_WATCH = 'FIRST_WATCH',        // 首次观看
    EVERYDAY_COMPLETION = 'EVERYDAY_COMPLETION',  // 每日首次完播
    ANSWER_RIGHT = 'ANSWER_RIGHT',      // 答题正确
    CONTINUOUS_ANSWER_RIGHT = 'CONTINUOUS_ANSWER_RIGHT',  // 连续答题正确
}
```

### 16.2 积分来源

```typescript
export const enum PointSourceEnum {
    EXPIRED = 0,              // 过期未使用
    PAY_WITH_POINTS = 1,      // 积分购物支出
    SHOPPING_RETURN = 2,      // 购物返回
    SIGN_IN = 3,              // 签到
    DAILY_VISITS = 4,         // 每日来访
    VIEW_PRODUCTS = 5,        // 查看商品
    SG_TASK = 6,              // 社群任务
    SG_INCREASE = 7,          // 社群手动增加
    SG_DECREASE = 8,          // 社群手动减少
    SG_RED_PACKET = 9,        // 社群积分替代红包
    STORE_INCREASE = 11,      // 商城手动增加
    STORE_DECREASE = 12,      // 商城手动减少
}
```

### 16.3 积分增减

```typescript
export const enum PonitIOTypeEnum {
    Decrease = -1,   // 减少
    Increase = 1,    // 增加
}
```

### 16.4 积分信息

```typescript
export interface PointInfo {
    unionId: string,           // 会员 unionId
    channelId: string,         // 来源渠道 ID（社群公众号 ID）
    totalPoints: number,       // 累计积分
    usedPoints: number,        // 已消耗积分
    availPoints: number,       // 可用积分余额
    pointLevelSort: number,    // 会员等级排序
    pointLevel: number,        // 会员等级
    pointRecordList: Array<PointRecordListItem>,  // 积分明细
}

export interface PointRecordListItem {
    id: string,
    io: -1 | 1,               // 收入/支出
    source: number,            // 来源（PointSourceEnum）
    sourceDetail: string,      // 任务描述
    sourceId: string,          // 任务类型
    points: number,            // 积分数量
    createTime: string,        // 获得时间
    dayNumber: number,         // 天数
}
```

### 16.5 积分规则

```typescript
export interface PointRuleItem {
    id: string,
    createTime: string,
    updateTime: string,
    ruleType: PointRuleTypeEnum,  // 规则类型
    integral: number,             // 积分数量
    status: 1 | 0,                // 启用/禁用
    dayNumber?: number,           // 连续天数（DAY 类型）
    progress?: number,            // 进度
}
```

### 16.6 积分 API

| 接口 | 路径 | 说明 |
|------|------|------|
| `getStorePointsInfo` | `/applet/point/sg/findMemberPointsInfo` | 获取积分信息 |
| `getPointRecordList` | `/applet/mall/pageMemberPointRecords` | 积分明细列表 |
| `getPointsTaskList` | `/applet/memberPersonalCenter/integratingTask` | 积分任务列表 |
| `completePointTask` | `/applet/live/completePointTask` | 完成积分任务 |
| `videoCompletion` | `/applet/videoCompletion` | 视频完播 |
| `getMallAppId` | `/systemConfig/getMallAppId` | 获取商城 AppID |

---

## 17. 红包与奖励系统

### 17.1 红包记录

**文件**：`services/api/S/memberHB.ts`

```typescript
export interface FindMemberHbItem {
    courseId: string,
    courseName: string,
    createTime: string,
    hbRecordId: string,
    status: 0 | 11,        // 0=待领取, 11=可领取
    payStatus: string,
    pageInfo: string,       // 商户转账包（Base64 编码）
    mchId: string,          // 商户号
}

// 查询红包列表
export function findMemberHb() {
    return JRequest.post({
        url: sPlatformUrl(MemberHBApi.findMemberHb),  // /applet/memberPersonalCenter/findMemberHb
        params: {},
    });
}

// 领取红包奖励
export function getRewardInfo(id: string) {
    return JRequest.get({
        url: sPlatformUrl(MemberHBApi.getReward),  // /applet/memberPersonalCenter/getReward
        params: { id }
    });
}
```

### 17.2 微信商户转账领取

**文件**：`subPackages/S/Demo/hooks/useWXPayMCHConfirm.ts`

使用微信小程序 `wx.requestMerchantTransfer` API 领取商户转账：

```typescript
async function confirmTransfer({ mchId, appId, packageStr }) {
    wx.requestMerchantTransfer({
        mchId,                                    // 商户号
        appId,                                    // AppID
        package: decodeUrlMultipleTimes(packageStr),  // 转账包（多次 URL 解码）
        success(res) {
            if (res.errMsg === 'requestMerchantTransfer:ok') {
                resolve(true)
            }
        },
        fail(err) { /* ... */ }
    });
}
```

### 17.3 红包中心（useHbCenter）

**文件**：`subPackages/S/Demo/hooks/useHbCenter.ts`

```typescript
export function useHbCenter() {
    // 加载红包数据
    async function loadHbData() { ... }
    
    // 自动领取（匹配课程 ID）
    async function handleAutoConfirmClick(courseId?: string) { ... }
    
    // 点击领取
    async function handleConfirmClick(data: FindMemberHbItem) {
        // 1. confirmTransfer({mchId, packageStr, appId}) → 微信商户转账
        // 2. getRewardInfo(hbRecordId) → 确认领取
        // 3. loadHbData() → 刷新数据
    }
    
    // 是否可自动领取
    const isCanAutoConfirmComputed = computed(...)
    
    return { loadHbData, handleAutoConfirmClick, handleConfirmClick, ... }
}
```

### 17.4 奖励中心页面

**文件**：`subPackages/S/RewardCenter/index.vue`

```vue
<template>
    <view class="reward-center-page">
        <TransConfirm></TransConfirm>
    </view>
</template>
```

使用 `WXPayMCHConfirm/components/TransConfirm.vue` 组件展示奖励领取。

---

## 18. 社群电商联动

### 18.1 跨体系 API 调用

社群通过 `sPlatformUrlWithStoreToken()` 在社群 API 中使用商城 Token：

```typescript
function sPlatformUrlWithStoreToken(url: string) {
    const PROFIX = getSPlatformPrefix();
    return `${PROFIX}/FEstoreToken${url}`;  // 添加 /FEstoreToken 标记
}
```

### 18.2 商城联动 API（wxapp.ts）

| 接口 | 路径 | 说明 |
|------|------|------|
| `getDefaultWxapp` | `/mall/getDefaultWxapp` | 获取默认微信公众号 |
| `getBindWxapps` | `/mall/getBindWxapps` | 获取已绑定公众号列表 |
| `getLiveCourseList` | `/mall/getLiveCourseList` | 获取直播课程列表 |
| `getLivLink` | `/mall/getLivLink` | 获取直播链接 |
| `generateTokenForMall` | `/appletToken/generateTokenForMall` | 为商城生成 Token |

### 18.3 社群订单

社群有独立的订单体系，使用 `isSgToken: true` 走社群 Token：

**确认订单**：
```typescript
// 非处方药订单确认
POST /applet/sg/order/confirmOrder  (isSgToken: true)

// 积分商品订单确认
POST /applet/sg/order/confirmPointOrder  (isSgToken: true)
```

**创建订单**：
```typescript
POST /applet/sg/order/createOrder  (isSgToken: true, 携带 request-no 幂等性)

// 积分订单
POST /applet/sg/order/createPointOrder  (isSgToken: true)
```

**支付**：
```typescript
// 微信预支付
POST /applet/sg/order/h5Pay  (isSgToken: true)

// 支付状态轮询
GET /applet/sg/order/getOrderH5PayStatus?orderCode=  (isSgToken: true)

// 主动查询
POST /applet/sg/order/queryOrderPayment  (isSgToken: true)
```

### 18.4 社群地址

社群有独立的地址管理（`services/api/S/address.ts`），使用 `isSgToken: true`：

| 接口 | 路径 | 说明 |
|------|------|------|
| `getAddressList` | `/applet/sg/customerAddress/page` | 地址列表 |
| `addAddress` | `/applet/sg/customerAddress/add` | 新增地址 |
| `editAddress` | `/applet/sg/customerAddress/update` | 编辑地址 |
| `deleteAddress` | `/applet/sg/customerAddress/remove` | 删除地址 |
| `defaultAddress` | `/applet/sg/customerAddress/updateIsDefault` | 设默认 |
| `addressData` | `/addressEntity/listByCode` | 地址数据 |

---

## 19. 系统配置变量

### 19.1 SystemVarEnum

**文件**：`enum/S/systemVar.ts`

共 100+ 系统配置变量，通过 `getSystemVarValueByList()` 批量获取：

```typescript
export async function getSystemVarValueByList(keyList: Array<SystemVarEnum>) {
    return JRequest.get({
        url: sPlatformUrl(SystemApi.getSystemVarValueByListDuringCdn),  // /systemConfig/getKeyList
        params: { keys: keyList.join(',') },
        requestConfig: { skipTokenInvalidDialogShow: true }
    });
}
```

### 19.2 配置变量分类

#### 答题配置
| 枚举值 | key | 说明 |
|--------|-----|------|
| `ErrorAnswerMaxCount` | `answer_wrong_count_reset` | 答错满 X 次重置进度 |
| `IsCanExamResetByMaxTime` | `answer_wrong_is_reset` | 答错满次数是否重置 |
| `ongoingUpdateTimeMin` | `answer_anchor_interval_time_min` | 进度上传间隔最小值 |
| `ongoingUpdateTimeMax` | `answer_anchor_interval_time_max` | 进度上传间隔最大值 |
| `isCanAnswerWhenCompleted` | `is_can_answer_when_completed` | 完播后是否允许答题 |
| `allowAnswerAfterPlayEndTime` | `allow_answer_after_play_end_time` | 超时是否允许答题 |

#### 注册配置
| 枚举值 | key | 说明 |
|--------|-----|------|
| `registerDealer` | `registerDealer` | 经销商注册方式 |
| `registerGM` | `registerGM` | 客服注册方式 |
| `isCloseRegisterChannel` | `IS_CLOSE_REGISTER` | 是否关闭注册通道 |
| `isAllowMemberSignup` | `is_allow_member_signup` | 是否允许创建会员邀请链接 |

#### 红包配置
| 枚举值 | key | 说明 |
|--------|-----|------|
| `isSendNewMemberHb` | `isSendNewMemberHb` | 是否允许发送新会员红包 |
| `limitMemberMoney` | `LIMIT_MEMBER_MONEY` | 是否限制红包金额 |
| `memberMoneyUpperLimit` | `MEMBER_MONEY_UPPER_LIMIT` | 红包余额上限 |
| `hbAmount` | `SCRM_GM_HB_MONEY_LIMIT` | 红包额度 |
| `isShowHbAmount` | `is_show_hb_amount` | 是否显示红包金额 |

#### 商城配置
| 枚举值 | key | 说明 |
|--------|-----|------|
| `isOpenMall` | `is_open_mall` | 是否开启商城功能 |
| `mallDomainName` | `mall_domain_name` | 商城域名 |
| `isMallRelease` | `is_mall_release` | 是否跳转小程序正式版 |
| `mallAppID` | `MALL_APP_ID` | 商城 AppID |

#### 直播配置
| 枚举值 | key | 说明 |
|--------|-----|------|
| `liveCommentSendIntervalTime` | `liveComment_send_interval_time` | 评论发送间隔 |
| `commentFrequency` | `GET_COURSE_COMMENT_FREQUENCY` | 评论拉取间隔 |
| `streamPlaybackMode` | `stream_playback_mode` | 录播直播进度设置 |
| `isResetLiveCycle` | `is_reset_live_cycle` | 回放进度重置（弃用） |

#### 会员配置
| 枚举值 | key | 说明 |
|--------|-----|------|
| `memberMxamine` | `EXAMINE` | 是否开启会员审核 |
| `revertType` | `REVERT_TYPE` | 会员归属维度 |
| `isShowExamMgrInfo` | `is_show_exam_mgrInfo` | 是否显示客服昵称 |
| `isShowExamOnboardingMgrInfo` | `is_show_mgr_info` | H5 注册是否显示客服 |
| `isShowMemberCourseStatus` | `is_show_course_status` | 是否显示看课状态 |

#### 经销商配置
| 枚举值 | key | 说明 |
|--------|-----|------|
| `allowDealerDowngradeMgr` | `allow_dealer_downgrade_mgr` | 是否允许客服降级 |
| `dealer_recharge_money_ratio` | `DEALER_RECHARGE_MONEY_RATIO` | 自主充值手续费 |
| `isOpenDealerRecharge` | `is_open_dealer_recharge` | 是否开启第三方充值 |
| `dealerRechargeCustomAmout` | `dealer_recharge_custom_amout` | 自主充值金额 |
| `payPaymentPlatform` | `pay_payment_platform` | 自主充值第三方 |

#### 功能开关
| 枚举值 | key | 说明 |
|--------|-----|------|
| `isEnableDistributionPromotion` | `distribution_promotion_settings` | 分销推广设置 |
| `isOpenExclusiveLink` | `is_open_exclusive_link` | 是否开启课程专属链接 |
| `isCanEnterCourseWhenExpired` | `is_can_enter_course_when_expired` | 过期后是否可再次观看 |
| `AIEnable` | `AI_Enable` | 是否开启 AI 功能 |
| `showVideoWatermark` | `show_video_watermark` | 是否开启视频水印 |

#### 域名配置
| 枚举值 | key | 说明 |
|--------|-----|------|
| `domainList` | `DOAMIN_LIST` | 多域名列表 |
| `originDomain` | `domain_name` | 原始域名 |
| `verifyReceiptDomain` | `VERIFY_RECEIPT` | 商户号确认域名 |
| `CustomerCsDomain` | `CUSTOMER_CS_DOMAIN` | 中台域名 |
| `CustomerCsAppID` | `CUSTOMER_CS_APP_ID_` | 中台域名 AppID |

#### 其他
| 枚举值 | key | 说明 |
|--------|-----|------|
| `loginBanConfig` | `LoginBanConfig` | 限制地区用户注册 |
| `isShowFollowwxOffical` | `is_show_follow_wxOffical` | 答对是否显示公众号关注 |
| `isOpenErrorLog` | `is_open_error_log` | 打印前端错误日志（弃用） |

---

## 20. 页面与组件

### 20.1 页面路由

**文件**：`routes/maps/s.map.ts`

| 路由名 | 路径 | 说明 |
|--------|------|------|
| `Demo` | `subPackages/S/Demo/index` | 课程详情主页（核心） |
| `SWebView` | `subPackages/S/WebView/index` | WebView 登录页 |
| `Check` | `subPackages/S/WebView/Check` | Token 验证加载页 |
| `Signup` | `subPackages/S/Signup/index` | 用户注册页 |
| `RewardCenter` | `subPackages/S/RewardCenter/index` | 奖励中心 |

### 20.2 Demo 页面

**文件**：`subPackages/S/Demo/index.vue`

课程详情主页，是最复杂的页面，包含：
- 答题通知弹窗（JPopupNotice）
- 客服二维码
- 答题结果弹窗（答对/答错/已领取/红包禁用）
- 公众号关注

**目录结构**：
```
Demo/
├── components/              # 页面级组件
│   ├── CartBtn/             # 购物车按钮
│   ├── ComplainBtn/         # 投诉按钮
│   ├── CourseCommentWrapper/# 评论
│   ├── CourseDescWrapper/   # 课程描述
│   ├── CourseQuestionsWrapper/ # 答题
│   ├── VirtualNumber/       # 虚拟人数
│   └── Watermark/           # 水印
├── hooks/                   # 页面级 Hooks（10 个）
├── views/                   # 视图
│   ├── CourseExamStyleView/ # 课程风格（录播）
│   └── StreamRoomStyleView/ # 直播风格（41 文件）
│       └── components/
│           ├── DescPopup/   # 描述弹窗
│           ├── MoreBtnPopup/# 更多弹窗
│           ├── QuestionsPopup/ # 答题弹窗
│           ├── StorePopup/  # 商城弹窗（35 文件）
│           └── WXOfficalStatus/ # 公众号状态
├── index.vue                # 页面入口
└── type.ts                  # 类型定义
```

### 20.3 注册页面

**文件**：`subPackages/S/SignUp/index.vue`

支持两种注册方式：
- `SignupByPhoneNumber`：手机号注册
- 默认：图片+确认申请

### 20.4 社群公共组件

**目录**：`subPackages/S/components/`

| 组件 | 说明 |
|------|------|
| `CourseTitleWrapper` | 课程标题包装 |
| `DemoShareBtn` | 分享按钮 |
| `examComponents` | 答题组件 |
| `JAnswerNoticePopup` | 答题通知弹窗 |
| `JAnswerPointAndHbPopup` | 答题积分红包弹窗 |
| `JCoursePanel` | 课程面板 |
| `JLoadingWrapper` | 加载包装 |
| `JMedia` | 媒体播放 |
| `JPointNoticeV2` | 积分通知 V2 |
| `JPopupMobile` | 手机号弹窗 |
| `JPopupMore` | 更多弹窗 |
| `JPopupNotice` | 通知弹窗 |
| `JPopupNoticeNew` | 新版通知弹窗 |
| `VirtualNumber` | 虚拟人数 |

---

## 21. Hooks 组合式函数

### 21.1 社群 Hooks 概览

**目录**：`hooks/S/`

| Hook | 文件 | 功能 |
|------|------|------|
| `useSgLogin` | `useSgLogin.ts` | 社群登录流程 |
| `useExamDetail` | `useExamDeatil.ts` | 课程详情（核心，627 行） |
| `useTrace` | `useTrace.ts` | Aegis 前端监控 |
| `useMessage` | `useMessage.ts` | 消息提示（Toast 封装） |

### 21.2 Demo 页面 Hooks

**目录**：`subPackages/S/Demo/hooks/`

| Hook | 文件 | 功能 |
|------|------|------|
| `useAnswerStatus` | `useAnswerStatus.ts` | 答题状态管理 |
| `useExamAnswerStatus` | `useExamAnswerStatus.ts` | 考试答题状态（简化版） |
| `useExamSystemVar` | `useExamSystemVar.ts` | 考试系统变量 |
| `useHbCenter` | `useHbCenter.ts` | 红包中心 |
| `useLocalTimeCalibration` | `useLocalTimeCalibration.ts` | 本地时间校准 |
| `useStreamIntervalData` | `useStreamIntervalData.ts` | 直播轮播数据 |
| `useStorePopup` | `useStorePopup.ts` | 商城弹窗 |
| `useCourseId` | `useCourseId.ts` | 课程 ID |
| `useBtnWrapperHeight` | `useBtnWrapperHeight.ts` | 按钮高度 |
| `useWXPayMCHConfirm` | `useWXPayMCHConfirm.ts` | 微信商户转账确认 |

### 21.3 前端监控（useTrace）

**文件**：`hooks/S/useTrace.ts`

使用 `aegis-mp-sdk` 进行前端监控：

```typescript
import Aegis from 'aegis-mp-sdk';

traceInstance = new Aegis({
    id: '5GOjPie1Ym5ZJbJO0q',  // 上报 ID
    uin: '',                     // 用户唯一 ID
    reportApiSpeed: true,        // 接口测速
    spa: true,                   // SPA 页面跳转 PV 计算
    hostUrl: 'https://rumt-zh.com'
});

// 自定义异常上报
traceInstance.reportEvent({
    name: content,
    ext1: '自定义异常上报'
});
```

---

## 22. 工具函数

### 22.1 URL 工具（urlUtils.ts）

| 函数 | 说明 |
|------|------|
| `getSPlatformPrefix()` | 获取社群 API 前缀（动态路由） |
| `sPlatformUrl(url)` | 社群 API URL 包装 |
| `sPlatformUrlWithStoreToken(url)` | 跨体系 URL 包装（商城 Token） |
| `getDPPrefix()` | 获取 DP 服务前缀 |
| `getDPUrl(url)` | DP 服务 URL 包装 |
| `dpCosDomainfix()` | DP 域名前缀 |
| `getdpCosDomainfix(url)` | DP 域名 URL 包装 |
| `transformSgMinioSrc(fileSrc)` | MinIO 资源地址转换 |
| `getNewsImgUrl(imgUrl)` | 资讯页图片地址 |

### 22.2 事件总线（eventsbusUtils.ts）

```typescript
export const enum EventsBusKeys {
    ExportSuccess
}

// 新增事件
addEvent(eventKey, event)
// 触发事件
emitEvent(eventKey, ...args)
// 移除事件
removeEvent(eventKey)
// 清空事件
clearEvent()
```

### 22.3 商城工具（storeUtils.ts）

| 函数 | 说明 |
|------|------|
| `_debounce(func, delay)` | 防抖 |
| `saleComputedSum(sale)` | 销量显示（10+~10000+） |
| `duplicateNewCopy(data)` | 深拷贝 |
| `filterSkuMin(list)` | 过滤最低价格 |
| `contrastMinPriceSku(list)` | 对比活动价格最低 SKU |
| `filterSkuMinIntegral(list)` | 过滤最低积分 |
| `genSaleCount(list)` | 已售/已兑换数量 |
| `getProductDisplayName(item)` | 商品显示名称 |
| `convertIntegralType(type)` | 积分类型转换 |

---

## 23. 区域登录限制

### 23.1 限制逻辑

**文件**：`utils/S/memberLoginBanUtils.ts`

基于用户 IP 的区域登录限制，支持按省份/城市配置限制规则：

```typescript
interface BanConfigInterface {
    enable: boolean,       // 是否开启限制
    pL: Array<{            // 省份限制
        n: string,         // 省份名
        idL: string[],     // 经销商 ID 列表
        mgrIdL?: string[], // 客服 ID 列表
        memberIdL?: string[], // 会员 ID 列表
    }>,
    cL: Array<{...}],      // 城市限制（同上）
    eI: boolean,           // 是否忽略已注册用户
    reverse?: boolean,     // 是否功能反转（白名单变黑名单）
    allowSignup?: boolean, // 是否允许限制区域新会员注册
}
```

### 23.2 判断流程

```
checkMemberLoginBan(userInfo, ipInfo)
├── 获取 BanConfig（缓存或接口）
├── 检查 enable 是否开启
├── 检查用户角色 == Member
├── 检查是否公海会员（groupMgrId == '1000'）
├── 检查是否在白名单路径
├── 省份判断
│   ├── 正向模式：不在白名单 → 限制
│   └── 反转模式：在黑名单 → 限制
├── 城市判断（同上）
└── 返回是否被限制
```

### 23.3 IP 信息获取

```typescript
export function getUserIpInfo() {
    return JRequest.get({
        url: sPlatformUrl(SystemApi.getUserIpInfo),  // 百度 IP 接口
        requestConfig: {
            withToken: false,
            isReturnRawResponse: true,
            skipInterceptors: true
        }
    });
}
```

返回省/市/区/经纬度等地理信息。

---

## 24. 环境检测

### 24.1 环境判断函数

**文件**：`utils/S/envUtils.ts`

| 函数 | 说明 | 判断方式 |
|------|------|---------|
| `isProdEnv()` | 生产环境 | `import.meta.env.PROD` |
| `isTestEnv()` | 测试环境 | `PROD && VITE_SYS_ENV == 'TEST'` |
| `isDevEnv()` | 开发环境 | `import.meta.env.DEV` |
| `isQWEnv()` | 企微环境 | UA 包含 `wxwork` |
| `isQWMobileEnv()` | 企微移动端 | 企微 && 非桌面 |
| `isQWDesktopEnv()` | 企微桌面端 | 企微 && 桌面 |
| `isWXEnv()` | 微信环境 | 非企微 && UA 包含 `MicroMessenger` |
| `isWXDesktopEnv()` | 微信桌面端 | 微信 && 包含 `WindowsWechat` |
| `isLoginQWEnv()` | 企微登录环境 | `officialState.corpId && agentId` |
| `isIOSEnv()` | iOS 环境 | UA 匹配 |
| `isInFrame()` | iframe 嵌套 | `window.self !== window.top` |
| `isMobile()` | 移动端 | UA 匹配 |
| `getBrowserInfo(UA)` | 浏览器信息 | 解析 UA |

---

## 25. 关键枚举索引

### 25.1 角色（role.ts）

```typescript
RoleTypeEnum: Member(1) / Admin(2) / Dealer(3)
DealerAndGroupMgrStatusEnum: confirming(0) / confirmed(1) / rejected(2)
```

### 25.2 缓存键（cache.ts）

```typescript
Cache_Key: 30+ 缓存键（jw-root-* 前缀）
StorageType: LOCAL / SESSION
```

### 25.3 Store 名称（stores.ts）

```typescript
StoreName: User / Premission / System / AuthSettings / SCRM
```

### 25.4 DP 场景（dp.ts）

```typescript
DPScene: Course(1) / MemberSignup(2) / MgrSignup(3) / DealerSignup(4)
```

### 25.5 课程状态（Demo/type.ts）

```typescript
CourseStatusEnum: idle(-1) / success(0) / block(1) / noAuth(2) / 
    expriration(3) / linkFail(4) / notFound(5) / notMember(6) /
    courseNotStreaming(7) / groupMgrDeleted(8) / kickoff(9) /
    notAvaiable(10) / closeRegister(15) / notConfirm(11) /
    FECountDown(18) / FEExpriration(1001)

RoomStyleEnum: NotReady(-1) / course(1) / stream
IMServiceStatusEnum: isNotReady(0) / Ready(1)
```

### 25.6 积分枚举（points.ts）

```typescript
PointRuleTypeEnum: DAY / NEW_REGISTER / FIRST_WATCH / 
    EVERYDAY_COMPLETION / ANSWER_RIGHT / CONTINUOUS_ANSWER_RIGHT

PointSourceEnum: EXPIRED(0) / PAY_WITH_POINTS(1) / SHOPPING_RETURN(2) /
    SIGN_IN(3) / DAILY_VISITS(4) / VIEW_PRODUCTS(5) / SG_TASK(6) /
    SG_INCREASE(7) / SG_DECREASE(8) / SG_RED_PACKET(9) /
    STORE_INCREASE(11) / STORE_DECREASE(12)

PonitIOTypeEnum: Decrease(-1) / Increase(1)
```

### 25.7 评论枚举（comments.ts）

```typescript
CommentTypeEnum: 20+ 类型（comment/delete/block/kickOff/连麦/商品变动等）
CommentUserEnum: Streamer(100) / StreamMgr(200)
```

### 25.8 视频进度枚举（stream.ts）

```typescript
VideoProcessPlayFlagEnum: init(0) / finished(1) / ongoing(2)
CourseSignInTypeEnum: successSignIn(1) / signInPopup(2)
```

### 25.9 系统变量枚举（systemVar.ts）

```typescript
SystemVarEnum: 100+ 系统配置变量（答题/注册/红包/商城/直播/会员/经销商/域名等）
```

---

## 附录

### A. 关键文件索引

| 文件 | 说明 |
|------|------|
| `hooks/S/useSgLogin.ts` | 社群登录核心流程 |
| `hooks/S/useExamDeatil.ts` | 课程详情核心 Hook（627 行） |
| `hooks/S/useTrace.ts` | Aegis 前端监控 |
| `stores/S/user.ts` | 社群用户 Store |
| `utils/S/urlUtils.ts` | API 前缀动态路由 |
| `utils/S/accountUtils.ts` | 登录后处理（afterLogin/miniAppLoginFn） |
| `utils/S/crypto.ts` | AES 加密/解密 |
| `utils/S/cache/config.ts` | 缓存配置（30+ 项） |
| `utils/S/memberLoginBanUtils.ts` | 区域登录限制 |
| `services/api/S/stream.ts` | 直播 API（最大，573 行） |
| `services/api/S/points.ts` | 积分系统 API |
| `services/api/S/dp.ts` | DP 经销商门户 API |
| `services/api/S/account.ts` | 账户/登录 API |
| `enum/S/systemVar.ts` | 系统变量枚举（100+ 项） |
| `enum/S/cache.ts` | 缓存键枚举（30+ 项） |
| `subPackages/S/Demo/index.vue` | 课程详情主页 |
| `subPackages/S/Demo/type.ts` | 课程类型定义 |
| `subPackages/S/WebView/index.vue` | WebView 混合登录 |
| `subPackages/S/WebView/Check.vue` | Token 验证页 |
| `subPackages/S/SignUp/index.vue` | 用户注册页 |
| `subPackages/S/RewardCenter/index.vue` | 奖励中心 |

### B. 环境变量

| 变量名 | 用途 |
|--------|------|
| `VITE_DEV_S_BASE_URL` | 开发环境社群 API |
| `VITE_PROD_S_BASE_URL` | 生产环境社群 API |
| `VITE_DP_URL` | DP 服务地址 |
| `VITE_DEV_S_PCIMG_URL` | 开发环境资讯图片 |
| `VITE_PROD_S_PCIMG_URL` | 生产环境资讯图片 |
| `VITE_CUSTTOMER_CS_DOMIAN_API` | 中台域名 API |
| `VITE_SYS_ENV` | 系统环境标记（TEST） |

### C. 业务流程总结

```
用户扫码
    ↓
App.vue onShow → 识别 sg_/QrLink_ 前缀
    ↓
useSgLogin.sgLogin(miniProgramState)
    ├── 解析 API 前缀（普通/DP）
    ├── 检查审核模式
    ├── 转换 actualState → 获取 officialState
    ├── 判断 mixLogin
    │   ├── 混合登录 → WebView/Check
    │   └── 直接登录 → miniAppLogin → afterLogin
    └── 跳转 Demo 课程页
    ↓
Demo 页面
    ├── useExamDetail.getExamDetail() → 获取课程详情
    ├── 判断课程状态（success/noAuth/notConfirm/...）
    ├── 判断课程风格（course/stream）
    ├── 视频播放 → postVideoProcess() 定时上报
    ├── 完播 → 解锁答题
    ├── 答题 → answerQuestions() → 返回红包/积分
    ├── 直播互动（评论/福袋/连麦/签到）
    └── 商品推送 → 跳转商城下单（社群订单）
    ↓
奖励领取
    ├── 红包 → wx.requestMerchantTransfer()
    └── 积分 → 积分商城消费
```
