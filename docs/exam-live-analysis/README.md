# Exam 模块直播功能完整实现文档

> **生成时间**: 2026-04-01
> **目标用途**: uni-app 小程序直播功能实现参考
> **技术栈**: uni-app + Vue 3

---

## 文档导航

| 序号 | 文档 | 内容概述 |
|------|------|----------|
| 01 | [架构分析](./01-architecture.md) | 模块依赖、数据流向、组件层次 |
| 02 | [播放器模块](./02-player-module.md) | 直播/点播播放器、状态管理、进度同步 |
| 03 | [评论模块](./03-comment-module.md) | 腾讯 IM 集成、消息类型、禁言踢人 |
| 04 | [答题模块](./04-qa-module.md) | 题目结构、提交流程、奖励机制 |
| 05 | [抽奖模块](./05-lottery-module.md) | 转盘抽奖、Socket 消息、状态机 |
| 06 | [福袋模块](./06-luckbag-module.md) | 福袋类型、参与流程、领奖机制 |
| 07 | [商城模块](./07-store-module.md) | 商品/订单/地址、SKU 选择、支付 |
| 08 | [Hooks 分析](./08-hooks-analysis.md) | 核心 Hooks 实现逻辑 |
| 09 | [API 接口](./09-api-reference.md) | 所有 API 接口定义 |
| 10 | [实时通信](./10-realtime-communication.md) | IM 消息、Socket 事件、事件池 |

---

## 一、初始化流程

### 1.1 入口初始化时序图

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                          Exam/index.vue 初始化流程                             │
└──────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  1. onBeforeMount 钩子触发                                                    │
│     - 获取课程 ID (getCourseId)                                               │
│     - 解析 URL 参数 (parseUrlParams)                                          │
│     - 处理 desc 加密参数 (getUrlParamsByDesc)                                  │
└──────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  2. 获取课程详情 (getExamDetail)                                              │
│     - 调用 getLiveDetail / getWebCourseDetail API                             │
│     - 服务器时间校准 (calcDiff)                                                │
│     - 用户信息刷新 (refreshUserInfo)                                          │
│     - 登录禁用检查 (checkMemberLoginBan)                                       │
└──────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  3. 状态判断与处理                                                            │
│     - 课程状态判断 (CourseStatusEnum)                                          │
│     - 权限验证 (noAuth / notConfirm)                                          │
│     - 链接有效期检查 (linkExpireDate)                                          │
│     - 观看时长同步 (getWatchSeconds)                                           │
└──────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  4. 房间配置初始化 (examRoomConfigReactive)                                   │
│     - 直播间风格设置 (roomStyle)                                               │
│     - 评论配置 (enableComment, commentMaxLength)                              │
│     - 播放配置 (autoPlay, enablePause, displayProgress)                       │
│     - 轮播配置 (isLiveCycle, intervalTime)                                    │
└──────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  5. 组件渲染                                                                  │
│     - 根据 roomStyle 选择视图组件                                              │
│       - RoomStyleEnum.course → CourseExamStyleView                           │
│       - RoomStyleEnum.stream → StreamRoomStyleView                           │
│     - 初始化播放器 (JMedia)                                                   │
│     - 初始化评论系统 (CourseCommentWrapper)                                    │
│     - 初始化互动组件 (抽奖/福袋/商城等)                                         │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 1.2 入口组件初始化代码

```typescript
// src/views/Exam/index.vue - 入口组件

import { onBeforeMount, onBeforeUnmount } from 'vue'

onBeforeMount(async () => {
    // 1. 获取课程 ID
    const courseId = await getCourseId()
    courseIdRef.value = courseId

    // 2. 获取系统变量配置
    await getExamSystemVar()

    // 3. 获取课程详情
    await getExamDetail({
        id: courseId,
        detailType: userStore.userInfo.type
    })

    // 4. 进入直播间（统计在线人数）
    await enterOrExitLive({
        courseId: courseDetailReactive.id,
        type: 'enter'
    })

    // 5. 初始化微信分享
    await setWXCustomizeShareInfo({
        title: courseDetailReactive.shareName,
        desc: courseDetailReactive.pureShareDesc,
        link: location.href,
        imgUrl: courseDetailReactive.img
    })

    // 6. 标记可以显示内容
    isCanShowExamDetailRef.value = true
})

onBeforeUnmount(async () => {
    // 退出直播间
    await enterOrExitLive({
        courseId: courseDetailReactive.id,
        type: 'exit'
    })

    // 停止所有定时器
    stopVideoProcessReport()
    stopCheckCourseEndTimer()
})
```

---

## 二、核心类型定义

### 2.1 课程状态枚举

```typescript
// src/views/Exam/type.ts

export const enum CourseStatusEnum {
    /** 初始化状态 */
    idle = -1,
    /** 状态正常 - 可正常观看 */
    success = 0,
    /** 拉黑 */
    block = 1,
    /** 无权限 - 未绑定群管或无访问权限 */
    noAuth = 2,
    /** 视频过期 */
    expriration = 3,
    /** 链接失效 - 分享链接已过期 */
    linkFail = 4,
    /** 未找到相关课程 */
    notFound = 5,
    /** 非会员不能答题 */
    notMember = 6,
    /** 课程未开始 - 直播未开播 */
    courseNotStreaming = 7,
    /** 群管解除注册 */
    groupMgrDeleted = 8,
    /** 踢出房间 - 被管理员踢出 */
    kickoff = 9,
    /** 不在可见范围之内 */
    notAvaiable = 10,
    /** 未确认 - 新会员未确认 */
    notConfirm = 11,
    /** 会员注册通道已关闭 */
    closeRegister = 15,
    /** 课程还没开始 - 前端倒计时 */
    FECountDown = 18,
    /** 代码判断是否过期 - 前端判断链接过期 */
    FEExpriration = 1001
}

export const enum RoomStyleEnum {
    /** 未就绪 */
    NotReady = -1,
    /** 课程样式（简洁） */
    course = 1,
    /** 直播样式（完整功能） */
    stream = 2
}

export const enum CoursePlayType {
    /** 录播课程 */
    Record = 0,
    /** 直播课程 */
    Stream = 1
}
```

