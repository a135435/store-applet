# 初始化流程详解

> **文档类型**: 核心文档
> **适用场景**: 外部项目集成参考
> **最后更新**: 2026-04-02

---

## 一、初始化流程概览

### 1.1 完整初始化时序图

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    Exam/index.vue onMounted 初始化流程                       │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  步骤 1: 获取系统变量配置                                                     │
│  ─────────────────────────────────────────────────────────────────────────  │
│  • API: getExamSystemVar()                                                  │
│  • 内部调用: getSystemVarValueByList([SystemVarEnum...])                    │
│  • 作用: 获取答题次数限制、重置规则、时间间隔等配置                            │
│  • 必需: 是                                                                  │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  步骤 2: 设置答题配置                                                        │
│  ─────────────────────────────────────────────────────────────────────────  │
│  • setExamAnswerStatusVal('answerMaxCount', maxResetCount)                  │
│  • setExamAnswerStatusVal('isCanReset', canReset)                           │
│  • setExamRoomConfigVal('ongoingTimeSecond', random(30-60))                 │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  步骤 3: 获取课程 ID                                                         │
│  ─────────────────────────────────────────────────────────────────────────  │
│  • 调用: getCourseId()                                                      │
│  • 逻辑:                                                                     │
│    1. 解析 URL 参数 (location.search)                                        │
│    2. 如果有 desc 参数，调用 getUrlParamsByDesc 解密                         │
│    3. 返回 state 参数作为 courseId                                           │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  步骤 4: 获取课程详情 (核心步骤) ⭐                                            │
│  ─────────────────────────────────────────────────────────────────────────  │
│  • 调用: getExamDetail({ id: courseId })                                    │
│  • 内部流程:                                                                 │
│    1. 根据角色选择 API                                                       │
│       - Admin/Dealer → getCourseDetailById                                  │
│       - Member → getLiveDetail / getWebCourseDetail                         │
│    2. 时间校准 calcDiff(timestamp)                                          │
│    3. 条件刷新用户信息 refreshUserInfo()                                     │
│    4. 获取观看时长 getWatchSeconds()                                         │
│    5. 检查链接有效期                                                         │
│    6. 填充 courseDetailReactive 和 examRoomConfigReactive                   │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  步骤 5: 初始化倒计时状态                                                    │
│  ─────────────────────────────────────────────────────────────────────────  │
│  • 调用: initCountDownStatus()                                              │
│  • 作用: 初始化外链考试倒计时                                                 │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  步骤 6: 启动课程结束检查定时器                                              │
│  ─────────────────────────────────────────────────────────────────────────  │
│  • 条件: !allowAnswerAfterPlayEndTime                                       │
│  • 调用: startCheckCourseEndTimer()                                         │
│  • 间隔: 1000ms                                                              │
│  • 作用: 检查课程是否已结束                                                   │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  步骤 7: 设置观看进度缓存                                                    │
│  ─────────────────────────────────────────────────────────────────────────  │
│  • 条件判断: roomStyle == stream && !isStreamCycleMode                      │
│  • 是: streamProcessSecStorage.set(watchSec, videoCode)                     │
│  • 否: streamProcessSecStorage.set(0, videoCode)                            │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  步骤 8: 检查完播状态 (条件执行)                                              │
│  ─────────────────────────────────────────────────────────────────────────  │
│  • 条件: isCanAnswerWhenCompleted == true                                   │
│  • 计算完播时间: duration * (periodPercent / 100)                           │
│  • 如果已完播:                                                               │
│    - examAnswerStatusReactive.isMediaEnd = true                             │
│    - examAnswerStatusReactive.isCanAnswer = true                            │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  步骤 9: 初始化评论系统 (微信环境)                                            │
│  ─────────────────────────────────────────────────────────────────────────  │
│  • 条件: isWXEnv() == true                                                  │
│  • 调用: createCommentEvent()                                               │
│  • 作用: 初始化腾讯 IM 评论系统                                               │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  步骤 10: 设置微信分享 (watch 监听)                                           │
│  ─────────────────────────────────────────────────────────────────────────  │
│  • 触发条件: isInitRef && (status == success || type != Member)             │
│  • 调用: setWXCustomizeShareInfo({ title, desc, link, imgUrl })             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 二、详细步骤说明

### 步骤 1: 获取系统变量配置

**源码位置**: `src/views/Exam/hooks/useExamSystemVar.ts`

**调用时机**: onMounted 第一行

