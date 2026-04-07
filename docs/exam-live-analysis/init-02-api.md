# 初始化 API 接口参考

> **文档类型**: 核心文档
> **适用场景**: 外部项目集成参考
> **最后更新**: 2026-04-02

---

## 一、API 接口总览

### 1.1 接口分类

| 分类 | 文件 | 说明 |
|------|------|------|
| 直播接口 | `services/api/stream.ts` | 课程详情、进度上报、进出直播间 |
| 课程接口 | `services/api/course.ts` | 课程管理、详情获取 |
| 系统接口 | `services/api/system.ts` | 系统变量、用户 IP |
| 账户接口 | `services/api/account.ts` | 用户信息刷新 |
| 云直播接口 | `services/api/cloudStream.ts` | 云直播相关 |

---

## 二、核心 API 详解

### 2.1 getSystemVarValueByList - 批量获取系统变量

**功能**: 批量获取系统配置变量

**文件**: `src/services/api/system.ts`

**请求方式**: POST

**URL**: `/applet/sysVarValue/getVarValueByList`

**请求参数**:
```typescript
interface GetSystemVarValueByListParams {
  varKeyList: SystemVarEnum[]  // 系统变量枚举数组
}
```

**响应数据**:
```typescript
interface SystemVarResponse {
  varKey: string    // 变量名
  value: string     // 变量值
  remark?: string   // 备注
}

type GetSystemVarValueByListResponse = SystemVarResponse[]
```

**调用示例**:
```typescript
import { getSystemVarValueByList } from '@/services/api/system'
import { SystemVarEnum } from '@/enums/systemVar'

const [maxCountResp, canResetResp] = await getSystemVarValueByList([
  SystemVarEnum.ErrorAnswerMaxCount,
  SystemVarEnum.IsCanExamResetByMaxTime
])

console.log(maxCountResp.value)  // "3"
console.log(canResetResp.value)  // "true"
```

**系统变量枚举**:
```typescript
enum SystemVarEnum {
  ErrorAnswerMaxCount = 'ErrorAnswerMaxCount',           // 答错最大次数
  IsCanExamResetByMaxTime = 'IsCanExamResetByMaxTime',   // 是否可重置
  ongoingUpdateTimeMin = 'ongoingUpdateTimeMin',         // 进度上报最小间隔
  ongoingUpdateTimeMax = 'ongoingUpdateTimeMax',         // 进度上报最大间隔
  isCanAnswerWhenCompleted = 'isCanAnswerWhenCompleted', // 完播后是否可答题
  isShowExamMgrInfo = 'isShowExamMgrInfo',               // 是否显示客服信息
  allowAnswerAfterPlayEndTime = 'allowAnswerAfterPlayEndTime', // 播放结束后是否允许答题
  isCanEnterCourseWhenExpired = 'isCanEnterCourseWhenExpired', // 过期后是否可进入
  limitMemberMoney = 'limitMemberMoney',                 // 是否限制会员金额
  memberMoneyUpperLimit = 'memberMoneyUpperLimit',       // 会员金额上限
  isOpenMall = 'isOpenMall',                             // 是否开启商城
  isMallRelease = 'isMallRelease',                       // 商城是否发布
  isShowHbAmount = 'isShowHbAmount',                     // 是否显示红包金额
  mallAppID = 'mallAppID',                               // 商城 AppID
  liveCommentSendIntervalTime = 'liveCommentSendIntervalTime', // 评论发送间隔
  isOpenExclusiveLink = 'isOpenExclusiveLink',           // 是否开启专属链接
  streamPlaybackMode = 'streamPlaybackMode',             // 直播回放模式
  showVideoWatermark = 'showVideoWatermark'              // 是否显示水印
}
```

---

### 2.2 getLiveDetail - 获取直播课程详情

**功能**: 获取直播/录播课程详情（会员端、非移动端浏览器）

**文件**: `src/services/api/stream.ts`

**请求方式**: POST

**URL**: `/applet/live/answerDetail?id={courseId}`

**请求参数**:
```typescript
interface GetLiveDetailParams {
  id: string  // 课程 ID
}
```