### 2.2 用户角色枚举

```typescript
// src/enums/role.ts

export const enum RoleTypeEnum {
    /** 普通成员 */
    Member = 1,
    /** 经销商 */
    Dealer = 2,
    /** 管理员 */
    Admin = 3
}
```

### 2.3 课程详情数据结构

```typescript
// src/views/Exam/hooks/useExamDeatil.ts

export interface CourseDetail {
    /** 课程ID */
    id: string,
    /** 分享ID */
    shareId: string,
    /** 课程标题 */
    title: string,
    /** 课程封面 */
    img: string,
    /** 课程状态 */
    status: CourseStatusEnum,
    /** 是否答对 */
    isCorrect: boolean,
    /** 视频实体ID */
    videoEntityId: string,
    /** 媒体源地址 */
    mediaSrc: string,
    /** 答题次数 */
    answerCount: number,
    /** 经销商ID */
    dealerId: string,
    /** 群管ID */
    groupMgrId: string,
    /** 创建时间 */
    createTime: string,
    /** 视频时长（秒） */
    duration: number,
    /** 训练营名称 */
    campName: string,
    /** 期数名称 */
    periodName: string,
    /** 分享描述 */
    shareDesc: string,
    /** 学员数量 */
    studentCount: number,
    /** 播放开始时间 */
    playStartTime: string,
    /** 播放结束时间 */
    playEndTime: string,
    /** 题目列表 */
    questionList: QuestionList,
    /** 视频唯一标识 */
    videoCode: string,
    /** 正确答案映射 */
    correctAnswerMap: Record<string, Array<string>>,
    /** 是否未就绪 */
    isNotReady: boolean,
    /** 时间片段 */
    timeChunks: Array<{ st: string, et: string }>,
    /** 期数ID */
    periodId: string,
    /** 活动ID */
    activityId: string,
    /** 是否初始化活动 */
    isInitActivity: boolean,
    /** 是否完播 */
    isCompletePlay: boolean,
    /** 促转时长 */
    conversionSeconds: number,
    /** 促转链接 */
    conversionUrl: string,
    /** 课程模板ID */
    courseTplId: string,
    /** 播放类型 0-录播 1-直播 */
    playType: 0 | 1,
    /** 观看时长（秒） */
    watchSec: number,
    /** IM群组ID */
    imGroupId: string,
    /** 是否禁言 */
    isMute: boolean,
    /** 是否云直播 */
    isCloudStream: boolean,
    /** 链接过期时间 */
    linkExpireDate?: string,
    /** 最小虚拟人数 */
    minVirtualNum: number,
    /** 最大虚拟人数 */
    maxVirtualNum: number,
    /** 是否需要签到 */
    frontSignIn: 0 | 1,
    /** 需签到总次数 */
    frontRandomSignInCount: number,
    /** 签到弹窗次数 */
    frontPopUpSignInCount: number,
    /** 签到成功次数 */
    frontNowSignInCount: number,
    /** 是否开启连麦 */
    isChatRoom: boolean,
    /** 连麦方案类型 */
    chatRoomType: number,
    /** 优惠券入口开关 */
    isOpenCoupon: number,
}

export interface QuestionList extends Array<{
    questionId: string,
    answerCount: number,
    questionTitle: string,
    questionList: Array<{
        id: string,
        name: string,
        number: 'A' | 'B' | 'C' | 'D',
        questionId: string,
    }>
}> {}
```

### 2.4 直播间配置数据结构

```typescript
// src/views/Exam/hooks/useExamDeatil.ts

export interface ExamRoomConfig {
    /** 用户ID */
    userId: string,
    /** 当前用户角色 */
    roleType: RoleTypeEnum,
    /** 直播间风格 */
    roomStyle: RoomStyleEnum,
    /** 是否显示课程详情 */
    displayCourseDetail: 0 | 1,
    /** 评论最多限制字数，0为关闭评论功能 */
    commentMaxLength: number,
    /** 是否开启评论 */
    enableComment: 0 | 1,
    /** 自动播放 */
    autoPlay: 0 | 1,
    /** 是否显示进度条 */
    displayProgress: 0 | 1,
    /** 是否允许客户手动暂停 */
    enablePause: 0 | 1,
    /** 播放过程中随机暂停次数，0为关闭 */
    randomPauseTime: number,
    /** 是否可以跳转 */
    isCanSeek: boolean,
    /** 持续时间锚点上传间隔 */
    ongoingTimeSecond: number,
    /** 完播最大百分比 */
    periodPercent: number,
    /** 直播风格是否轮播 */
    isLiveCycle: 0 | 1,
    /** 轮播间隔时间(分钟) */
    intervalTime: number,
    /** 是否直播间轮播模式 */
    isStreamCycleMode: boolean,
    /** 是否开启促转 */
    isConversion: 0 | 1,
    /** 是否开启榜单 */
    frontSupportShareTop: 0 | 1,
    /** 当前课程链接是否有商品数据 */
    isHasProduct: boolean,
    /** UI类型 */
    UIType: CourseUITypeEnum
}
```

---

## 三、核心 Hooks 实现

### 3.1 useExamDetail - 课程详情管理

