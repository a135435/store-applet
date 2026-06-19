# Check.vue 失败重试功能 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 为登录状态检查组件 Check.vue 添加失败时的"点击重试"交互，提升用户体验。

**Architecture:** 通过引入 `isLoading` 和 `hasError` 状态变量，实现条件渲染：加载中显示 `van-loading`，失败时切换为全屏错误页（错误图标+文案+重试按钮）。重试逻辑通过重新触发 `onLoad(options)` 实现，并添加防抖保护防止重复请求。

**Tech Stack:** Vue 3 Composition API + uview-plus/vant 组件 + UniApp 生命周期

---

## Task 1: 添加状态管理与类型定义

**Files:**
- Modify: `src/subPackages/S/WebView/Check.vue:12-68` (script setup 部分)

**Step 1: 新增响应式状态变量**

在 `errorInfoRef` 声明后添加：

```typescript
// 加载状态：true=加载中，false=已完成（成功或失败）
const isLoading = ref(true)

// 错误状态：true=显示错误页，false=正常流程
const hasError = ref(false)

// 缓存 options 参数，用于重试
let cachedOptions: any = null
```

**Step 2: 创建统一错误处理函数**

在状态变量后添加：

```typescript
/**
 * 设置加载中状态
 */
function setLoading(stepText?: string) {
  isLoading.value = true
  hasError.value = false
  if (stepText) {
    errorInfoRef.value = stepText
  }
}

/**
 * 设置错误状态（自动停止 loading）
 * @param errorMsg 错误信息文本
 */
function setError(errorMsg: string) {
  isLoading.value = false
  hasError.value = true
  errorInfoRef.value = errorMsg
}

/**
 * 重试函数：重新执行 onLoad 流程
 * 包含防抖保护（500ms 内不允许多次点击）
 */
let lastRetryTime = 0
const RETRY_DEBOUNCE_MS = 500

async function handleRetry() {
  // 防抖检查
  const now = Date.now()
  if (now - lastRetryTime < RETRY_DEBOUNCE_MS) {
    return
  }
  lastRetryTime = now

  // 如果没有缓存的 options，提示用户刷新小程序
  if (!cachedOptions) {
    uni.showToast({
      title: '请关闭小程序后重新进入',
      icon: 'none',
      duration: 2000,
    })
    return
  }

  // 重置状态并重新执行 onLoad 逻辑
  setLoading(LoginStep.INIT)
  await executeOnLoad(cachedOptions)
}
```

---

## Task 2: 重构 onLoad 为可调用函数

**Files:**
- Modify: `src/subPackages/S/WebView/Check.vue:77-489` (onLoad 部分)

**Step 1: 提取 onLoad 核心逻辑为独立函数**

将现有 `onLoad(async (options) => { ... })` 的内部逻辑提取为 `executeOnLoad` 函数：