**API 定义**:
```typescript
// 调用方式
await getExamSystemVar()

// 内部实现
async function getExamSystemVar() {
  const [
    maxCountResp,
    isCanRestResp,
    ongoingUpdateTimeMinResp,
    ongoingUpdateTimeMaxResp,
    isCanAnswerWhenCompletedResp,
    // ... 更多系统变量
  ] = await getSystemVarValueByList([
    SystemVarEnum.ErrorAnswerMaxCount,
    SystemVarEnum.IsCanExamResetByMaxTime,
    SystemVarEnum.ongoingUpdateTimeMin,
    SystemVarEnum.ongoingUpdateTimeMax,
    SystemVarEnum.isCanAnswerWhenCompleted,
    // ...
  ])

  examSystemVarReactive.maxResetCount = Number(maxCountResp.value)
  examSystemVarReactive.canReset = isCanRestResp.value === 'true'
  examSystemVarReactive.ongoingUpdateTimeMin = Number(ongoingUpdateTimeMinResp.value)
  examSystemVarReactive.ongoingUpdateTimeMax = Number(ongoingUpdateTimeMaxResp.value)
  // ...
}
```

**获取的系统变量列表**:

| 变量名 | 说明 | 示例值 |
|--------|------|--------|
| ErrorAnswerMaxCount | 答错最大次数 | 3 |
| IsCanExamResetByMaxTime | 是否可重置 | true |
| ongoingUpdateTimeMin | 进度上报最小间隔(秒) | 30 |
| ongoingUpdateTimeMax | 进度上报最大间隔(秒) | 60 |
| isCanAnswerWhenCompleted | 完播后是否可答题 | true |
| isShowExamMgrInfo | 是否显示客服信息 | true |
| allowAnswerAfterPlayEndTime | 播放结束后是否允许答题 | false |

---

### 步骤 2: 获取课程 ID

**源码位置**: `src/views/Exam/hooks/useCourseId.ts`

**调用方式**:
```typescript
const courseId = await getCourseId()
```

**内部逻辑**:
```typescript
async function getCourseId(): Promise<string> {
  // 1. 解析 URL 参数
  let params = parseUrlParams(location.search)

  // 2. 如果有 desc 加密参数
  if (params.desc) {
    // 2.1 先尝试从缓存获取
    const descCache = getDescCacheByKey(params.desc as string)
    if (descCache && descCache.state) {
      return descCache.state
    }

    // 2.2 调用接口解密
    const res = await getUrlParamsByDesc(params.desc as string)
    params = { ...params, ...res }
  }

  // 3. 返回 state 参数
  return params.state as string
}
```

**URL 参数示例**:
```
正常链接: https://example.com/exam?state=course123
加密链接: https://example.com/exam?desc=encryptedString
```

---

### 步骤 3: 获取课程详情 (核心) ⭐

**源码位置**: `src/views/Exam/hooks/useExamDeatil.ts`

**这是最核心的初始化步骤，包含多个子流程**:

#### 3.1 API 选择逻辑

```typescript
async function getExamDetail(params: UseExamDetailParams) {
  let resp

  // 根据角色选择 API
  if (params.detailType == RoleTypeEnum.Admin ||
      params.detailType == RoleTypeEnum.Dealer) {
    // 管理端接口
    resp = await getCourseDetailById(params.id)
  } else {
    // 会员端接口
    if (location.href.indexOf('/cloudStream') == -1) {
      if (!isMobileBrowserEnvRef.value) {
        // 非移动端浏览器
        rawData = await getLiveDetail(params.id)
      } else {
        // 移动端浏览器
        rawData = await getWebCourseDetail(params.id)
      }
    } else {
      // 云直播
      rawData = await getCloudLiveDetail(params.id)
    }
    resp = rawData.data
  }
}
```

#### 3.2 时间校准

```typescript
// 使用服务器时间戳校准
calcDiff(Number(rawData.timestamp))

// 校准函数实现
function calcDiff(serverTimestamp: number) {
  const localTimestamp = Date.now()
  timeDiffRef.value = serverTimestamp * 1000 - localTimestamp
}

// 获取校准后时间
function getDateAfterCalibration(): Date {
  return new Date(Date.now() + timeDiffRef.value)
}
```

#### 3.3 用户信息刷新 (条件触发)

```typescript
// 触发条件 1: 无权限且用户状态正常
if (resp.status == CourseStatusEnum.noAuth &&
    userStore.userInfo.status == 1 &&
    userStore.userInfo.type == RoleTypeEnum.Member) {
  const _newUserInfo = await refreshUserInfo()
  userStore.setUserInfo(_newUserInfo)
}

// 触发条件 2: 新会员
if ((!userStore.userInfo.groupMgrId ||
     userStore.userInfo.groupMgrId == 1000) &&
    userStore.userInfo.type == RoleTypeEnum.Member) {
  courseDetailReactive.isNewMember = true
  const _newUserInfo = await refreshUserInfo()
  userStore.setUserInfo(_newUserInfo)
}
```

#### 3.4 获取观看时长

```typescript
if (userStore.userInfo.type == RoleTypeEnum.Member) {
  try {
    const resp = await getWatchSeconds({
      createBy: examRoomConfigReactive.userId,
      courseId: courseDetailReactive.id
    })
    courseDetailReactive.watchSec = Number(resp)
  } catch (e) {
    courseDetailReactive.watchSec = 0
  }
}
```

