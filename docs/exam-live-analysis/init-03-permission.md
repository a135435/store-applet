# 权限控制体系

> **文档类型**: 核心文档
> **适用场景**: 外部项目集成参考
> **最后更新**: 2026-04-02

---

## 一、权限体系概述

### 1.1 三层权限架构

```
┌─────────────────────────────────────────────────────────────────┐
│                      权限控制体系                                │
└─────────────────────────────────────────────────────────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          │                   │                   │
          ▼                   ▼                   ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│  第一层：课程访问权限  │ │  第二层：答题权限    │ │  第三层：管理端权限  │
│  CourseStatusEnum │ │  isCanAnswer     │ │  RoleTypeEnum   │
├─────────────────┤ ├─────────────────┤ ├─────────────────┤
│  14 种状态码      │ │  • 答题次数限制   │ │  • 会员         │
│  控制课程可见性   │ │  • 权限状态判断   │ │  • 管理员       │
│                  │ │  • 签到状态检查   │ │  • 经销商       │
└─────────────────┘ └─────────────────┘ └─────────────────┘
```

---

## 二、课程状态枚举 (CourseStatusEnum)

### 2.1 完整枚举定义

**源码位置**: `src/views/Exam/type.ts`

```typescript
export const enum CourseStatusEnum {
  /** 空闲/初始化状态 */
  idle = 0,

  /** 成功 - 有权限访问 */
  success = 1,

  /** 拉黑 */
  block = 2,

  /** 无权限 - 未绑定群管或无访问权限 */
  noAuth = 3,

  /** 待审核 */
  notConfirm = 4,

  /** 已过期 */
  expriration = 5,

  /** 非会员 */
  notMember = 6,

  /** 被踢出直播间 */
  kickoff = 7,

  /** 不在可见范围 */
  notAvaiable = 8,

  /** 注册通道关闭 */
  closeRegister = 9,

  /** 链接失效 */
  linkFail = 10,

  /** 群管被删除 */
  groupMgrDeleted = 11,

  /** 未开始（倒计时） */
  FECountDown = 12,

  /** 前端链接过期 */
  FEExpriration = 13,

  /** 课程未开播 */
  courseNotStreaming = 14
}
```

### 2.2 状态码处理流程

```typescript
// 权限验证主流程
function handleCourseStatus(status: CourseStatusEnum) {
  switch (status) {
    case CourseStatusEnum.success:
      // 正常访问
      isCanShowExamDetailRef.value = true
      break

    case CourseStatusEnum.FECountDown:
      // 未开始，显示倒计时
      showCountDownPopup()
      break

    case CourseStatusEnum.noAuth:
      // 无权限，显示联系客服
      showNoAuthPopup()
      break

    case CourseStatusEnum.block:
      // 被拉黑
      showBlockPopup()
      break

    case CourseStatusEnum.FEExpriration:
    case CourseStatusEnum.expriration:
      // 链接过期
      showExpiredPopup()
      break

    default:
      // 其他异常状态
      showExceptionPage()
  }
}
```

---

## 三、答题权限控制

### 3.1 答题权限判断逻辑

**源码位置**: `src/views/Exam/index.vue`

```typescript
// 计算属性：是否无答题权限
const isNoAuthComputed = computed(() => {
  return !isCanAnswerByAnswerCount(courseDetailReactive.answerCount)
      || !isCanAnswerByAuthStatus(courseDetailReactive.status)
      || !isCheckInAllSuccess
})

// 根据答题次数判断
function isCanAnswerByAnswerCount(count: number): boolean {
  // 如果可以重置，总是允许答题
  if (examAnswerStatusReactive.isCanReset) {
    return true
  }

  // 如果次数为 -1，不允许答题
  if (count === -1) {
    return false
  }

  // 检查是否超过最大次数
  return count < examAnswerStatusReactive.answerMaxCount
}

// 根据课程状态判断
function isCanAnswerByAuthStatus(status: CourseStatusEnum): boolean {
  const noAuthStatusList = [
    CourseStatusEnum.FEExpriration,
    CourseStatusEnum.block,
    CourseStatusEnum.noAuth,
    CourseStatusEnum.expriration,
    CourseStatusEnum.notMember,
    CourseStatusEnum.notConfirm
  ]

  return !noAuthStatusList.includes(status)
}
```

### 3.2 答题状态数据结构

```typescript
interface ExamAnswerStatus {
  /** 视频是否完播 */
  isMediaEnd: boolean

  /** 是否已经提交（含答错超次或正确） */
  isAlreadyAnswer: boolean

  /** 是否可以提交 */
  isCanAnswer: boolean

  /** 是否重复播放 */
  isRepeatPlay: boolean

  /** 答错超次后是否允许重置 */
  isCanReset: boolean

  /** 新会员奖励金额 */
  newMemberMoney: string

  /** 本次答题金额 */
  answerMoney: string

  /** 本轮答错最大次数 */
  answerMaxCount: number

  /** 视频初始化状态 -1=初始化, 1=成功, 2=已上传锚点 */
  isInit: number

  /** 客服是否被解除 */
  isGroupMgrDeleted: boolean

  /** 答题提交时间 */
  answerTimestamp?: number

  /** 初次播放时间 */
  videoPlayStartTime?: string
}
```