```typescript
/**
 * 执行登录检查流程的核心逻辑
 * 从 onLoad 提取出来，支持重试调用
 */
async function executeOnLoad(options: any) {
  console.log('Check.vue executeOnLoad', options)
  
  // 缓存 options 用于重试
  cachedOptions = options
  
  errorInfoRef.value = LoginStep.PARSE_PARAM
  
  try {
    // ========== 分支 1: 通过分享链接进入（带 state 参数）==========
    if (options.state) {
      try {
        await sgLogin(options.state);
      } catch(e) {
        setError(extractErrorMsg(e));
        isShowCourseDetailRef.value = false;
      }
      if (!isShowCourseDetailRef.value) {
        return  // 终止执行，显示错误页
      }
    }
    
    // ========== 分支 2: 通过扫码/小程序码进入（带 scene 参数）==========
    else if (options.scene) {
      if (options.scene.substring(0, 3) == "sg_" || options.scene.startsWith('QrLink_')) {
        try {
          await sgLogin(options.scene);
        } catch(e) {
          setError(extractErrorMsg(e));
          isShowCourseDetailRef.value = false;
        }
        if (!isShowCourseDetailRef.value) {
          return
        }
      }
    }

    const code = codeStorage.get()
    const authStorage = createCacheStorage(SCacheConfig.Token);
    const _token = authStorage.get("value");
    const _wxappid = authStorage.get("wxappId");
    
    console.log(userStore,'userStore')
    
    // ========== 分支 3: 已有 token 且匹配当前公众号 ==========
    if (_token && _wxappid == userStore.officialState.appId) {
      try {
        if (isShowCourseDetailRef.value) {
          if (options.userColumn === 'true') {
            await switchTab({ url: RouteName.User });
          } else {
            await handleAfterLogin()
          }
          return
        }

        errorInfoRef.value = LoginStep.REFRESH_USER_INFO
        const resp = await refreshUserInfo()
        await afterLogin(resp)
        
        if (options.userColumn === 'true') {
          await switchTab({ url: RouteName.User });
        } else {
          await handleAfterLogin()
        }
        return
      } catch (e) {
        console.log(e)
        
        codeStorage.remove()
        authStorage.remove()
        
        errorInfoRef.value = LoginStep.CHECK_MALL_AUTH
        const result = await Promise.race([
          getIsOpenMallAuth(),
          new Promise<{ value: string }>((resolve) => setTimeout(() => resolve({ value: 'false' }), 10000))
        ]);
        
        if (result.value === 'false' || !result.value) {
          redirectTo({ url: RouteName.SWebView });
        } else {
          isShowCourseDetailRef.value = false
          try {
            await sgLogin(userStore.miniProgramState);
            
            if (options.userColumn === 'true') {
              await switchTab({ url: RouteName.User });
              return
            } else {
              await handleAfterLogin()
              return
            }
          } catch(e) {
            setError(extractErrorMsg(e));
          }
        }
      }
    }
    
    // ========== 分支 4 & 5: 无 token 或 token 不匹配 ==========
    else {
      if (code) {
        try {
          errorInfoRef.value = LoginStep.WX_USER_INFO
          
          const loginParams = {
            type: 'wx',
            appId: userStore.officialState.appId,
            code: code,
          }
          
          if(userStore.officialState.scene == DPScene.Course){
            loginParams.stateType = 'course'
            loginParams['state'] = userStore.officialState.state
          }
          else if(userStore.officialState.scene == DPScene.MemberSignup){
            loginParams.stateType = 'link'
            loginParams['state'] = userStore.officialState.state
          }
          else if(userStore.officialState.scene == DPScene.DealerSignup || userStore.officialState.scene == DPScene.MgrSignup){
            loginParams.stateType = 'notVerify'
          }
          
          await randomSleep(100, 150)
          const resp = await getWXUserInfo(loginParams)
          await randomSleep(100, 150)
          await afterLogin(resp)
          
          if (options.userColumn === 'true') {
            await switchTab({ url: RouteName.User });
          } else {
            await handleAfterLogin()
          }
        } catch (e) {
          codeStorage.remove()
          uni.showToast({
            title: `err: ${extractErrorMsg(e)}`,
            icon: "none",
          });
          console.log(e, "登录失败");
          setError(`登录异常，请刷新小程序重试: ${extractErrorMsg(e)}`);
        }
      } else {
        errorInfoRef.value = LoginStep.CHECK_MALL_AUTH
        const result = await Promise.race([
          getIsOpenMallAuth(),
          new Promise<{ value: string }>((resolve) => setTimeout(() => resolve({ value: 'false' }), 10000))
        ]);
        
        if (result.value === 'false' || !result.value) {
          redirectTo({ url: RouteName.SWebView });
        } else {
          isShowCourseDetailRef.value = false
          try {
            await sgLogin(userStore.miniProgramState);
            
            if (options.userColumn === 'true') {
              await switchTab({ url: RouteName.User });
              return
            } else {
              await handleAfterLogin()
              return
            }
          } catch(e) {
            setError(extractErrorMsg(e));
          }
        }
      }
    }
    
    // ========== 兜底逻辑 ==========
    const terminalStates = ['加载异常请点击右上角...重新进入小程序']
    const loadingKeywords = ['正在', '获取', '检查', '登录', '同步', '更新', '刷新', '跳转', '访问']
    const isTerminalState = terminalStates.some(s => errorInfoRef.value?.includes(s))
    const isLoadingState = loadingKeywords.some(kw => errorInfoRef.value?.includes(kw))
    
    if (!isTerminalState && (errorInfoRef.value === LoginStep.INIT || isLoadingState)) {
      // 清除所有缓存（保持原有逻辑）
      userStore.clearLoginStatus()
      
      const officialStateStorage = createCacheStorage(SCacheConfig.State)
      const courseStateStorage = createCacheStorage(SCacheConfig.CourseState)
      const miniProgramStateStorage = createCacheStorage(SCacheConfig.MiniProgramState)
      officialStateStorage.remove()
      courseStateStorage.remove()
      miniProgramStateStorage.remove()
      
      storeUserInfo.$reset()
      const mallTokenStorage = createCacheStorage(MallCacheConfig.Token)
      const mallUserInfoStorage = createCacheStorage(MallCacheConfig.UserInfo)
      const unionIdStorage = createCacheStorage(MallCacheConfig.UnionId)
      const openIdStorage = createCacheStorage(MallCacheConfig.OpenId)
      const isPaidMemberStorage = createCacheStorage(MallCacheConfig.isPaidMember)
      mallTokenStorage.remove()
      mallUserInfoStorage.remove()
      unionIdStorage.remove()
      openIdStorage.remove()
      isPaidMemberStorage.remove()
      
      codeStorage.remove()
      authStorage.remove()
      
      setError('加载异常请点击重试')
    }
  } catch (e) {
    console.error('onLoad 未捕获异常:', e);
    setError(`加载异常: ${extractErrorMsg(e)}`);
  }
}
```

**Step 2: 替换原有 onLoad 为调用入口**