**响应数据**:
```typescript
interface GetLiveDetailResponse {
  data: {
    // 课程基础信息
    courseId: string
    courseTplId: string
    title: string
    img: string
    status: CourseStatusEnum
    playType: 0 | 1  // 0=录播, 1=直播

    // 媒体信息
    mediaSrc: string
    videoEntityId: string
    videoCode: string
    duration: number

    // 时间信息
    playStartTime: string
    playEndTime: string
    liveStreamingStart?: string
    liveStreamingEnd?: string

    // 答题信息
    questionList: QuestionItem[]
    answerCount: number
    isCorrect: boolean

    // 配置信息
    frontStyle: RoomStyleEnum
    frontShowSummary: 0 | 1
    frontSupportReview: 0 | 1
    frontReviewWords: number
    frontAutoplay: 0 | 1
    frontShowProgress: 0 | 1
    frontCanPause: 0 | 1
    periodPercent: number

    // 活动信息
    periodId: string
    activityId: string
    campName: string
    periodName: string

    // 其他
    shareId: string
    shareDesc: string
    dealerId: string
    groupMgrId: string
    gmName: string
    gmQrcodeImgUrl?: string
    linkExpireDate?: string

    // 签到信息
    frontSignIn: 0 | 1
    frontRandomSignInCount: number
    frontPopUpSignInCount: number
    frontSignInCount: number

    // 促转信息
    conversionSeconds: number
    conversionUrl: string
    conversionProfileType: 1 | 2  // 1=图片, 2=视频
    conversionProfile: string

    // 商品信息
    productSwitch: 0 | 1
    appId?: string
    mallLink?: string
    stoProductId?: string

    // 虚拟人数
    minVirtualNum: number
    maxVirtualNum: number

    // 完播时间
    completionTime: number

    // 专属链接
    exclusiveLinkUrl?: string

    // 云直播
    isCloudStream: boolean

    // IM
    imGroupId: string
    isMute: boolean
  }
  timestamp: string  // 服务器时间戳（秒）
}
```

**调用示例**:
```typescript
import { getLiveDetail } from '@/services/api/stream'

const rawData = await getLiveDetail(courseId)
const courseDetail = rawData.data
const serverTimestamp = Number(rawData.timestamp)

// 时间校准
calcDiff(serverTimestamp)
```

---

### 2.3 getWebCourseDetail - 获取网页课程详情

**功能**: 获取课程详情（会员端、移动端浏览器）

**文件**: `src/services/api/stream.ts`

**请求方式**: POST

**URL**: `/applet/live/webAnswerDetail?id={courseId}`

**请求参数与响应**: 与 `getLiveDetail` 相同

**调用示例**:
```typescript
import { getWebCourseDetail } from '@/services/api/stream'

const rawData = await getWebCourseDetail(courseId)
const courseDetail = rawData.data
```

---

### 2.4 getCourseDetailById - 获取课程详情（管理端）

**功能**: 获取课程详情（管理员/经销商端）

**文件**: `src/services/api/course.ts`

**请求方式**: GET

**URL**: `/applet/course/courseDetail?id={courseId}`

**请求参数**:
```typescript
interface GetCourseDetailByIdParams {
  id: string  // 课程 ID
}
```

**响应数据**: 与 `getLiveDetail` 类似，但包含更多管理端字段

**调用示例**:
```typescript
import { getCourseDetailById } from '@/services/api/course'

const courseDetail = await getCourseDetailById(courseId)
```

---

### 2.5 getCloudLiveDetail - 获取云直播详情

**功能**: 获取云直播课程详情

**文件**: `src/services/api/cloudStream.ts`

**请求方式**: POST

**URL**: 云直播专用接口

**请求参数**:
```typescript
interface GetCloudLiveDetailParams {
  id: string  // 课程 ID
}
```

**调用示例**:
```typescript
import { getCloudLiveDetail } from '@/services/api/cloudStream'

const rawData = await getCloudLiveDetail(courseId)
```

---

### 2.6 getWatchSeconds - 获取观看时长

**功能**: 获取用户累计观看时长

**文件**: `src/services/api/stream.ts`

**请求方式**: GET

**URL**: `/applet/getWatchSeconds`

**请求参数**:
```typescript
interface GetWatchSecondsParams {
  createBy: string   // 用户 ID
  courseId: string   // 课程 ID
}
```

**响应数据**: `number` - 观看秒数

**调用示例**:
```typescript
import { getWatchSeconds } from '@/services/api/stream'

const watchSec = await getWatchSeconds({
  createBy: userStore.userInfo.id,
  courseId: courseDetailReactive.id
})

courseDetailReactive.watchSec = Number(watchSec)
```

---

### 2.7 refreshUserInfo - 刷新用户信息

**功能**: 刷新用户信息（权限、状态等）

**文件**: `src/services/api/account.ts`

**请求方式**: GET

**URL**: `/applet/member/refreshUserInfo`

**响应数据**:
```typescript
interface UserInfo {
  id: string
  nickName: string
  avatar: string
  type: RoleTypeEnum
  status: number
  groupMgrId: string
  dealerId: string
  // ... 更多字段
}
```

**调用示例**:
```typescript
import { refreshUserInfo } from '@/services/api/account'

const newUserInfo = await refreshUserInfo()
userStore.setUserInfo(newUserInfo)
```

---

### 2.8 enterOrExitLive - 进入/退出直播间

**功能**: 记录用户进入/退出直播间（统计在线人数）

**文件**: `src/services/api/stream.ts`