#### 3.5 检查链接有效期

```typescript
if (resp.linkExpireDate && courseDetailReactive.status == CourseStatusEnum.success) {
  const linkExpireTimestamp = dayjs(resp.linkExpireDate).valueOf()

  if (getDateAfterCalibration().valueOf() > linkExpireTimestamp) {
    if (isCanEnterCourseWhenExpired) {
      // 允许过期后进入，但检查是否观看过
      const isWatched = isWatchedStorage.get(courseDetailReactive.id)
      if (!isWatched && !courseDetailReactive.watchSec) {
        courseDetailReactive.status = CourseStatusEnum.FEExpriration
      }
    } else {
      throw new Error('链接已过期，请联系群管')
    }
  }
}
```

---

### 步骤 4: 启动课程结束检查定时器

**源码位置**: `src/views/Exam/hooks/useExamDeatil.ts`

```typescript
function startCheckCourseEndTimer() {
  stopCheckCourseEndTimer()
  _checkTimer = setInterval(() => {
    courseDetailReactive.isCourseEnd = checkCourseEnd()
  }, 1000)
}

function checkCourseEnd(): boolean {
  const nowTimestamp = getDateAfterCalibration().getTime()
  const endTimestamp = new Date(courseDetailReactive.playEndTime).getTime()
  const isEnded = nowTimestamp > endTimestamp

  if (isEnded) {
    stopCheckCourseEndTimer()
  }

  return isEnded
}
```

---

## 三、初始化代码示例

### 完整初始化代码

```typescript
// src/views/Exam/index.vue

import { onMounted, onBeforeUnmount } from 'vue'

onMounted(async () => {
  try {
    // 1. 获取系统变量配置
    await getExamSystemVar()

    // 2. 设置答题配置
    setExamAnswerStatusVal('answerMaxCount', examSystemVarReactive.maxResetCount)
    setExamAnswerStatusVal('isCanReset', examSystemVarReactive.canReset)
    setExamRoomConfigVal('ongoingTimeSecond',
      getRandomValByRange(
        examSystemVarReactive.ongoingUpdateTimeMin,
        examSystemVarReactive.ongoingUpdateTimeMax
      )
    )

    // 3. 获取课程 ID
    const courseId = await getCourseId()

    // 4. 获取课程详情
    await getExamDetail({ id: courseId })

    // 5. 初始化倒计时
    initCountDownStatus()

    // 6. 启动课程结束检查
    if (!examSystemVarReactive.allowAnswerAfterPlayEndTime) {
      startCheckCourseEndTimer()
    }

    // 7. 设置观看进度缓存
    if (examRoomConfigReactive.roomStyle == RoomStyleEnum.stream &&
        !examRoomConfigReactive.isStreamCycleMode) {
      streamProcessSecStorage.set(
        courseDetailReactive.watchSec,
        courseDetailReactive.videoCode
      )
    } else {
      streamProcessSecStorage.set(0, courseDetailReactive.videoCode)
    }

    // 8. 初始化评论系统 (微信环境)
    if (isWXEnv()) {
      createCommentEvent()
    }

    // 9. 标记初始化完成
    isCanShowExamDetailRef.value = true

  } catch (e) {
    console.error('初始化失败', e)
    await errorCache(e)
    router.replace(routesMap[RoutesName.Exception9004])
  }
})

onBeforeUnmount(async () => {
  // 清理资源
  stopCheckCourseEndTimer()

  // 退出直播间
  if (courseDetailReactive.playType === 1) {
    try {
      await enterOrExitLive(courseDetailReactive.courseTplId, 0)
    } catch (e) {}
  }
})
```

---

## 四、初始化流程检查清单

### 必需步骤检查

- [ ] 系统变量配置获取成功
- [ ] 课程 ID 解析正确
- [ ] 课程详情获取成功
- [ ] 时间校准完成
- [ ] 用户信息已刷新（如需要）
- [ ] 观看时长已获取
- [ ] 链接有效期已检查
- [ ] 课程结束定时器已启动
- [ ] 观看进度缓存已设置
- [ ] 评论系统已初始化（微信环境）

### 常见问题排查

| 问题 | 可能原因 | 解决方案 |
|------|---------|---------|
| 系统变量获取失败 | 网络异常、接口超时 | 检查网络、重试 |
| 课程 ID 为空 | URL 参数缺失 | 检查 URL 格式 |
| 课程详情获取失败 | 权限不足、课程不存在 | 检查用户权限 |
| 时间校准异常 | 服务器时间异常 | 检查服务器时间 |
| 链接过期 | 超过有效期 | 联系群管获取新链接 |

---

## 五、相关文档

- [API 接口参考](./init-02-api.md)
- [权限控制体系](./init-03-permission.md)
- [数据处理与状态管理](./init-04-data.md)
- [代码示例集合](./init-05-examples.md)