```typescript
// src/views/Exam/hooks/useExamDeatil.ts

import { reactive, ref } from "vue"
import { getLiveDetail, getWebCourseDetail, getWatchSeconds } from "@/services/api/stream"
import { RoomStyleEnum, CourseStatusEnum } from "../type"
import { refreshUserInfo } from "@/services/api/account"
import { useUserStore } from "@/stores/modules/user"
import { RoleTypeEnum } from "@/enums/role"
import { checkMemberLoginBan } from "@/utils/memberLoginBanUtils"
import { isMobile, isQWEnv, isWXEnv } from "@/utils/envUtils"

// 模块级响应式状态（跨组件共享）
const initCourseDetailParams: CourseDetail = {
    id: '',
    shareId: '',
    title: '',
    img: '',
    status: CourseStatusEnum.idle,
    isCorrect: false,
    videoEntityId: '',
    mediaSrc: '',
    answerCount: -1,
    dealerId: '',
    groupMgrId: '',
    createTime: '',
    duration: 0,
    campName: '',
    periodName: '',
    shareDesc: '',
    studentCount: 0,
    playStartTime: '',
    playEndTime: '',
    questionList: [],
    videoCode: '',
    correctAnswerMap: {},
    isNotReady: true,
    timeChunks: [],
    periodId: '',
    activityId: '',
    isInitActivity: false,
    isCompletePlay: false,
    conversionSeconds: 0,
    conversionUrl: '',
    playType: 0,
    watchSec: 0,
    imGroupId: '',
    isMute: false,
    isCloudStream: false,
    linkExpireDate: '',
    minVirtualNum: 0,
    maxVirtualNum: 0,
    frontSignIn: 0,
    frontRandomSignInCount: 0,
    frontPopUpSignInCount: 0,
    frontNowSignInCount: 0,
    isChatRoom: false,
    chatRoomType: 1,
    isOpenCoupon: 0,
    // ... 其他默认值
}

const initConfigParams: ExamRoomConfig = {
    userId: '',
    roleType: RoleTypeEnum.Member,
    roomStyle: RoomStyleEnum.NotReady,
    displayCourseDetail: 0,
    commentMaxLength: 50,
    enableComment: 0,
    autoPlay: 0,
    displayProgress: 0,
    enablePause: 0,
    randomPauseTime: 0,
    isCanSeek: false,
    ongoingTimeSecond: 40,
    periodPercent: 100,
    isLiveCycle: 0,
    intervalTime: 600,
    isStreamCycleMode: false,
    isConversion: 0,
    frontSupportShareTop: 0,
    isHasProduct: false,
    UIType: CourseUITypeEnum.First
}

const courseDetailReactive: CourseDetail = reactive({...initCourseDetailParams})
const examRoomConfigReactive: ExamRoomConfig = reactive({...initConfigParams})

export function useExamDetail() {
    const router = useRouter()
    const route = useRoute()
    const { calcDiff, getDateAfterCalibration } = useLocalTimeCalibration()

    const isMobileBrowserEnvRef = ref(isMobile() && !isWXEnv() && !isQWEnv())
    const isExamDetailLoadingRef = ref(false)
    const userStore = useUserStore()

    async function getExamDetail(params: UseExamDetailParams) {
        try {
            isExamDetailLoadingRef.value = true
            let resp
            let isCanEnterCourseWhenExpired = true

            // 1. 根据角色类型选择 API
            if (params.detailType == RoleTypeEnum.Admin || params.detailType == RoleTypeEnum.Dealer) {
                resp = await getCourseDetailById(params.id)
            } else {
                let rawData
                if (location.href.indexOf('/cloudStream') == -1) {
                    if (!isMobileBrowserEnvRef.value) {
                        rawData = await getLiveDetail(params.id)
                    } else {
                        // 移动端浏览器使用 Web 接口
                        rawData = await getWebCourseDetail(params.id)
                    }
                } else {
                    rawData = await getCloudLiveDetail(params.id)
                    courseDetailReactive.isCloudStream = true
                }
                resp = rawData.data

                // 服务器时间校准
                calcDiff(Number(rawData.timestamp))
            }

            // 2. 链接失效直接抛出
            if (resp.status == CourseStatusEnum.linkFail) {
                throw new Error(`课程已过期`)
            }

            // 3. 处理无权限场景 - 刷新用户信息
            if (resp.status == CourseStatusEnum.noAuth && userStore.userInfo.status == 1
                && userStore.userInfo.type == RoleTypeEnum.Member) {

                // 检查是否新会员（未绑定群管）
                if ((!userStore.userInfo.groupMgrId || userStore.userInfo.groupMgrId == 1000)) {
                    courseDetailReactive.isNewMember = true
                }

                // 刷新用户信息
                const _newUserInfo = await refreshUserInfo()

                // 登录禁用检查
                const isMemberLoginBan = await checkMemberLoginBan(_userInfo, userInfoIpResponse)
                if (isMemberLoginBan) {
                    userStore.setToken(null, null)
                    router.replace(routesMap[RoutesName.Exception9007])
                    return
                }

                userStore.setToken(token, corpId)
                userStore.setUserInfo(_userInfo)
            }

            // 4. 填充课程详情数据
            courseDetailReactive.id = resp.courseId
            courseDetailReactive.courseTplId = resp.courseTplId
            courseDetailReactive.title = resp.title
            courseDetailReactive.img = resp.img
            courseDetailReactive.duration = resp.seconds
            courseDetailReactive.playType = resp.playType

            // 5. 无权限 + 用户未确认 → 显示客服二维码
            if (resp.status == CourseStatusEnum.noAuth && userStore.userInfo.status == 4) {
                courseDetailReactive.status = CourseStatusEnum.notConfirm
            }
            // 6. 课程未开始 → 前端倒计时
            else if (userStore.userInfo.type == RoleTypeEnum.Member &&
                new Date(resp.playStartTime).getTime() > getDateAfterCalibration().getTime()) {
                courseDetailReactive.status = CourseStatusEnum.FECountDown
            }
            else {
                courseDetailReactive.status = resp.status
            }

            // 7. 设置媒体源
            courseDetailReactive.mediaSrc = (resp.status == CourseStatusEnum.success
                || userStore.userInfo.type != RoleTypeEnum.Member)
                ? (resp.playType === 0 ? resp.cdnMediaPath : resp.pullUrl)
                : ''

            // 8. 获取观看时长
            if (userStore.userInfo.type == RoleTypeEnum.Member) {
                try {
                    const watchResp = await getWatchSeconds({
                        createBy: examRoomConfigReactive.userId,
                        courseId: courseDetailReactive.id
                    })
                    courseDetailReactive.watchSec = Number(watchResp) || 0
                } catch (e) {
                    courseDetailReactive.watchSec = 0
                }
            }

            // 9. 链接有效期检查
            if (resp.linkExpireDate && courseDetailReactive.status == CourseStatusEnum.success) {
                const linkExpireTimestamp = dayjs(resp.linkExpireDate).valueOf()
                if (getDateAfterCalibration().valueOf() > linkExpireTimestamp) {
                    if (isCanEnterCourseWhenExpired) {
                        // 已观看过的可以继续看
                        const isWatchedStorage = createCacheStorage(CacheConfig.IsWatched)
                        const isWatch = isWatchedStorage.get(courseDetailReactive.id)
                        if (!isWatch && !courseDetailReactive.watchSec) {
                            courseDetailReactive.status = CourseStatusEnum.FEExpriration
                            courseDetailReactive.mediaSrc = ''
                        }
                    } else {
                        throw new Error(`当前链接有效期到\r\n${resp.linkExpireDate}\r\n请联系群管`)
                    }
                }
            }

            // 10. 填充房间配置
            examRoomConfigReactive.roomStyle = resp.frontStyle || 1
            examRoomConfigReactive.enableComment = resp.frontSupportReview
            examRoomConfigReactive.commentMaxLength = resp.frontReviewWords
            examRoomConfigReactive.enablePause = resp.frontPause
            examRoomConfigReactive.displayProgress = resp.frontProcess
            examRoomConfigReactive.autoPlay = resp.frontAutoplay
            examRoomConfigReactive.periodPercent = resp.periodPercent || 100
            examRoomConfigReactive.isLiveCycle = resp.isLiveCycle || 0
            examRoomConfigReactive.intervalTime = resp.periodInterval ?? 600
            examRoomConfigReactive.isStreamCycleMode =
                resp.playType === 0 &&
                (resp.frontStyle == RoomStyleEnum.stream) &&
                (resp.isLiveCycle == 1) &&
                examRoomConfigReactive.roleType == RoleTypeEnum.Member

        } catch (e) {
            await errorCache(e)
            router.replace(routesMap[RoutesName.Exception9004])
        } finally {
            isExamDetailLoadingRef.value = false
        }
    }

    function initExamDetail() {
        for (let key in initCourseDetailParams) {
            courseDetailReactive[key] = initCourseDetailParams[key]
        }
        for (let key in initConfigParams) {
            examRoomConfigReactive[key] = initConfigParams[key]
        }
    }

    return {
        courseDetailReactive,
        examRoomConfigReactive,
        getExamDetail,
        isExamDetailLoadingRef,
        initExamDetail
    }
}
```

