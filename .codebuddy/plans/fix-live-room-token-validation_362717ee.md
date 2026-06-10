---
name: fix-live-room-token-validation
overview: 修复直播间入口 Token 有效性校验缺失问题：sgLogin() 只检查 Token 存在性不验证有效性，导致过期 Token 直接放行进入直播间
todos:
  - id: fix-sglogin-token-validation
    content: 修复 useJTLiveLogin.ts 中 sgLogin() 函数的 Token 有效性校验：将 existence 判断升级为 refreshUserInfo API 验证
    status: completed
---

## 产品概述

修复直播间入口 Token 有效性校验缺陷，确保用户在获取到**有效**社群 Token 后才能进入直播间，杜绝"带着过期 Token 进入直播间导致 API 401"的问题。

## 核心问题（已确认的根因）

`useJTLiveLogin.ts` 中 `sgLogin()` 函数（第 500-514 行）存在致命缺陷：它仅检查本地缓存的社群 Token 是否非空（existence），而不调用任何 API 验证该 Token 是否仍然有效。当缓存中的 Token 已过期时：

1. `sgLogin()` 看到 `_token` 非空 → 直接设置 `isShowCourseDetailRef = true` 并返回
2. `check/index.vue` 第 66 行检测到 `isShowCourseDetailRef === true` → 跳过 `ensureCommunityToken()`
3. 用户带着过期 Token 进入直播间 → WatchReporter 等所有 S 平台 API 调用返回 401/1001/2002

## 修复范围

- **主修复**：`src/subPackages/JTLive/hooks/useJTLiveLogin.ts` 的 `sgLogin()` 函数 —— 将 existence 快捷判断替换为 `refreshUserInfo()` API 验证
- **影响文件**：仅此一个函数，不涉及其他文件的逻辑变更

## 技术栈

- UniApp + Vue 3 + TypeScript + Pinia（微信小程序）
- 现有依赖：`refreshUserInfo`（S 平台 API）、`afterLogin`（账号工具）、`createCacheStorage`（缓存工具）

## 实现方案

### 策略：在 `sgLogin()` 内部将 existence 检查升级为 active validation

**核心思路**：复用 `ensureCommunityToken()` 路径 1 中已有的 `refreshUserInfo()` 验证模式。将 `sgLogin()` 的快捷判断从"检查 Token 存在性"升级为"调用 refreshUserInfo 验证 Token 有效性"，验证失败则降级到商城 Token 换取路径。

### 修改前后对比

**修改前（有问题）**：

```
sgLogin():
  resolveShortLinkState()
  if (_token 存在 && userStore.token && userStore.userInfo)  ← 只看存不存在
    → isShowCourseDetailRef = true, return   ← 过期 Token 也放行！
  else  
    → loginWithMallToken()
```

**修改后（修复）**：

```
sgLogin():
  resolveShortLinkState()
  if (_token 存在 && wxappId 匹配)
    → 尝试 refreshUserInfo()              ← 调用 API 验证有效性
    → 成功: afterLogin(), isShowCourseDetailRef = true, return  ← 真的有效 Token
    → 失败: 清除缓存, 继续走下面的 loginWithMallToken()       ← 过期则重新获取
  else
    → 直接走 loginWithMallToken()
  isShowCourseDetailRef = true
```

### 关键设计决策

1. **为什么不在 sgLogin 里直接调用 ensureCommunityToken？**

- `sgLogin` 是短链登录入口，职责是"解析短链 + 确保 Token"。直接调用 `ensureCommunityToken` 会导致 `check/index.vue` 主流程中 Step 2 冗余执行。
- 更简洁的做法是让 `sgLogin` 自身具备 Token 验证能力——验证通过则标记完成，验证失败则内部降级。

2. **为什么不改 check/index.vue 去掉跳过逻辑？**

- 当前架构下 `isShowCourseDetailRef` 同时控制"是否需要跳转到补充信息页面"。去掉跳过逻辑会影响默认头像用户的补充信息流程。
- 最小改动原则：只修 `sgLogin` 内部的判断逻辑，不动外层流程。

3. **性能影响？**

- 正常场景（Token 有效）：多一次 `refreshUserInfo` API 调用。但这是进入直播间的必要代价——与其进去后所有 API 都 401，不如入口处多一次验证。
- 异常场景（Token 过期）：之前是静默放行后到处 401；现在是在入口处就自动重试获取新 Token，用户体验更好。

## 实现细节

### 修改文件

```
src/subPackages/JTLive/hooks/useJTLiveLogin.ts  [MODIFY]
  └─ sgLogin() 函数 (第500-514行): 重写 Token 有效性判断逻辑
```

### 具体代码变更

在 `sgLogin()` 函数中：

1. 读取 `_token` 和 `_wxappid`（已有）
2. 将条件从 `_token && userStore.token && userStore.userInfo` 改为 `_token && _wxappid === userStore.officialState.appId`
3. 条件成立时，用 try/catch 包裹 `refreshUserInfo()` + `afterLogin()`
4. 成功 → 设置标志位并 return（与原行为一致）
5. 失败 → 清除 code/token 缓存，**不 return**，继续往下走 `loginWithMallToken()`

### 兼容性保证

- 不改变函数签名和导出接口
- 不改变 `check/index.vue` 的任何代码
- 不改变 `handleAfterLogin()`、`ensureCommunityToken()` 等其他函数的行为
- Aegis 埋点（上一轮添加的）不受影响，仍可正常工作