**请求方式**: GET

**URL**:
- 普通直播: `/applet/live/enterOrExitLive`
- 云直播: `/liveVisitorEntity/enterOrExitLive`

**请求参数**:
```typescript
interface EnterOrExitLiveParams {
  courseTplId: string  // 课程模板 ID
  entryOrExit: 0 | 1   // 0=退出, 1=进入
}
```

**调用示例**:
```typescript
import { enterOrExitLive } from '@/services/api/stream'

// 进入直播间
await enterOrExitLive(courseTplId, 1, isCloudStream)

// 退出直播间
await enterOrExitLive(courseTplId, 0, isCloudStream)
```

---

### 2.9 postVideoProcess - 上传观看进度

**功能**: 上传视频观看进度

**文件**: `src/services/api/stream.ts`

**请求方式**: POST

**URL**: `/applet/anchorPoint/videoProcessV3`

**请求参数**:
```typescript
interface NewVideoProcessParams {
  courseId: string           // 课程 ID
  playFlag: 0 | 1 | 2       // 0=初始化, 1=结束, 2=进行中
  shareId: string           // 分享 ID
  wxappEntityId: string     // 小程序实体 ID
  createBy: string          // 创建者 ID
  groupMgrId: string        // 群管 ID
  dealerId: string          // 经销商 ID
  videoPlayStartTime: string // 播放开始时间
  videoPlayEndTime: string   // 播放结束时间
  courseStartDate: string    // 课程开始日期
  courseEndDate: string      // 课程结束日期
  isLiveCycle: 0 | 1        // 是否轮播
  durationTime: number       // 持续时长（秒）
  videoId: string           // 视频 ID
  periodPercent: number      // 完播百分比
  periodInterval: number     // 轮播间隔
  courseType: 0 | 1         // 0=录播, 1=直播
  completionSeconds?: number // 完播秒数
  liveStreamingStart?: string // 直播开始时间
  liveStreamingEnd?: string   // 直播结束时间
  lastPositionSeconds?: number // 最后播放位置
}
```

**调用示例**:
```typescript
import { postVideoProcess, VideoProcessPlayFlagEnum } from '@/services/api/stream'

await postVideoProcess({
  courseId: courseDetailReactive.id,
  playFlag: VideoProcessPlayFlagEnum.ongoing,  // 2
  shareId: courseDetailReactive.shareId,
  wxappEntityId: appEntityId,
  createBy: userStore.userInfo.id,
  groupMgrId: courseDetailReactive.groupMgrId,
  dealerId: courseDetailReactive.dealerId,
  videoPlayStartTime: examAnswerStatusReactive.videoPlayStartTime,
  videoPlayEndTime: getDateAfterCalibrationFormat(),
  courseStartDate: courseDetailReactive.playStartTime,
  courseEndDate: courseDetailReactive.playEndTime,
  isLiveCycle: examRoomConfigReactive.isLiveCycle,
  durationTime: 30,
  videoId: courseDetailReactive.videoEntityId,
  periodPercent: examRoomConfigReactive.periodPercent,
  periodInterval: examRoomConfigReactive.intervalTime,
  courseType: courseDetailReactive.playType
})
```

---

## 三、API 调用时序

```
onMounted
    │
    ├─► getSystemVarValueByList()     // 获取系统配置
    │
    ├─► getCourseId()                 // 解析课程 ID
    │       │
    │       └─► getUrlParamsByDesc()  // (条件) 解密 desc 参数
    │
    ├─► getLiveDetail() / getWebCourseDetail() / getCourseDetailById() / getCloudLiveDetail()
    │       │
    │       ├─► calcDiff()            // 时间校准
    │       │
    │       ├─► refreshUserInfo()     // (条件) 刷新用户信息
    │       │
    │       └─► getWatchSeconds()     // (会员) 获取观看时长
    │
    └─► enterOrExitLive(1)            // 进入直播间

onBeforeUnmount
    │
    └─► enterOrExitLive(0)            // 退出直播间
```

---

## 四、错误处理

### 4.1 常见错误码

| 错误码 | 说明 | 处理方式 |
|--------|------|---------|
| 401 | 未授权 | 跳转登录 |
| 403 | 无权限 | 显示无权限弹窗 |
| 404 | 资源不存在 | 跳转异常页 |
| 500 | 服务器错误 | 显示错误提示 |

### 4.2 错误处理示例

```typescript
try {
  await getExamDetail({ id: courseId })
} catch (e) {
  // 错误缓存
  await errorCache(e)

  // 跳转异常页
  router.replace(routesMap[RoutesName.Exception9004])
}
```

---

## 五、相关文档

- [初始化流程详解](./init-01-flow.md)
- [权限控制体系](./init-03-permission.md)
- [代码示例集合](./init-05-examples.md)