### 3.2 useLocalTimeCalibration - 时间校准

```typescript
// src/views/Exam/hooks/useLocalTimeCalibration.ts

let _diff = 0

export function useLocalTimeCalibration() {
    /**
     * 计算服务器时间与本地时间的差值
     * @param comparativeTimestamp 服务器时间戳（毫秒）
     */
    function calcDiff(comparativeTimestamp: number) {
        const nowTimestamp = new Date().getTime()
        // 小于2秒的差值视为正常延迟，忽略
        _diff = Math.abs(comparativeTimestamp - nowTimestamp) < 2000
            ? 0
            : comparativeTimestamp - nowTimestamp
    }

    /**
     * 获取校准后的当前时间
     */
    function getDateAfterCalibration(): Date {
        const nowTimestamp = new Date().getTime()
        return new Date(nowTimestamp + _diff)
    }

    /**
     * 获取格式化的校准时间
     */
    function getDateAfterCalibrationFormat(date?: Date): string {
        const _date = date ? date : getDateAfterCalibration()
        const offset = _date.getTimezoneOffset() * 60000
        const _timestamp = _date.getTime()
        return new Date(_timestamp - offset).toISOString().replace(/\.\d{3}Z$/, '')
    }

    return {
        calcDiff,
        getDateAfterCalibration,
        getDateAfterCalibrationFormat
    }
}
```

### 3.3 useAnswerStatus - 答题状态管理

```typescript
// src/views/Exam/hooks/useAnswerStatus.ts

import { reactive } from "vue"

export interface ExamAnswerStatus {
    /** 视频是否完播 */
    isMediaEnd: boolean
    /** 是否已经考核（包含答错超过次数或正确） */
    isAlreadyAnswer: boolean
    /** 是否可以考核 */
    isCanAnswer: boolean
    /** 是否重复播放 */
    isRepeatPlay: boolean
    /** 答错超过最大次数后是否允许重置考核状态 */
    isCanReset: boolean
    /** 新会员奖励金额 */
    newMemberMoney: string
    /** 该次考核金额 */
    answerMoney: string
    /** 该轮答错最大次数 */
    answerMaxCount: number
    /** 视频初始化 -1初始化 1初始化成功 2初次锚点成功 */
    isInit: number
    /** 群管是否被解除 */
    isGroupMgrDeleted: boolean
    /** 提交考核时间 */
    answerTimestamp?: number
    /** 初次播放时间 */
    videoPlayStartTime?: string
    /** 超过金额 */
    isOverMoneyLimit?: boolean
    /** 是否打开考核金额限制 */
    isEnableMoneyLimit?: boolean
}

const examAnswerStatusReactive: ExamAnswerStatus = reactive({
    isMediaEnd: false,
    isAlreadyAnswer: false,
    isCanAnswer: false,
    isRepeatPlay: false,
    newMemberMoney: '',
    answerMoney: '',
    answerMaxCount: 3,
    isCanReset: false,
    isInit: -1,
    isGroupMgrDeleted: false,
    isEnableMoneyLimit: false,
    isOverMoneyLimit: false
})

export function useAnswerStatus() {
    function setExamAnswerStatusVal<T extends keyof ExamAnswerStatus>(
        key: T,
        value: ExamAnswerStatus[T]
    ) {
        examAnswerStatusReactive[key] = value
    }

    return {
        examAnswerStatusReactive,
        setExamAnswerStatusVal
    }
}
```

### 3.4 useCheckIn - 签到功能