```typescript
// 生命周期入口：仅做初始化调用
onLoad(async (options) => {
  setLoading(LoginStep.INIT)
  await executeOnLoad(options)
})
```

---

## Task 3: 更新模板 - 条件渲染 Loading / Error 页面

**Files:**
- Modify: `src/subPackages/S/WebView/Check.vue:1-10` (template 部分)

**Step 1: 替换现有模板为条件渲染版本**

```vue
<template>
  <View class="onboarding-wrapper" :style="{ background: `#fff` }">
    <!-- 加载中状态 -->
    <van-loading v-if="isLoading && !hasError" vertical>
      <p style="word-break: break-all;">{{ errorInfoRef }}</p>
    </van-loading>

    <!-- 错误状态：显示重试按钮 -->
    <view v-else-if="hasError" class="error-container">
      <view class="error-icon">
        <van-icon name="warning-o" size="80rpx" color="#FF9500" />
      </view>
      <p class="error-message">{{ errorInfoRef }}</p>
      <van-button 
        type="primary" 
        round 
        block 
        class="retry-button"
        @click="handleRetry"
      >
        🔄 重新加载
      </van-button>
    </view>

    <!-- 默认兜底（理论上不会走到） -->
    <van-loading v-else vertical>
      <p style="word-break: break-all;">{{ errorInfoRef }}</p>
    </van-loading>
  </View>
</template>
```

---

## Task 4: 添加错误页面样式

**Files:**
- Modify: `src/subPackages/S/WebView/Check.vue:492-516` (style 部分)

**Step 1: 在 .onboarding-wrapper 后追加错误页样式**

```scss
.error-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60rpx 40rpx;
  width: 100%;

  .error-icon {
    margin-bottom: 32rpx;
    opacity: 0.8;
  }

  .error-message {
    font-size: 28rpx;
    color: #666666;
    text-align: center;
    line-height: 1.6;
    margin-bottom: 48rpx;
    word-break: break-all;
    max-width: 600rpx;
  }

  .retry-button {
    width: 400rpx !important;
    height: 88rpx !important;
    font-size: 32rpx !important;
  }
}
```

---

## Task 5: 验证与测试

**Step 1: 本地开发验证**

运行命令启动微信小程序开发模式：
```bash
pnpm dev:mp-weixin
```

**Step 2: 测试场景清单**

| 场景 | 操作步骤 | 预期结果 |
|------|---------|---------|
| **正常流程** | 正常打开 Check 页面 | 显示 van-loading → 自动跳转 |
| **网络断开** | 断网后打开页面 | 显示错误图标 + 错误文案 + "重新加载"按钮 |
| **点击重试** | 点击"重新加载"按钮 | 按钮变灰（防抖）→ 重新执行 onLoad |
| **快速连击** | 快速连续点击重试 | 仅执行第一次，后续被防抖拦截 |
| **Token 过期** | 使用过期 token 打开 | 显示错误 → 可重试 |

**Step 3: 边界情况验证**

- ✅ `cachedOptions` 为 null 时的重试（应提示"请关闭小程序后重新进入"）
- ✅ 所有 catch 分支都正确调用 `setError()` 而非直接赋值 `errorInfoRef`
- ✅ 兜底逻辑正确设置错误状态
- ✅ 成功跳转时不残留 hasError=true 状态（因为会离开当前页面）

---

## 实施要点总结

### 核心改动点

1. **新增 4 个变量/函数**：`isLoading`, `hasError`, `cachedOptions`, `handleRetry()`
2. **新增 1 个工具函数**：`setLoading()`, `setError()`
3. **重构 1 个函数**：`onLoad()` → `executeOnLoad()` + 简化版 `onLoad()`
4. **替换 1 个模板**：单一 van-loading → 条件渲染（loading/error 两态）
5. **新增 1 组样式**：`.error-container` 及其子元素

### 关键设计决策

- **为什么用 `hasError` 而非判断 `errorInfoRef` 内容？**  
  因为原代码中 `errorInfoRef` 在加载过程中也会显示中间态文字（如"正在获取..."），无法通过内容区分是否为最终错误状态。

- **为什么提取 `executeOnLoad` 函数？**  
  为了让重试逻辑能复用完整的 onLoad 流程，避免代码重复。

- **为什么选择 500ms 防抖而非禁用按钮？**  
  用户体验更好：视觉上按钮仍可点击，但实际逻辑被节流控制。

### 向后兼容性

✅ 不影响任何外部组件引用（Check.vue 是页面级组件，无 props/emits 变更）  
✅ 不改变现有的登录流程逻辑（纯提取+包装）  
✅ 不引入新的依赖项（复用已有的 vant 组件）

---

## 下一步行动

**计划已保存到 `docs/plans/2026-06-19-check-retry-feature.md`**

两种执行方式可选：

1. **Subagent-Driven (当前会话)** - 我逐任务分派 subagent 执行，每个任务完成后 review，快速迭代
2. **Parallel Session (独立会话)** - 开启新会话使用 executing-plans 批量执行，带检查点

**请选择执行方式？**