---

## 四、用户角色权限

### 4.1 角色枚举定义

**源码位置**: `src/enums/role.ts`

```typescript
export const enum RoleTypeEnum {
  /** 普通会员 */
  Member = 1,

  /** 管理员（客服） */
  Admin = 2,

  /** 经销商 */
  Dealer = 3
}
```

### 4.2 角色权限对照表

| 功能/权限 | 会员 (Member) | 管理员 (Admin) | 经销商 (Dealer) |
|----------|--------------|----------------|-----------------|
| 观看课程 | ✅ | ✅ | ✅ |
| 答题 | ✅ | ❌ | ❌ |
| 查看正确答案 | ❌ | ✅ | ✅ |
| 查看评论 | ✅ | ✅ | ✅ |
| 发送评论 | ✅ | ✅ | ✅ |
| 禁言用户 | ❌ | ✅ | ✅ |
| 踢出用户 | ❌ | ✅ | ✅ |
| 手机号验证 | ✅ | ❌ | ❌ |
| 进度上报 | ✅ | ❌ | ❌ |
| 领取红包 | ✅ | ❌ | ❌ |
| 参与抽奖 | ✅ | ❌ | ❌ |
| 购买商品 | ✅ | ❌ | ❌ |

### 4.3 角色判断代码

```typescript
// 根据角色选择 API
if (userStore.userInfo.type == RoleTypeEnum.Admin ||
    userStore.userInfo.type == RoleTypeEnum.Dealer) {
  // 管理端接口
  resp = await getCourseDetailById(params.id)
} else {
  // 会员端接口
  resp = await getLiveDetail(params.id)
}

// 根据角色判断是否需要进度上报
if (examRoomConfigReactive.roleType !== RoleTypeEnum.Member) {
  // 非会员不需要上报
  return
}

// 根据角色判断是否可以答题
if (userStore.userInfo.type == RoleTypeEnum.Member) {
  // 会员可以答题
  isCanAnswerRef.value = true
}
```

---

## 五、权限弹窗处理

### 5.1 弹窗状态定义

```typescript
interface PopupStatus {
  /** 是否显示 */
  show: boolean

  /** 弹窗类型 */
  type: JPopupNoticeTypeEnum

  /** 是否可关闭 */
  isCanClose: boolean

  /** 标题 */
  title: string

  /** 内容 */
  content: string
}

enum JPopupNoticeTypeEnum {
  /** 答题正确 */
  answerSuccess = 1,

  /** 答题正确无红包 */
  answerSuccessNoHB = 2,

  /** 今日已领红包 */
  alreadyGetHBToday = 3,

  /** 答题错误 */
  answerError = 4,

  /** 确认中 */
  confirming = 5,

  /** 无权限 */
  noAuth = 6
}
```

### 5.2 状态码与弹窗映射

**源码位置**: `src/views/Exam/index.vue`

```typescript
watch(() => courseDetailReactive.status, (newVal) => {
  // 重置弹窗状态
  popupStatusReactive.content = ''
  popupStatusReactive.title = ''
  isCanShowExamDetailRef.value = true

  switch (newVal) {
    case CourseStatusEnum.FECountDown:
      // 未开始状态
      popupStatusReactive.isCanClose = true
      popupStatusReactive.type = JPopupNoticeTypeEnum.confirming
      popupStatusReactive.content = `开始时间: ${courseDetailReactive.playStartTime}`
      popupStatusReactive.title = `当前暂未开始`
      break

    case CourseStatusEnum.notAvaiable:
      // 不在可见范围
      popupStatusReactive.isCanClose = false
      popupStatusReactive.type = JPopupNoticeTypeEnum.primary
      popupStatusReactive.content = '请联系客服申请！'
      popupStatusReactive.title = `当前链接仅限指定会员观看`
      newPopupReactive.show = true
      break

    case CourseStatusEnum.noAuth:
      // 无权限
      popupStatusReactive.isCanClose = false
      popupStatusReactive.type = JPopupNoticeTypeEnum.noAuth
      newPopupReactive.show = true

      if (userStore.userInfo.type == RoleTypeEnum.Admin) {
        popupStatusReactive.title = '当前归属经销商被禁用'
      } else if (userStore.userInfo.type == RoleTypeEnum.Dealer) {
        popupStatusReactive.title = '当前您已被禁用'
      } else {
        popupStatusReactive.content = examSystemVarReactive.isShowExamMgrInfo
          ? `请联系客服[ ${courseDetailReactive.gmName} ]解除限制!`
          : ''
      }
      break

    case CourseStatusEnum.kickoff:
      // 被踢出
      popupStatusReactive.isCanClose = false
      popupStatusReactive.type = JPopupNoticeTypeEnum.primary
      popupStatusReactive.content = examSystemVarReactive.isShowExamMgrInfo
        ? `请联系客服[ ${userStore.userInfo.gmName} ]解除限制!`
        : ''
      popupStatusReactive.title = `您已被踢出当前直播间`
      newPopupReactive.show = true
      break

    case CourseStatusEnum.block:
      // 被拉黑
      popupStatusReactive.isCanClose = false
      popupStatusReactive.type = JPopupNoticeTypeEnum.primary
      popupStatusReactive.content = '您已被拉黑，无法观看'
      popupStatusReactive.title = `访问受限`
      newPopupReactive.show = true
      break

    case CourseStatusEnum.FEExpriration:
    case CourseStatusEnum.expriration:
      // 链接过期
      popupStatusReactive.isCanClose = false
      popupStatusReactive.type = JPopupNoticeTypeEnum.primary
      popupStatusReactive.content = '当前链接已过期'
      popupStatusReactive.title = `链接失效`
      newPopupReactive.show = true
      break

    case CourseStatusEnum.groupMgrDeleted:
      // 群管被删除
      popupStatusReactive.isCanClose = false
      popupStatusReactive.type = JPopupNoticeTypeEnum.primary
      popupStatusReactive.content = '请联系管理员'
      popupStatusReactive.title = `群管已解除`
      newPopupReactive.show = true
      break
  }
})
```