```typescript
// src/views/Exam/hooks/useCheckIn.ts

import { computed, ref, watch, type ComputedRef } from 'vue'
import { useExamStat } from '@/components/JMedia/hooks/useExamState'
import { type CourseDetail, type ExamRoomConfig, CoursePlayType } from './useExamDeatil'

const { nowVideoTimeRef, videoInitProgressRef } = useExamStat()

export const useCheckIn = (courseDetail: CourseDetail, examRoomConfig: ExamRoomConfig) => {

    // 是否全部签到成功
    const isCheckInAllSuccess: ComputedRef<boolean> = computed(() => {
        return currentCheckInCount.value >= courseDetail.frontRandomSignInCount
    })

    // 是否显示签到弹窗
    const showCheckIn = ref(false)

    // 签到时间节点（秒）
    const checkInPoints = ref<number[]>([])

    // 当前已签到数量
    const currentCheckInCount = ref(0)

    // 监听视频播放进度，到达签到时间点时弹出签到弹窗
    watch(nowVideoTimeRef, (newVal) => {
        if (newVal == courseDetail.duration) {
            checkInPoints.value = []
        }
        if (checkInPoints.value.includes(newVal)) {
            // 展示签到弹窗并从数组中删除已签到的时间点
            checkInPoints.value = checkInPoints.value.filter((point) => point !== newVal)
            showCheckInHandle()
        }
    })

    /**
     * 计算需签到时间节点
     * @param startTime 初始视频进度(秒)
     * @param duration 视频总长(秒)
     * @param count 需签到次数
     * @param endTime 完播时间点(秒)
     * @return 需签到时间节点数组(秒)
     */
    const computedCheckInTime = (
        startTime: number,
        duration: number,
        count: number,
        endTime: number
    ): number[] => {
        // 有效签到时间范围（去除开始10秒）
        const validStartTime = Math.max(startTime + 2, 10)
        const validTimeRange = endTime - validStartTime

        // 计算每个区间的大致时长
        const intervalDuration = Math.floor(validTimeRange / count)

        const checkInPoints: number[] = []
        let lastCheckInTime = 0

        // 为每个区间生成一个随机时间点
        for (let i = 0; i < count; i++) {
            const intervalStart = validStartTime + (i * intervalDuration)
            const intervalEnd = i === count - 1
                ? endTime
                : validStartTime + ((i + 1) * intervalDuration)

            // 只有非第一个点才需要考虑与上一个点的60秒间隔
            const minTime = i === 0
                ? intervalStart
                : Math.max(intervalStart, lastCheckInTime + 60)

            const maxTime = intervalEnd

            // 如果没有足够的时间间隔，跳过这个点
            if (minTime >= maxTime) {
                continue
            }

            // 生成随机时间点
            const checkInTime = Math.floor(Math.random() * (maxTime - minTime)) + minTime
            checkInPoints.push(checkInTime)
            lastCheckInTime = checkInTime
        }

        return checkInPoints.sort((a, b) => a - b)
    }

    // 监听视频初始化完成，计算签到时间点
    watch(() => videoInitProgressRef.value.isInit, (newVal) => {
        if (newVal) {
            currentCheckInCount.value = courseDetail.frontNowSignInCount

            const startTime = videoInitProgressRef.value.progress
            const duration = courseDetail.duration

            // 剩余需签到次数
            const count = courseDetail.frontRandomSignInCount > courseDetail.frontPopUpSignInCount
                ? courseDetail.frontRandomSignInCount - Math.max(
                    courseDetail.frontPopUpSignInCount,
                    courseDetail.frontNowSignInCount
                )
                : 0

            // 完播时长
            const periodPercentDuration = courseDetail.duration * (examRoomConfig.periodPercent / 100)

            // 结束时间(秒)
            const endTime = courseDetail.playType == CoursePlayType.Stream
                ? Math.min(
                    courseDetail.duration - courseDetail.watchSec > count * 60
                        ? courseDetail.duration - courseDetail.watchSec
                        : periodPercentDuration,
                    periodPercentDuration
                )
                : periodPercentDuration

            if (count > 0) {
                checkInPoints.value = computedCheckInTime(startTime, duration, count, endTime)
            }
        }
    })

    /** 关闭签到弹窗 */
    const closeCheckIn = () => {
        showCheckIn.value = false
    }

    /** 展示签到弹窗 */
    const showCheckInHandle = () => {
        showCheckIn.value = true
    }

    /** 签到成功 */
    const checkInSuccess = () => {
        currentCheckInCount.value++
    }

    return {
        isCheckInAllSuccess,
        showCheckIn,
        closeCheckIn,
        currentCheckInCount,
        checkInSuccess
    }
}
```

### 3.5 useComment - 评论功能

```typescript
// src/views/Exam/components/CourseCommentWrapper/hooks/useComment.ts

import { reactive, ref, watch, onBeforeUnmount } from "vue"
import { RoleTypeEnum } from "@/enums/role"
import { useUserStore } from "@/stores/modules/user"
import { CourseStatusEnum, RoomStyleEnum } from "@/views/Exam/type"
import { CoursePlayType, useExamDetail } from "@/views/Exam/hooks/useExamDeatil"

// 评论类型枚举
export const enum CommentTypeEnum {
    /** 普通评论 */
    comment = 1,
    /** 删除评论 */
    delete = 2,
    /** 禁言用户 */
    block = 3,
    /** 删除并禁言 */
    deleteAndBlock = 4,
    /** 解除禁言 */
    relieveMute = 5,
    /** 全员禁言 */
    muteAll = 6,
    /** 踢出房间 */
    kickOff = 7,
    /** 解除全员禁言 */
    relieveMuteAll = 8
}

// 评论池（跨组件共享）
const commentsPoolReactive: {
    list: Array<GetCommentResponseItem>,
    maxLength: number,
    courseId: string
} = reactive({
    list: [],
    maxLength: 20,
    courseId: ''
})

// 事件池
const eventsPoolListRef = ref([])

// 用户是否被禁言
const isUserBlockedRef = ref(false)

// 是否被踢出
const isKickedOutRef = ref(false)

export function useComment() {
    const userStore = useUserStore()
    const { courseDetailReactive, examRoomConfigReactive } = useExamDetail()

    /**
     * 创建评论请求参数
     */
    function createCommentRequestParams({
        id,
        type,
        comment
    }: {
        id?: string,
        type: CommentTypeEnum,
        comment: string
    }): SendCommentParams {
        const params: SendCommentParams = {
            comment,
            type,
            courseId: courseDetailReactive.id,
            playStartTime: courseDetailReactive.playStartTime,
            playEndTime: courseDetailReactive.playEndTime,
            groupMgrId: userStore.userInfo.type == RoleTypeEnum.Member
                ? courseDetailReactive.groupMgrId
                : userStore.userInfo.id,
            memberId: userStore.userInfo.id
        }

        if (courseDetailReactive.playType === CoursePlayType.Stream) {
            params['courseTplId'] = courseDetailReactive.courseTplId
        }

        if (type == CommentTypeEnum.comment) {
            params.nickName = userStore.userInfo.name
            params.img = userStore.userInfo.avatarImg
        }

        // 处理删除、禁言等操作
        if (id) {
            const commentItem = commentsPoolReactive.list.find(item => item.id == id)
            if (commentItem) {
                if (type == CommentTypeEnum.delete) {
                    params.id = id.includes("-") ? "" : commentItem.id
                    params.imCommentId = commentItem.imCommentId ?? id
                }
                else if (type == CommentTypeEnum.block) {
                    params.comment = commentItem.memberId
                }
                else if (type == CommentTypeEnum.deleteAndBlock) {
                    params.id = id.includes("-") ? "" : commentItem.id
                    params.imCommentId = commentItem.imCommentId ?? id
                    params.comment = commentItem.memberId
                }
            }
        }

        return params
    }

    /**
     * 发送评论
     */
    async function sendComment(params: SendCommentParams) {
        try {
            if (courseDetailReactive.playType == CoursePlayType.Stream) {
                // 直播使用 IM 发送
                await imSendComment(params)
            } else {
                // 录播使用 HTTP 接口
                const res = await sendCourseComment(params)
                createMessageSuccess(res)
            }
        } catch (e) {
            if (e == '你已被禁言' || e == '全员禁言中') {
                createMessageError(e)
                isUserBlockedRef.value = true
            }
        }
    }

    /**
     * 处理评论发送
     */
    async function handleCommentSend({
        type,
        comment,
        id
    }: {
        type: CommentTypeEnum,
        comment?: string,
        id?: string
    }) {
        const params = createCommentRequestParams({ type, comment, id })
        try {
            await sendComment(params)
            if (params.type == CommentTypeEnum.delete || params.type == CommentTypeEnum.deleteAndBlock) {
                deleteCommentByCommentInfo(id, params.createTime)
            }
        } catch (e) {
            console.log('发送评论失败', e)
        }
    }

    /**
     * IM 消息回调处理
     */
    async function getIMComment(res: GetCommentResponseItem[]) {
        try {
            if (res.length) {
                const _temp = res.filter(item =>
                    item.type == CommentTypeEnum.comment && item.comment
                )

                res.forEach(async item => {
                    // 禁言处理
                    if (item.type == CommentTypeEnum.block && item.comment == userStore.userInfo.id) {
                        isUserBlockedRef.value = true
                    }
                    // 删除并禁言
                    else if (item.type == CommentTypeEnum.deleteAndBlock) {
                        if (item.memberId == userStore.userInfo.id) {
                            isUserBlockedRef.value = true
                            deleteIMCommentByCommentInfo(item)
                        }
                    }
                    // 解除禁言
                    else if (item.type == CommentTypeEnum.relieveMute && item.comment == userStore.userInfo.id) {
                        isUserBlockedRef.value = false
                    }
                    // 全员禁言
                    else if (item.type == CommentTypeEnum.muteAll) {
                        isUserBlockedRef.value = true
                    }
                    // 踢出房间
                    else if (item.type == CommentTypeEnum.kickOff && item.comment == userStore.userInfo.id) {
                        imLiveInstance.logout(true)
                        courseDetailReactive.status = CourseStatusEnum.kickoff
                        isUserBlockedRef.value = true
                    }
                    // 删除评论
                    else if (item.type == CommentTypeEnum.delete) {
                        deleteIMCommentByCommentInfo(item)
                    }
                })

                // 将评论添加到池中
                if (_temp.length) {
                    _temp.forEach(comment => {
                        const _index = commentsPoolReactive.list.findIndex(_item => _item.id == comment.id)
                        if (_index == -1) {
                            if (commentsPoolReactive.list.length < commentsPoolReactive.maxLength) {
                                commentsPoolReactive.list.push(comment)
                            } else {
                                commentsPoolReactive.list.shift()
                                commentsPoolReactive.list.push(comment)
                            }
                        }
                    })
                }
            }
        } catch (e) {
            console.log('回调处理失败', e)
        }
    }

    /**
     * 创建评论服务
     */
    async function createCommentEvent() {
        const flag = (userStore.userInfo.type == RoleTypeEnum.Member
            && courseDetailReactive.status == CourseStatusEnum.success)
            || userStore.userInfo.type != RoleTypeEnum.Member

        if (courseDetailReactive.id
            && courseDetailReactive.id != commentsPoolReactive.courseId
            && examRoomConfigReactive.enableComment
            && !courseDetailReactive.isNotReady
            && flag) {

            closeCommentEvent()

            if (courseDetailReactive.playType == CoursePlayType.Stream) {
                // 直播使用 IM
                imLiveInstance = new IMLiveInstance(
                    courseDetailReactive.courseTplId,
                    courseDetailReactive.imGroupId,
                    courseDetailReactive.isCloudStream ? 1 : 0,
                    getIMComment,
                    courseDetailReactive.playEndTime,
                    userStore.userInfo.id
                )
                if (courseDetailReactive.isMute) {
                    createMessageError("当前禁言中")
                    isUserBlockedRef.value = true
                }
            } else {
                // 录播使用轮询
                commentsPoolReactive.courseId = courseDetailReactive.id
                initComment()
            }
        }
    }

    function closeCommentEvent() {
        stopGetCommentTimer()
        stopPushCommentPool()
        commentsPoolReactive.list = []
        eventsPoolListRef.value = []
    }

    onBeforeUnmount(() => {
        if (courseDetailReactive.playType == CoursePlayType.Stream) {
            return
        }
        closeCommentEvent()
    })

    return {
        isUserBlockedRef,
        commentsPoolReactive,
        handleCommentSend,
        eventsPoolListRef,
        createCommentEvent,
        isKickedOutRef,
        closeCommentEvent,
        getIMComment
    }
}
```