---

## 六、链接有效期验证

### 6.1 链接过期检查逻辑

```typescript
async function checkLinkExpireDate(resp: CourseDetailResponse) {
  // 如果有链接过期时间且课程状态正常
  if (resp.linkExpireDate &&
      courseDetailReactive.status == CourseStatusEnum.success) {

    const linkExpireTimestamp = dayjs(resp.linkExpireDate).valueOf()
    const nowTimestamp = getDateAfterCalibration().valueOf()

    // 检查是否过期
    if (nowTimestamp > linkExpireTimestamp) {
      if (examSystemVarReactive.isCanEnterCourseWhenExpired) {
        // 允许过期后进入，检查是否观看过
        const isWatched = isWatchedStorage.get(courseDetailReactive.id)

        if (!isWatched && !courseDetailReactive.watchSec) {
          // 未观看过，设置过期状态
          courseDetailReactive.status = CourseStatusEnum.FEExpriration
          courseDetailReactive.mediaSrc = ''
        }
      } else {
        // 不允许过期后进入
        throw new Error(`当前链接有效期到\r\n${resp.linkExpireDate}\r\n请联系群管`)
      }
    }
  }
}
```

---

## 七、签到权限控制

### 7.1 签到状态检查

```typescript
// 签到配置
interface CheckInConfig {
  /** 是否需要签到 */
  frontSignIn: 0 | 1

  /** 需签到总次数 */
  frontRandomSignInCount: number

  /** 签到弹窗次数 */
  frontPopUpSignInCount: number

  /** 已签到成功次数 */
  frontSignInCount: number
}

// 计算是否全部签到成功
const isCheckInAllSuccess = computed(() => {
  if (courseDetailReactive.frontSignIn !== 1) {
    return true  // 不需要签到
  }

  return courseDetailReactive.frontSignInCount >=
         courseDetailReactive.frontRandomSignInCount
})

// 签到成功回调
function checkInSuccess() {
  courseDetailReactive.frontSignInCount++

  // 检查是否全部完成
  if (isCheckInAllSuccess.value) {
    closeCheckIn()
  }
}
```

---

## 八、权限验证流程图

```
┌─────────────────────────────────────────────────────────────────┐
│                        权限验证流程                              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────┐
                    │   获取课程详情   │
                    └─────────────────┘
                              │
                              ▼
              ┌───────────────────────────────┐
              │  检查 CourseStatusEnum 状态   │
              └───────────────────────────────┘
                              │
           ┌──────────────────┼──────────────────┐
           │                  │                  │
           ▼                  ▼                  ▼
    ┌────────────┐     ┌────────────┐     ┌────────────┐
    │  success   │     │  noAuth    │     │  其他状态   │
    │  正常访问   │     │  无权限    │     │  显示弹窗   │
    └────────────┘     └────────────┘     └────────────┘
           │
           ▼
    ┌─────────────────────────────────────┐
    │         检查用户角色                 │
    │   Member / Admin / Dealer           │
    └─────────────────────────────────────┘
           │
           ▼
    ┌─────────────────────────────────────┐
    │       检查答题权限（会员）            │
    │  • 答题次数是否超限                   │
    │  • 课程状态是否允许                   │
    │  • 签到是否完成                       │
    └─────────────────────────────────────┘
           │
           ▼
    ┌─────────────────────────────────────┐
    │         isCanAnswer = true          │
    │          允许答题                    │
    └─────────────────────────────────────┘
```

---

## 九、相关文档

- [初始化流程详解](./init-01-flow.md)
- [API 接口参考](./init-02-api.md)
- [代码示例集合](./init-05-examples.md)