---

## 四、API 接口定义

### 4.1 直播相关 API

```typescript
// src/services/api/stream.ts

import { defHttp } from "@/services"

const enum StreamApi {
    getLiveDetail = "/applet/live/answerDetail",
    getWebCourseDetail = '/applet/live/webAnswerDetail',
    answerQuestion = '/applet/answerQuestions',
    videoProcessV3 = '/applet/anchorPoint/videoProcessV3',
    getWatchSeconds = '/applet/getWatchSeconds',
    enterOrExitLive = '/applet/live/enterOrExitLive',
    courseSignIn = 'applet/signIn',
    getRTCToken = '/applet/course/getRtcToken',
    requestStreaming = '/applet/live/lienMai',
}

/**
 * 获取直播详情
 */
export function getLiveDetail(id: string) {
    return defHttp.post<{
        data: GetLiveDetailResponse
        timestamp: string
    }>({
        url: `${StreamApi.getLiveDetail}?id=${id}`,
        requestConfig: {
            isReturnRawResponse: true
        }
    })
}

/**
 * 网页看课答题详情
 */
export function getWebCourseDetail(id: string) {
    return defHttp.post<{
        data: GetLiveDetailResponse
        timestamp: string
    }>({
        url: `${StreamApi.getWebCourseDetail}?id=${id}`,
        requestConfig: {
            isReturnRawResponse: true
        }
    })
}

/**
 * 提交答题
 */
export interface AnswerQuestionsParams {
    courseId: string,
    shareId: string,
    dealerId: string,
    groupMgrId: string,
    createBy: string,
    videoCode: string,
    videoId: string,
    questionAnswerIds: Record<string, Array<string>>,
    wxappEntityId: string,
    playType: 0 | 1,
    completionSeconds?: number
}

export function answerQuestions(params: AnswerQuestionsParams) {
    return defHttp.post<AnswerQuestionsResponse>({
        url: StreamApi.answerQuestion,
        params: { data: params },
        requestConfig: {
            isReturnRawResponse: true
        }
    })
}

/**
 * 上传视频进度
 */
export interface NewVideoProcessParams {
    courseId: string,
    playFlag: 2,  // 持续播放类型
    shareId: string,
    wxappEntityId: string,
    createBy: string,
    groupMgrId: string,
    dealerId: string,
    videoPlayStartTime: string,
    videoPlayEndTime: string,
    courseStartDate: string,
    courseEndDate: string,
    isLiveCycle: 0 | 1,
    durationTime: number,
    videoId: string,
    periodPercent: number,
    periodInterval: number,
    courseType: 0 | 1,
    lastPosition: number
}

export function postVideoProcess(params: NewVideoProcessParams) {
    return defHttp.post({
        url: StreamApi.videoProcessV3,
        params: { data: params },
        options: { timeout: 30000 }
    })
}

/**
 * 获取观看秒数
 */
export function getWatchSeconds(params: {
    createBy: string,
    courseId: string
}) {
    return defHttp.post<number>({
        url: StreamApi.getWatchSeconds,
        params: { data: params }
    })
}

/**
 * 进入/退出直播间
 */
export function enterOrExitLive(courseTplId: string, entryOrExit: 0 | 1, isCloudStream = false) {
    return defHttp.get({
        url: isCloudStream ? StreamApi.enterOrExitCloudLive : StreamApi.enterOrExitLive,
        params: {
            courseTplId,
            entryOrExit
        }
    })
}

/**
 * 课程签到
 */
export const enum CourseSignInTypeEnum {
    successSignIn = 1,  // 签到成功
    signInPopup = 2     // 签到弹窗
}

export function courseSignIn(courseId: string, type: CourseSignInTypeEnum) {
    return defHttp.get({
        url: StreamApi.courseSignIn,
        params: {
            courseId,
            type
        }
    })
}

/**
 * 获取连麦 Token
 */
export function getRTCToken(courseTplId: string) {
    return defHttp.post<GetRTCTokenResp>({
        url: StreamApi.getRTCToken,
        params: { data: { courseTplId } }
    })
}

/**
 * 请求连麦
 */
export function requestStreaming(params: {
    courseTplId: string,
    nickName: string,
    img: string,
    memberId: string
}) {
    return defHttp.post({
        url: StreamApi.requestStreaming,
        params: { data: { ...params } }
    })
}
```

### 4.2 福袋相关 API

```typescript
// src/services/api/stream.ts (续)

const enum StreamLuckBagApi {
    get = "/applet/lottery/getLottery",
    join = "/applet/lottery/joinLottery",
    commit = "/applet/lottery/commitLotteryInfo",
    queryWinners = '/applet/lottery/queryWinners',
    queryParticipantsCount = '/applet/lottery/queryParticipantsCount'
}

/** 获取福袋 */
export function lotteryGet(courseTplId: string) {
    return defHttp.get({
        url: StreamLuckBagApi.get,
        params: { courseTplId },
        requestConfig: { isQueryParams: true }
    })
}

/** 参与福袋 */
export function lotteryJoin(params: any) {
    return defHttp.post({
        url: StreamLuckBagApi.join,
        params
    })
}

/** 提交领奖信息 */
export function lotteryCommit(params: any) {
    return defHttp.post({
        url: StreamLuckBagApi.commit,
        params
    })
}

/** 查询中奖名单 */
export function lotteryQueryWinners(lotteryId: string) {
    return defHttp.get({
        url: StreamLuckBagApi.queryWinners,
        params: { lotteryId },
        requestConfig: { isQueryParams: true }
    })
}

/** 获取参与人数 */
export function queryParticipantsCount(lotteryId: string) {
    return defHttp.get({
        url: StreamLuckBagApi.queryParticipantsCount,
        params: { lotteryId },
        requestConfig: { isQueryParams: true }
    })
}
```

### 4.3 抽奖相关 API

```typescript
// src/services/api/stream.ts (续)

const enum StreamLuckLotteryApi {
    winPrize = "/applet/live/tryWinPrize",
    prizeGetInfo = "/applet/live/prizeGetInfo",
    winPrizeInfo = '/applet/live/winPrizeInfo',
}

/** 触发中奖处理 */
export function tryWinPrize(params: any) {
    return defHttp.get({
        url: StreamLuckLotteryApi.winPrize,
        params,
        requestConfig: { isQueryParams: true }
    })
}

/** 获取当前中奖信息 */
export function winPrizeInfo(livePrizeId: string) {
    return defHttp.get({
        url: StreamLuckLotteryApi.winPrizeInfo,
        params: { livePrizeId }
    })
}

/** 填写中奖信息 */
export function commitPrizeGetInfo(params: any) {
    return defHttp.post({
        url: StreamLuckLotteryApi.prizeGetInfo,
        params
    })
}
```

---

## 五、权限控制体系

### 5.1 权限判断流程图

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              权限判断流程                                     │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  1. 检查课程状态 (resp.status)                                               │
│     └─ CourseStatusEnum.success → 进入正常流程                               │
│     └─ 其他状态 → 进入异常处理流程                                            │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    │                 │                 │
                    ▼                 ▼                 ▼
            ┌───────────┐      ┌───────────┐      ┌───────────┐
            │ noAuth    │      │ linkFail  │      │ kickoff   │
            │ (无权限)   │      │ (链接失效) │      │ (被踢出)  │
            └───────────┘      └───────────┘      └───────────┘
                    │                 │                 │
                    ▼                 ▼                 ▼
            ┌───────────┐      ┌───────────┐      ┌───────────┐
            │ 刷新用户   │      │ 跳转异常   │      │ 跳转异常   │
            │ 信息尝试   │      │ 页面 9004  │      │ 页面       │
            └───────────┘      └───────────┘      └───────────┘
```

### 5.2 权限与 UI 展示对应关系

| 状态码 | 状态名称 | UI 表现 | 用户操作 |
|--------|---------|---------|---------|
| 0 | success | 正常播放 | 可观看、答题、互动 |
| 2 | noAuth | 显示提示 + 客服二维码 | 需联系群管 |
| 4 | linkFail | 异常页面 | 需重新获取链接 |
| 7 | courseNotStreaming | 等待提示 | 等待开播 |
| 9 | kickoff | 踢出提示 | 被禁止观看 |
| 11 | notConfirm | 确认提示 + 客服二维码 | 需确认身份 |
| 18 | FECountDown | 倒计时页面 | 等待开始时间 |
| 1001 | FEExpriration | 过期提示 | 需重新获取链接 |

### 5.3 Token 管理

```typescript
// src/stores/modules/user.ts

import { defineStore } from 'pinia'
import { RoleTypeEnum } from '@/enums/role'

export const useUserStore = defineStore('user', {
    state: () => ({
        token: '',
        userInfo: {
            id: '',
            type: RoleTypeEnum.Member,
            status: 0,
            groupMgrId: '',
            dealerId: '',
            name: '',
            avatarImg: '',
            mobile: '',
            money: 0,
        }
    }),
    actions: {
        setToken(token: string | null, appId?: string) {
            this.token = token || ''
            // 存储到缓存
            tokenStorage.set(token)
        },
        setUserInfo(userInfo: Partial<UserInfo>) {
            this.userInfo = { ...this.userInfo, ...userInfo }
        }
    }
})
```

---

## 六、功能模块总览

### 核心功能

```
┌─────────────────────────────────────────────────────────────┐
│                      Exam 直播模块                           │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │  播放器模块  │  │  评论模块   │  │  答题模块   │         │
│  │  (直播/点播) │  │  (腾讯IM)   │  │  (考核)    │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │  抽奖模块   │  │  福袋模块   │  │  商城模块   │         │
│  │  (转盘)     │  │  (参与领取) │  │  (商品订单) │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │  签到模块   │  │  红包模块   │  │  连麦模块   │         │
│  │  (随机签到) │  │  (完播奖励) │  │  (RTC)     │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
└─────────────────────────────────────────────────────────────┘
```

### 技术栈对照

| 分类 | H5 实现 | 小程序替代方案 |
|------|---------|---------------|
| **直播播放器** | `veplayer-stream` (火山引擎) | `live-player` / 火山小程序 SDK |
| **点播播放器** | `veplayer-VOD` | `video` 组件 + 火山点播 SDK |
| **IM 通信** | `tim-js-sdk` (腾讯 IM) | `tim-wx-sdk` (小程序版) |
| **实时通信** | `socket.io-client` | `uni.connectSocket` |
| **连麦** | `@volcengine/rtc` | 火山 RTC 小程序 SDK |
| **UI 组件** | `vant` (Vue 3) | `vant-weapp` / `uni-ui` |
| **状态管理** | `pinia` | `pinia` (uni-app 支持) |

---

## 七、迁移方案建议

### 推荐方案: 重新实现

| 维度 | 说明 |
|------|------|
| **理由** | 技术栈差异大、代码复用率低、长期维护性更好 |
| **可复用** | API 接口、业务流程、数据结构、Hooks 逻辑 |
| **需重写** | UI 组件、播放器集成、IM SDK 集成 |

### 实施步骤

1. **阶段 1**: 基础架构 - 播放器 + 评论
2. **阶段 2**: 核心互动 - 答题 + 签到
3. **阶段 3**: 营销功能 - 抽奖 + 福袋 + 商城
4. **阶段 4**: 高级功能 - 连麦 + 红包

---

## 八、快速开始

1. 阅读 [架构分析](./01-architecture.md) 了解整体设计
2. 阅读 [API 接口](./09-api-reference.md) 了解接口定义
3. 根据需要查阅各模块详细文档

---

## 联系方式

如有疑问，请联系项目负责人。
