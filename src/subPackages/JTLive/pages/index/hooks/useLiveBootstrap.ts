/**
 * @module pages/index/hooks/useLiveBootstrap
 * @description 直播页初始化前置数据 Hook - 系统变量、参数解析、课程详情获取
 * @author JTLive Team
 * @date 2026-04-06
 * @version 1.0.0
 *
 * @description
 * 负责把直播页进入前必须准备好的数据串起来，包括系统变量、state/liveId 解析、
 * 课程详情获取、时间校准、用户刷新、直播房间配置填充。
 *
 * @features
 * - 系统变量：initSystemVar 获取直播初始化必需字段
 * - 参数解析：resolveInitParams 优先级为 state/短链/缓存/liveId
 * - 课程详情：loadLiveDetail 拆分为课程详情/房间配置/进度恢复字段
 * - 状态映射：assignCourseStatus 处理会员审核、前端倒计时等规则
 * - 进度恢复：getWatchSeconds 恢复历史观看进度
 * - 时间校准：calcDiff 同步服务器时间
 * - 响应式状态：liveSystemVarReactive/liveRoomConfigReactive/liveCourseDetailReactive
 *
 * @exports
 * - liveSystemVarReactive: 系统变量响应式对象
 * - liveRoomConfigReactive: 房间配置响应式对象
 * - liveCourseDetailReactive: 课程详情响应式对象
 * - initSystemVar: 获取系统变量
 * - resolveInitParams: 解析初始化参数
 * - loadLiveDetail: 加载直播详情
 * - resetBootstrapState: 重置状态
 * - getJTLiveStatusMessage: 获取状态文案
 */

import dayjs from 'dayjs';
import { reactive } from 'vue';
import { SystemVarEnum } from '@/enum/S/systemVar';
import { getSystemVarValueByList, getUserIpInfo } from '@/services/api/S/system';
import { getActualState, getOfficialState, refreshUserInfo } from '@/services/api/S/account';
import { getLiveDetail, getWatchSeconds } from '@/services/api/S/stream';
import { useUserStoreWithoutSetup } from '@/stores/S/user';
import { createCacheStorage } from '@/utils/cache/storage';
import { getRandomValByRange } from '@/utils/S/commonUtils';
import { CacheConfig } from '@/utils/S/cache/config';
import { checkMemberLoginBan } from '@/utils/S/memberLoginBanUtils';
import { CourseStatusEnum, RoomStyleEnum } from '@/subPackages/JTLive/types/course';
import { RoleTypeEnum } from '@/subPackages/JTLive/types/role';
import type {
  JTLiveCourseDetail,
  JTLiveManagementInfo,
  JTLiveResolvedParams,
  JTLiveRoomConfig,
  JTLiveSystemVar
} from '@/subPackages/JTLive/types/room';
import { useLocalTimeCalibration } from '@/subPackages/JTLive/hooks/useLocalTimeCalibration';
import { normalizeQuestionList, resolveQuestionTriggerSeconds } from '@/subPackages/JTLive/utils/question';
import { isShortLinkState, isWebCourseState } from '@/utils/JTLive/state';
import { reportAegisEventCustom } from '@/utils/monitor';

function convertToISO8601CST(dateTimeString: string) {
  if (!dateTimeString) return '';

  let isoString = dateTimeString.replace(' ', 'T');
  if (!isoString.includes('.')) {
    isoString += '.000';
  }
  isoString += '+08:00';
  return isoString;
}

function toCourseTimeTimestamp(dateTimeString: string) {
  if (!dateTimeString) {
    return 0;
  }

  return new Date(convertToISO8601CST(dateTimeString)).getTime();
}

function resolvePlaybackInitReason(params: {
  playType: unknown;
  hasLivePlayback: unknown;
  livePlaybackUrl: unknown;
  playStartTime: string;
  playEndTime: string;
  linkExpireDate: string;
  nowTimestamp: number;
}) {
  const playbackUrl = toSafeString(params.livePlaybackUrl).trim();
  if (normalizeBinaryFlag(params.playType, 1) !== 1 || !playbackUrl) {
    return '';
  }

  // 回放未就绪时不应切换到回放源
  if (normalizeBinaryFlag(params.hasLivePlayback, 0) !== 1) {
    return '';
  }

  const liveEndTimestamp = toCourseTimeTimestamp(params.playEndTime);
  if (liveEndTimestamp > 0 && params.nowTimestamp >= liveEndTimestamp) {
    return 'course-ended';
  }

  const liveStartTimestamp = toCourseTimeTimestamp(params.playStartTime);
  const linkExpireTimestamp = dayjs(params.linkExpireDate).valueOf();
  if (
    liveStartTimestamp > 0 &&
    params.nowTimestamp >= liveStartTimestamp &&
    linkExpireTimestamp > 0 &&
    params.nowTimestamp >= linkExpireTimestamp
  ) {
    return 'live-link-expired';
  }

  // 直播回放已就绪：服务端标记 hasLivePlayback=1 表示回放地址可用，
  // 此时优先使用回放源，避免直播流不可用导致播放失败。
  return 'playback-ready';
}

async function restoreWatchSecIfNeeded(params: {
  resolvedStatus: CourseStatusEnum;
  roleType: RoleTypeEnum;
  userId: string;
  courseId: string;
  currentWatchSec: number;
  force?: boolean;
}) {
  const {
    resolvedStatus,
    roleType,
    userId,
    courseId,
    currentWatchSec,
    force = false,
  } = params;

  if (
    resolvedStatus !== CourseStatusEnum.success
    || roleType !== RoleTypeEnum.Member
    || !userId
    || !courseId
  ) {
    console.log('[useLiveBootstrap] 跳过 watchSec 恢复：当前状态不需要恢复', {
      resolvedStatus,
      roleType,
      hasUserId: !!userId,
      hasCourseId: !!courseId,
      currentWatchSec,
    });
    return Math.max(0, Number(currentWatchSec || 0));
  }

  const normalizedCurrentWatchSec = Math.max(0, Number(currentWatchSec || 0));
  if (!force && normalizedCurrentWatchSec > 0) {
    console.log('[useLiveBootstrap] 复用现有 watchSec 基线，跳过远端恢复', {
      courseId,
      currentWatchSec: normalizedCurrentWatchSec,
    });
    return normalizedCurrentWatchSec;
  }

  try {
    const watchSec = await getWatchSeconds({
      createBy: userId,
      courseId
    });

    const restoredWatchSec = Math.max(
      normalizedCurrentWatchSec,
      Math.max(0, Number(watchSec || 0))
    );

    console.log('[useLiveBootstrap] watchSec 恢复完成', {
      courseId,
      force,
      currentWatchSec: normalizedCurrentWatchSec,
      serverWatchSec: Math.max(0, Number(watchSec || 0)),
      restoredWatchSec,
    });

    return restoredWatchSec;
  } catch {
    console.warn('[useLiveBootstrap] watchSec 恢复失败，回退到当前基线', {
      courseId,
      force,
      currentWatchSec: normalizedCurrentWatchSec,
    });
    return normalizedCurrentWatchSec;
  }
}

const initSystemVar: JTLiveSystemVar = {
  maxResetCount: 3,
  canReset: false,
  ongoingUpdateTimeMin: 30,
  ongoingUpdateTimeMax: 60,
  isCanAnswerWhenCompleted: true,
  isShowExamMgrInfo: true,
  allowAnswerAfterPlayEndTime: true,
  isCanEnterCourseWhenExpired: true,
  isOpenMall: false,
  isOpenExclusive: false,
  liveCommentSendIntervalTime: 10,
  isShowHbAmount: true,
  limitMemberMoney: false,
  memberMoneyUpperLimit: 0
};

const initRoomConfig: JTLiveRoomConfig = {
  userId: '',
  roleType: RoleTypeEnum.Member,
  roomStyle: RoomStyleEnum.NotReady,
  enableComment: 0,
  displayCourseDetail: 0,
  frontSupportShareTop: 0,
  commentMaxLength: 50,
  autoPlay: 0,
  displayProgress: 0,
  enablePause: 0,
  randomPauseTime: 0,
  ongoingTimeSecond: 40,
  ongoingTimeSecondMin: 30,
  ongoingTimeSecondMax: 60,
  periodPercent: 100,
  isLiveCycle: 0,
  intervalTime: 600,
  isStreamCycleMode: false,
  hangUpEnable: false,
  hangUpMinMinutes: 0,
  hangUpMaxMinutes: 0,
  hangUpTips: ''
};

const initCourseDetail: JTLiveCourseDetail = {
  id: '',
  courseId: '',
  title: '',
  shareName: '课程介绍',
  img: '',
  shareDesc: '',
  advertising: '',
  isCorrect: false,
  questionList: [],
  isOpenCoupon: 0,
  hasLivePlayback: 0,
  // 直播断流或结束后，优先切到这条回放地址继续播放。
  livePlaybackUrl: '',
  frontSignIn: 0,
  frontRandomSignInCount: 0,
  frontPopUpSignInCount: 0,
  frontNowSignInCount: 0,
  isShowProduct: 1,
  productSwitch: 0,
  productPosition: 1,
  productShowTime: 5,
  status: CourseStatusEnum.idle,
  mediaSrc: '',
  playType: 1,
  playStartTime: '',
  playEndTime: '',
  liveStreamingStart: '',
  liveStreamingEnd: '',
  duration: 0,
  answerCount: -1,
  watchSec: 0,
  dealerId: '',
  groupMgrId: '',
  gmName: '',
  linkExpireDate: '',
  studioOperateInfoId: '',
  studioOperateInfoDTO: null,
  shareId: '',
  activityId: '',
  campPeriodId: '',
  courseTplId: '',
  exclusiveLinkUrl: '',
  imGroupId: '',
  isMute: false,
  isAllMute: false,
  isCloudStream: false,
  cloudStreamSendInterval: 10,
  questionTriggerSeconds: 0,
  completionTime: 0,
  videoEntityId: '',
  videoCode: '',
  lastPosition: 0,
  minVirtualNum: 0,
  maxVirtualNum: 0
};

const liveSystemVarReactive = reactive<JTLiveSystemVar>({ ...initSystemVar });
const liveRoomConfigReactive = reactive<JTLiveRoomConfig>({ ...initRoomConfig });
const liveCourseDetailReactive = reactive<JTLiveCourseDetail>({ ...initCourseDetail });

const socialUserStore = useUserStoreWithoutSetup();

function normalizeBoolean(value: unknown) {
  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    return value === 1;
  }

  if (typeof value === 'string') {
    const normalizedValue = value.trim().toLowerCase();
    return (
      normalizedValue === 'true' || normalizedValue === '1' || normalizedValue === 'yes' || normalizedValue === 'on'
    );
  }

  return false;
}

function normalizeBinaryFlag(value: unknown, defaultValue: 0 | 1 = 0): 0 | 1 {
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }

  if (typeof value === 'number') {
    if (Number.isNaN(value)) {
      return defaultValue;
    }

    return value === 1 ? 1 : 0;
  }

  if (typeof value === 'string') {
    const normalizedValue = value.trim().toLowerCase();

    if (!normalizedValue) {
      return defaultValue;
    }

    if (
      normalizedValue === '1' ||
      normalizedValue === 'true' ||
      normalizedValue === 'yes' ||
      normalizedValue === 'on'
    ) {
      return 1;
    }

    if (
      normalizedValue === '0' ||
      normalizedValue === 'false' ||
      normalizedValue === 'no' ||
      normalizedValue === 'off'
    ) {
      return 0;
    }

    const numericValue = Number(normalizedValue);
    if (!Number.isNaN(numericValue)) {
      return numericValue === 1 ? 1 : 0;
    }
  }

  return defaultValue;
}

function toSafeString(value: unknown) {
  return value == null ? '' : String(value);
}

function normalizeRoleType(value: unknown) {
  const roleType = Number(value || RoleTypeEnum.Member);
  return Number.isFinite(roleType) ? (roleType as RoleTypeEnum) : RoleTypeEnum.Member;
}

function normalizeManagementInfo(value: any): JTLiveManagementInfo | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  return {
    name: toSafeString(value.name),
    contactInfo: toSafeString(value.contactInfo),
    orgName: toSafeString(value.orgName),
    orgCreditCode: toSafeString(value.orgCreditCode),
    provinceCode: toSafeString(value.provinceCode),
    cityCode: toSafeString(value.cityCode),
    districtCode: toSafeString(value.districtCode),
    detailAddress: toSafeString(value.detailAddress)
  };
}

function shouldUseFrontCountDown(rawStatus: number) {
  return rawStatus === CourseStatusEnum.success || rawStatus === CourseStatusEnum.courseNotStreaming;
}

/**
 * 对后端课程状态做前端二次映射。
 *
 * @description
 * 主要处理两类业务分支：
 * - 会员未审核时，将 `noAuth` 映射为 `notConfirm`
 * - 课程未开始时，前端直接给出 `FECountDown`
 */
function assignCourseStatus(rawStatus: number, playStartTime: string, nowTimestamp: number) {
  if (rawStatus === CourseStatusEnum.noAuth && socialUserStore.userInfo?.status === 4) {
    return CourseStatusEnum.notConfirm;
  }

  if (
    shouldUseFrontCountDown(rawStatus) &&
    normalizeRoleType(socialUserStore.userInfo?.type) === RoleTypeEnum.Member &&
    playStartTime &&
    new Date(convertToISO8601CST(playStartTime)).getTime() > nowTimestamp
  ) {
    return CourseStatusEnum.FECountDown;
  }

  return rawStatus as CourseStatusEnum;
}

function syncOfficialState(officialState: any, resolvedState: string) {
  if (!officialState || typeof officialState !== 'object') {
    return;
  }

  const currentOfficialState: any = socialUserStore.officialState || {};
  socialUserStore.setOfficialState({
    ...currentOfficialState,
    ...officialState,
    appId: toSafeString(officialState.wxappid || currentOfficialState.appId).trim(),
    state: resolvedState
  } as any);
  socialUserStore.setCourseState(resolvedState);
}

async function checkCurrentMemberLoginBan() {
  // const currentUserInfo = socialUserStore.userInfo
  // if (normalizeRoleType(currentUserInfo?.type) !== RoleTypeEnum.Member) {
  //   return false
  // }

  // try {
  //   const ipInfo = await getUserIpInfo()
  //   return await checkMemberLoginBan(currentUserInfo, ipInfo, true)
  // }
  // catch (error) {
  //   return false
  // }
  return false;
}

function resolveStateForOfficialLookup(state: string) {
  if (state.startsWith('QrLink_')) {
    const dpStorage = createCacheStorage(CacheConfig.DPConfig);
    const dpConfig = dpStorage.get() || {};
    return toSafeString(dpConfig.state);
  }

  return state;
}

export function getJTLiveStatusMessage(status: CourseStatusEnum, detail = liveCourseDetailReactive) {
  switch (status) {
    case CourseStatusEnum.success:
      return '';
    case CourseStatusEnum.FECountDown:
    case CourseStatusEnum.courseNotStreaming:
      return detail.playStartTime ? `直播暂未开始，开始时间：${detail.playStartTime}` : '直播暂未开始';
    case CourseStatusEnum.noAuth:
      return liveSystemVarReactive.isShowExamMgrInfo && detail.gmName
        ? `当前无观看权限，请联系 ${detail.gmName}`
        : '当前无观看权限';
    case CourseStatusEnum.notConfirm:
      return '当前账号待审核，暂时无法观看';
    case CourseStatusEnum.block:
      return '当前账号已被限制观看';
    case CourseStatusEnum.kickoff:
      return '您已被移出当前直播间';
    case CourseStatusEnum.FEExpriration:
    case CourseStatusEnum.expriration:
    case CourseStatusEnum.linkFail:
      return '当前链接已过期';
    case CourseStatusEnum.groupMgrDeleted:
      return '当前客服关系已失效，请联系管理员';
    case CourseStatusEnum.notMember:
      return '当前账号无权观看该直播';
    case CourseStatusEnum.notAvaiable:
      return '当前链接仅限指定会员观看';
    case CourseStatusEnum.notFound:
      return '当前课程不存在或已删除';
    case CourseStatusEnum.closeRegister:
      return '当前课程报名已截止';
    default:
      return '当前课程状态不可播放，请稍后重试';
  }
}

export function useLiveBootstrap() {
  const { calcDiff, getDateAfterCalibration } = useLocalTimeCalibration();

  /**
   * 获取初始化阶段需要的系统变量。
   *
   * @description
   * 这里只拉直播初始化必需字段，不把录播/商城的全部配置都灌进来。
   */
  async function initSystemVar() {
    const [
      maxCountResp,
      canResetResp,
      minResp,
      maxResp,
      canAnswerWhenCompletedResp,
      showMgrResp,
      allowAfterEndResp,
      canEnterExpiredResp,
      isOpenMallResp,
      isOpenExclusiveResp,
      commentIntervalResp,
      isShowHbAmountResp,
      limitMemberMoneyResp,
      memberMoneyUpperLimitResp
    ] = await getSystemVarValueByList([
      SystemVarEnum.ErrorAnswerMaxCount,
      SystemVarEnum.IsCanExamResetByMaxTime,
      SystemVarEnum.ongoingUpdateTimeMin,
      SystemVarEnum.ongoingUpdateTimeMax,
      SystemVarEnum.isCanAnswerWhenCompleted,
      SystemVarEnum.isShowExamMgrInfo,
      SystemVarEnum.allowAnswerAfterPlayEndTime,
      SystemVarEnum.isCanEnterCourseWhenExpired,
      SystemVarEnum.isOpenMall,
      SystemVarEnum.isOpenExclusiveLink,
      SystemVarEnum.liveCommentSendIntervalTime,
      SystemVarEnum.isShowHbAmount,
      SystemVarEnum.limitMemberMoney,
      SystemVarEnum.memberMoneyUpperLimit
    ]);

    liveSystemVarReactive.maxResetCount = Number(maxCountResp?.value || 3);
    liveSystemVarReactive.canReset = normalizeBoolean(canResetResp?.value);
    liveSystemVarReactive.ongoingUpdateTimeMin = Number(minResp?.value || 30);
    liveSystemVarReactive.ongoingUpdateTimeMax = Number(maxResp?.value || 60);
    liveSystemVarReactive.isCanAnswerWhenCompleted = normalizeBoolean(canAnswerWhenCompletedResp?.value);
    liveSystemVarReactive.isShowExamMgrInfo = normalizeBoolean(showMgrResp?.value);
    liveSystemVarReactive.allowAnswerAfterPlayEndTime = normalizeBoolean(allowAfterEndResp?.value);
    liveSystemVarReactive.isCanEnterCourseWhenExpired = normalizeBoolean(canEnterExpiredResp?.value);
    liveSystemVarReactive.isOpenMall = normalizeBoolean(isOpenMallResp?.value);
    liveSystemVarReactive.isOpenExclusive = normalizeBoolean(isOpenExclusiveResp?.value);
    liveSystemVarReactive.liveCommentSendIntervalTime = Number(commentIntervalResp?.value ?? 10);
    liveSystemVarReactive.isShowHbAmount = normalizeBoolean(isShowHbAmountResp?.value);
    liveSystemVarReactive.limitMemberMoney = normalizeBoolean(limitMemberMoneyResp?.value);
    liveSystemVarReactive.memberMoneyUpperLimit = Number(memberMoneyUpperLimitResp?.value || 0);

    liveRoomConfigReactive.ongoingTimeSecond = getRandomValByRange(
      liveSystemVarReactive.ongoingUpdateTimeMin,
      liveSystemVarReactive.ongoingUpdateTimeMax
    );
    liveRoomConfigReactive.ongoingTimeSecondMin = liveSystemVarReactive.ongoingUpdateTimeMin;
    liveRoomConfigReactive.ongoingTimeSecondMax = liveSystemVarReactive.ongoingUpdateTimeMax;
  }

  /**
   * 解析直播进入参数。
   *
   * @description
   * 优先级为：
   * 1. state/短链
   * 2. 当前缓存的 officialState.courseDto
   * 3. 直接传入的 liveId（兜底）
   */
  async function resolveInitParams(params: JTLiveResolvedParams): Promise<JTLiveResolvedParams> {
    const normalizedState = toSafeString(params.state).trim();
    const previousMiniProgramState = toSafeString(socialUserStore.miniProgramState);
    const previousOfficialState = toSafeString(socialUserStore.officialState?.state);
    if (normalizedState) {
      socialUserStore.setMiniProgramState(normalizedState);
    }

    const cachedCourseDto = socialUserStore.officialState?.courseDto;
    if (isWebCourseState(normalizedState)) {
      return createWebStateResolvedParams(cachedCourseDto, params, normalizedState);
    }

    const isMatchedCachedState =
      normalizedState && (previousMiniProgramState === normalizedState || previousOfficialState === normalizedState);
    const preferredCachedState = resolvePreferredState(normalizedState, previousOfficialState);

    if (isMatchedCachedState && cachedCourseDto?.id) {
      if (isWebCourseState(preferredCachedState)) {
        return createWebStateResolvedParams(cachedCourseDto, params, preferredCachedState);
      }

      return createResolvedParams(cachedCourseDto, params, preferredCachedState);
    }

    if (isShortLinkState(normalizedState)) {
      let actualState = normalizedState;
      if (normalizedState.startsWith('sg_')) {
        const actualStateResp: any = await getActualState(normalizedState);
        actualState = actualStateResp?.state || '';
      } else {
        actualState = resolveStateForOfficialLookup(normalizedState);
      }

      if (!actualState) {
        throw new Error('无法解析直播链接');
      }

      const officialState: any = await getOfficialState(actualState);
      const courseDto = officialState?.courseDto;

      if (!courseDto?.id) {
        throw new Error('直播参数缺失，请重新进入');
      }

      syncOfficialState(officialState, actualState);

      if (isWebCourseState(actualState)) {
        return createWebStateResolvedParams(courseDto, params, actualState);
      }

      return createResolvedParams(courseDto, params, normalizedState);
    }

    if (params.liveId) {
      return {
        liveId: toSafeString(params.liveId),
        courseTplId: toSafeString(params.courseTplId),
        imGroupId: toSafeString(params.imGroupId),
        endTime: toSafeString(params.endTime),
        state: normalizedState
      };
    }

    throw new Error('缺少直播ID，请从正确入口进入');
  }

  function createWebStateResolvedParams(
    courseDto: Record<string, any> | undefined,
    params: JTLiveResolvedParams,
    state: string
  ): JTLiveResolvedParams {
    return {
      liveId: state,
      courseTplId: toSafeString(courseDto?.courseTplId || params.courseTplId),
      imGroupId: toSafeString(courseDto?.imGroupId || params.imGroupId),
      endTime: toSafeString(courseDto?.endTime || params.endTime),
      state
    };
  }

  function resolvePreferredState(currentState: string, fallbackState: string) {
    if (isShortLinkState(currentState) && isWebCourseState(fallbackState)) {
      return fallbackState;
    }

    return currentState;
  }

  function createResolvedParams(
    courseDto: Record<string, any>,
    params: JTLiveResolvedParams,
    state: string
  ): JTLiveResolvedParams {
    return {
      liveId: toSafeString(courseDto.id || params.liveId),
      courseTplId: toSafeString(courseDto.courseTplId || params.courseTplId),
      imGroupId: toSafeString(courseDto.imGroupId || params.imGroupId),
      endTime: toSafeString(courseDto.endTime || params.endTime),
      state
    };
  }

  /**
   * 在特定场景下刷新当前会员信息。
   *
   * @description
   * 主要用于直播详情返回 `noAuth` 或用户归属群管异常时，
   * 及时把最新的会员/群管关系同步到本地 Store。
   */
  async function refreshCurrentUserIfNeeded(status: CourseStatusEnum) {
    const currentUserInfo = socialUserStore.userInfo || {};
    const isMember = normalizeRoleType(currentUserInfo.type) === RoleTypeEnum.Member;
    const noGroupMgr = !currentUserInfo.groupMgrId || currentUserInfo.groupMgrId == 1000;

    if (!isMember) {
      return;
    }

    if (status === CourseStatusEnum.noAuth || noGroupMgr) {
      const latestUserInfo: any = await refreshUserInfo();
      if (latestUserInfo?.token) {
        socialUserStore.setToken(
          latestUserInfo.token,
          socialUserStore.officialState?.corpId && socialUserStore.officialState?.agentId
            ? socialUserStore.officialState.corpId
            : socialUserStore.officialState?.appId
        );
      }
      socialUserStore.setUserInfo({
        ...currentUserInfo,
        ...latestUserInfo,
        name: latestUserInfo?.nickName ?? currentUserInfo.name,
        avatarImg: latestUserInfo?.img ?? currentUserInfo.avatarImg
      });
    }
  }

  /**
   * 加载直播详情并同步到 JTLive 响应式状态。
   *
   * @description
   * 这是初始化阶段的核心步骤，负责把后端课程数据拆成：
   * - 课程详情状态
   * - 房间配置状态
   * - 进度恢复所需字段
   */
  async function loadLiveDetail(courseId: string, state?: string) {
    liveRoomConfigReactive.userId = toSafeString(socialUserStore.userInfo?.id);
    liveRoomConfigReactive.roleType = normalizeRoleType(socialUserStore.userInfo?.type);

    const webCourseState = isWebCourseState(state) ? toSafeString(state).trim() : '';
    const rawData: any = webCourseState ? await getLiveDetail(webCourseState) : await getLiveDetail(courseId);
    const resp = rawData?.data || {};

    calcDiff(Number(rawData?.timestamp || Date.now()));
    await refreshCurrentUserIfNeeded(resp.status as CourseStatusEnum);
    liveRoomConfigReactive.userId = toSafeString(socialUserStore.userInfo?.id);
    liveRoomConfigReactive.roleType = normalizeRoleType(socialUserStore.userInfo?.type);
    const isMemberLoginBanned = await checkCurrentMemberLoginBan();

    const playStartTime = resp.playType === 0 ? resp.playStartTime : resp.liveStreamingStart;
    const playEndTime = resp.playType === 0 ? resp.playEndTime : resp.liveStreamingEnd;
    const nowTimestamp = getDateAfterCalibration().getTime();
    // 页面最终消费的是“前端归一化状态”，这里把登录限制、前端倒计时等规则一次性叠加完成。
    const resolvedStatus = isMemberLoginBanned
      ? CourseStatusEnum.block
      : assignCourseStatus(resp.status, playStartTime, nowTimestamp);
    const canUseMediaSource =
      resolvedStatus === CourseStatusEnum.success || liveRoomConfigReactive.roleType !== RoleTypeEnum.Member;
    const playbackInitReason = resolvePlaybackInitReason({
      playType: resp.playType,
      hasLivePlayback: resp.hasLivePlayback,
      livePlaybackUrl: resp.livePlaybackUrl,
      playStartTime,
      playEndTime,
      linkExpireDate: toSafeString(resp.linkExpireDate),
      nowTimestamp
    });

    liveCourseDetailReactive.id = toSafeString(resp.courseId || resp.id || courseId);
    liveCourseDetailReactive.courseId = liveCourseDetailReactive.id;
    // 公共字段映射（课程详情 + 房间配置）
    applyCourseDetailFromResp(resp);
    // 初始化阶段独有的字段（status / mediaSrc / playType 不走公共映射）
    liveCourseDetailReactive.status = resolvedStatus;
    liveCourseDetailReactive.mediaSrc = canUseMediaSource
      ? toSafeString(resp.playType === 0 ? resp.cdnMediaPath : resp.pullUrl)
      : '';
    liveCourseDetailReactive.playType = normalizeBinaryFlag(resp.playType, 1);

    // 直播结束或直播流链接已过期时，如果回放地址已就绪，则初始化直接走回放源。
    if (canUseMediaSource && playbackInitReason) {
      liveCourseDetailReactive.mediaSrc = liveCourseDetailReactive.livePlaybackUrl;
      // playType 由服务端决定，客户端不应修改
      liveRoomConfigReactive.isStreamCycleMode = true;
    }

    // 初始化阶段独有的后处理：groupMgrId 回退到用户信息
    if (!liveCourseDetailReactive.groupMgrId) {
      liveCourseDetailReactive.groupMgrId = toSafeString(socialUserStore.userInfo?.groupMgrId);
    }

    // 仅 success 状态恢复观看进度，非播放状态（未开播/无权限等）跳过。
    // 使用 max(已有值, 服务端值) 保底，避免回放切换/重进时基线被旧值覆盖回退。
    liveCourseDetailReactive.watchSec = await restoreWatchSecIfNeeded({
      resolvedStatus,
      roleType: liveRoomConfigReactive.roleType,
      userId: liveRoomConfigReactive.userId,
      courseId: liveCourseDetailReactive.id,
      currentWatchSec: liveCourseDetailReactive.watchSec,
      force: true,
    });

    const isUsingLivePlayback =
      liveCourseDetailReactive.hasLivePlayback === 1 &&
      liveCourseDetailReactive.mediaSrc === liveCourseDetailReactive.livePlaybackUrl;

    if (
      liveCourseDetailReactive.linkExpireDate &&
      liveCourseDetailReactive.status === CourseStatusEnum.success &&
      !isUsingLivePlayback
    ) {
      const expireTimestamp = dayjs(liveCourseDetailReactive.linkExpireDate).valueOf();
      if (getDateAfterCalibration().valueOf() > expireTimestamp) {
        // 过期判断放在 watchSec 恢复之后，避免“已观看过”的用户被提前挡在状态页外。
        if (liveSystemVarReactive.isCanEnterCourseWhenExpired) {
          const watchedStorage = createCacheStorage(CacheConfig.IsWatched);
          const watched = watchedStorage.get(liveCourseDetailReactive.id);
          if (!watched && !liveCourseDetailReactive.watchSec) {
            liveCourseDetailReactive.status = CourseStatusEnum.FEExpriration;
            liveCourseDetailReactive.mediaSrc = '';
          }
        } else {
          liveCourseDetailReactive.status = CourseStatusEnum.FEExpriration;
          liveCourseDetailReactive.mediaSrc = '';
        }
      }
    }

    // ✅ isStreamCycleMode 计算逻辑：
    // 1. 直播回放模式：已在前面的 playbackInitReason 分支设置（直播已结束时）
    // 2. 录播/伪直播模式：playType === 0 + stream风格 + isLiveCycle === 1
    // 如果前面已设置为 true（回放模式），则不再覆盖
    if (!liveRoomConfigReactive.isStreamCycleMode) {
      liveRoomConfigReactive.isStreamCycleMode =
        liveCourseDetailReactive.playType === 0 &&
        liveRoomConfigReactive.roomStyle === RoomStyleEnum.stream &&
        liveRoomConfigReactive.isLiveCycle === 1 &&
        liveRoomConfigReactive.roleType === RoleTypeEnum.Member;
    }

    return liveCourseDetailReactive;
  }

  /**
   * 将后端课程详情响应映射到前端响应式对象。
   *
   * @description
   * 被 loadLiveDetail（初始化）和 refreshLiveDetailForPlayback（回放刷新）共用，
   * 通过 options 控制哪些字段需要跳过或覆盖。
   *
   * @param resp 后端课程详情原始数据
   * @param options.skipPlaybackFields 跳过 mediaSrc/playType/status（回放刷新时由 applyPlaybackState 统一处理）
   * @param options.skipProductFields 跳过 productSwitch/isShowProduct/isOpenCoupon（回放期间保持直播时的开关状态）
   * @param options.forcePlayback 强制使用 IM 事件携带的回放地址（overrides.hasLivePlayback=1, livePlaybackUrl）
   */
  function applyCourseDetailFromResp(
    resp: Record<string, any>,
    options?: {
      skipPlaybackFields?: boolean;
      skipProductFields?: boolean;
      forcePlayback?: { playbackUrl: string };
    }
  ) {
    const playStartTime = resp.playStartTime;
    const playEndTime = resp.playEndTime;

    // 课程基本信息
    liveCourseDetailReactive.title = toSafeString(resp.title);
    liveCourseDetailReactive.shareName = toSafeString(resp.shareName || '课程介绍');
    liveCourseDetailReactive.img = toSafeString(resp.img);
    liveCourseDetailReactive.shareDesc = toSafeString(resp.shareDesc);
    liveCourseDetailReactive.advertising = toSafeString(resp.advertising);
    liveCourseDetailReactive.isCorrect = !!resp.isCorrect;
    liveCourseDetailReactive.questionList = normalizeQuestionList(resp.appletQuestionDtos);
    liveCourseDetailReactive.frontSignIn = Number(resp.frontSignIn ?? 0) as 0 | 1;
    liveCourseDetailReactive.frontRandomSignInCount = Number(resp.frontRandomSignInCount || 0);
    liveCourseDetailReactive.frontPopUpSignInCount = Number(resp.frontPopUpSignInCount || 0);
    liveCourseDetailReactive.frontNowSignInCount = Number(resp.frontNowSignInCount || 0);
    liveCourseDetailReactive.productPosition = normalizeBinaryFlag(resp.productPosition, 1);
    liveCourseDetailReactive.productShowTime = Number(resp.productShowTime || 5);
    liveCourseDetailReactive.playStartTime = toSafeString(playStartTime);
    liveCourseDetailReactive.playEndTime = toSafeString(playEndTime);
    liveCourseDetailReactive.liveStreamingStart = toSafeString(resp.liveStreamingStart);
    liveCourseDetailReactive.liveStreamingEnd = toSafeString(resp.liveStreamingEnd);
    // 时长/答题次数等关键字段：仅在后端返回有效值时覆盖，防止回放接口数据缺失清空原有值
    const newDuration = Number(resp.seconds || 0);
    if (newDuration > 0) {
      liveCourseDetailReactive.duration = newDuration;
    }
    liveCourseDetailReactive.answerCount = Number(resp.answerCount ?? -1);
    // 经销商 ID：仅在后端返回有效值时覆盖，防止回放/刷新接口返回空值清空原有值
    const backendDealerId = toSafeString(resp.dealerId);
    if (backendDealerId) {
      liveCourseDetailReactive.dealerId = backendDealerId;
    } else if (!liveCourseDetailReactive.dealerId) {
      // 后端未返回且当前为空时，尝试从用户信息获取兜底
      liveCourseDetailReactive.dealerId = toSafeString(socialUserStore.userInfo?.dealerId);
      if (liveCourseDetailReactive.dealerId) {
        console.warn('[useLiveBootstrap] 后端未返回 dealerId，使用 userInfo 兜底:', {
          courseId: resp.courseId || resp.id,
          fallback_dealerId: liveCourseDetailReactive.dealerId,
        });
      }
    }

    // 【关键日志】检测经销商 ID 是否缺失，用于排查锚点上报失败
    if (!liveCourseDetailReactive.dealerId) {
      try {
        reportAegisEventCustom('jtlive_dealer_id_missing', {
          courseId: resp.courseId || resp.id,
          courseTplId: resp.courseTplId,
          playType: resp.playType,
          dealerId_from_backend: resp.dealerId,  // 后端原始值（可能是 null/undefined/空字符串）
          dealerId_type: typeof resp.dealerId,
          source: options?.forcePlayback ? 'playback_im' : options?.skipProductFields ? 'playback_refresh' : 'initial_load',
          timestamp: Date.now(),
        }, `⚠️ 课程详情缺少 dealerId，可能影响观看上报和完播奖励领取`);
      } catch (e) {
        console.error('上报腾讯云日记：dealerId 缺失诊断失败', e);
      }
    }

    liveCourseDetailReactive.groupMgrId = toSafeString(resp.groupMgrId);
    liveCourseDetailReactive.gmName = toSafeString(resp.gmName);
    liveCourseDetailReactive.linkExpireDate = toSafeString(resp.linkExpireDate);
    liveCourseDetailReactive.studioOperateInfoId = toSafeString(resp.studioOperateInfoId);
    liveCourseDetailReactive.studioOperateInfoDTO = normalizeManagementInfo(resp.studioOperateInfoDTO);
    liveCourseDetailReactive.shareId = toSafeString(resp.shareId);
    liveCourseDetailReactive.activityId = toSafeString(resp.activityId);
    liveCourseDetailReactive.campPeriodId = toSafeString(resp.campPeriodId || resp.periodId);
    // 身份标识字段：仅在后端返回有效值时覆盖，防止回放接口返回空值导致功能入口丢失
    const newCourseTplId = toSafeString(resp.courseTplId);
    if (newCourseTplId) {
      liveCourseDetailReactive.courseTplId = newCourseTplId;
    }
    liveCourseDetailReactive.exclusiveLinkUrl = toSafeString(resp.exclusiveLinkUrl);
    const newImGroupId = toSafeString(resp.imGroupId || '');
    if (newImGroupId) {
      liveCourseDetailReactive.imGroupId = newImGroupId;
    }
    liveCourseDetailReactive.isMute = !!resp.isMute;
    liveCourseDetailReactive.isAllMute = !!resp.isAllMute;
    liveCourseDetailReactive.isCloudStream = !!resp.isCloudStream;
    liveCourseDetailReactive.cloudStreamSendInterval = Number(resp.sendIntervalTime ?? 10);
    liveCourseDetailReactive.questionTriggerSeconds = resolveQuestionTriggerSeconds(resp);
    liveCourseDetailReactive.completionTime = Number(resp.completionTime || 0);
    liveCourseDetailReactive.videoEntityId = toSafeString(resp.videoEntityId);
    liveCourseDetailReactive.videoCode = `${liveCourseDetailReactive.id}${liveCourseDetailReactive.videoEntityId}`;
    liveCourseDetailReactive.lastPosition = Number(resp.lastPositionSeconds || 0);
    liveCourseDetailReactive.minVirtualNum = Number(resp.minVirtualNum || 0);
    liveCourseDetailReactive.maxVirtualNum = Number(resp.maxVirtualNum || 0);

    // 商品/优惠券开关（回放期间可选跳过，保持直播时状态）
    if (!options?.skipProductFields) {
      liveCourseDetailReactive.isOpenCoupon = Number(resp.isOpenCoupon ?? 0) as 0 | 1;
      liveCourseDetailReactive.isShowProduct = normalizeBinaryFlag(resp.isShowProduct, 1);
      liveCourseDetailReactive.productSwitch = normalizeBinaryFlag(resp.productSwitch, 0);
    }

    // 播放状态相关字段（回放刷新时由 applyPlaybackState 统一处理，可选跳过）
    if (!options?.skipPlaybackFields) {
      liveCourseDetailReactive.hasLivePlayback = resp.playType === 1 && resp.livePlaybackUrl ? 1 : 0;
      liveCourseDetailReactive.livePlaybackUrl = toSafeString(resp.livePlaybackUrl);
    }

    // 强制使用 IM 事件携带的回放地址（覆盖上方计算结果）
    if (options?.forcePlayback) {
      liveCourseDetailReactive.hasLivePlayback = 1;
      liveCourseDetailReactive.livePlaybackUrl = options.forcePlayback.playbackUrl;
    }

    // 房间配置
    // 固定使用直播（stream）风格，忽略后端 frontStyle 参数，保证直播间风格统一稳定
    // TODO(course-deprecated): course 风格已废弃，强制 stream 后 LiveRoomContent 中 isCourseRoomStyle 恒为 false，
    //   所有 --course 样式分支与 course 相关判断均为死代码，待后续统一清理。
    liveRoomConfigReactive.roomStyle = RoomStyleEnum.stream;
    liveRoomConfigReactive.enableComment = Number(resp.frontSupportReview ?? 1) as 0 | 1;
    liveRoomConfigReactive.displayCourseDetail = Number(resp.frontShowSummary ?? 0) as 0 | 1;
    liveRoomConfigReactive.frontSupportShareTop = Number(resp.frontSupportShareTop ?? 0) as 0 | 1;
    liveRoomConfigReactive.commentMaxLength = Number(resp.frontReviewWords || 50);
    liveRoomConfigReactive.enablePause = Number(resp.frontPause ?? 0) as 0 | 1;
    // 保留服务端下发的随机暂停配置，交给页面层在点播/回放场景消费。
    liveRoomConfigReactive.randomPauseTime = Number(resp.frontRandomPauseCount ?? 0);
    liveRoomConfigReactive.displayProgress = Number(resp.frontProcess ?? 0) as 0 | 1;
    liveRoomConfigReactive.autoPlay = Number(resp.frontAutoplay ?? 1) as 0 | 1;
    liveRoomConfigReactive.periodPercent = Number(resp.periodPercent || 100);
    liveRoomConfigReactive.isLiveCycle = Number(resp.isLiveCycle || 0) as 0 | 1;
    liveRoomConfigReactive.intervalTime = Number(resp.periodInterval ?? 600);
    // 防挂机配置（/applet/live/answerDetail 返回，字段名原样使用后端定义）
    liveRoomConfigReactive.hangUpEnable = resp.hangUpEnable === true;
    liveRoomConfigReactive.hangUpMinMinutes = Number(resp.hangUpMinMinutes || 0);
    liveRoomConfigReactive.hangUpMaxMinutes = Number(resp.hangUpMaxMinutes || 0);
    liveRoomConfigReactive.hangUpTips = toSafeString(resp.hangUpTips);
  }

  /**
   * 在页面退出或重试前重置 bootstrap 阶段的响应式状态。
   */
  function resetBootstrapState() {
    Object.assign(liveSystemVarReactive, initSystemVar);
    Object.assign(liveRoomConfigReactive, initRoomConfig);
    Object.assign(liveCourseDetailReactive, initCourseDetail);
  }

  /**
   * 收到 IM 回放事件后，重新拉取课程详情刷新响应式状态。
   *
   * @description
   * 与 loadLiveDetail 的区别：
   * - 跳过：checkMemberLoginBan / refreshCurrentUserIfNeeded / 系统变量
   * - 跳过：mediaSrc / playType / status（由 applyPlaybackState 统一处理）
   * - 跳过：productSwitch / isShowProduct / isOpenCoupon（回放期间保持直播时的功能开关状态）
   * - 强制：hasLivePlayback = 1，livePlaybackUrl 使用 IM 事件携带的 URL
   *
   * @param courseIdOrState 课程 ID 或 web course state（优先使用 state）
   * @param playbackUrlFromIM IM 事件携带的回放地址
   */
  async function refreshLiveDetailForPlayback(courseIdOrState: string, playbackUrlFromIM: string): Promise<void> {
    // ✅ 与 loadLiveDetail 保持一致：优先使用 web course state
    // 解决回放切换后红包/优惠券数据不一致问题
    const webCourseState = isWebCourseState(courseIdOrState) ? toSafeString(courseIdOrState).trim() : '';
    const requestParam = webCourseState || courseIdOrState;

    const rawData: Record<string, any> = await getLiveDetail(requestParam);
    const resp = rawData?.data || {};

    calcDiff(Number(rawData?.timestamp || Date.now()));

    applyCourseDetailFromResp(resp, {
      skipPlaybackFields: true,
      skipProductFields: true,
      forcePlayback: { playbackUrl: playbackUrlFromIM }
    });

    liveCourseDetailReactive.watchSec = await restoreWatchSecIfNeeded({
      resolvedStatus: CourseStatusEnum.success,
      roleType: liveRoomConfigReactive.roleType,
      userId: liveRoomConfigReactive.userId,
      courseId: liveCourseDetailReactive.id,
      currentWatchSec: liveCourseDetailReactive.watchSec,
      force: true,
    });
  }

  /**
   * 轻量课程状态刷新（页面恢复专用）
   *
   * @description
   * 仅获取最新课程状态（status + playEndTime），不覆写其他 reactive 字段，
   * 避免触发商品/优惠券/红包等功能 hooks 的级联 watcher 重置。
   *
   * 与 loadLiveDetail 的区别：
   * - 不调用 applyCourseDetailFromResp（不覆写 reactive 字段）
   * - 不调用 checkMemberLoginBan / refreshCurrentUserIfNeeded
   * - 仅在 success 状态下按需补拉 watchSec，避免未开播→可播放时基线丢失
   * - 只更新轻量播放态字段，避免触发商品/优惠券/红包等功能 hooks 的级联 watcher 重置
   *
   * @param courseId 课程 ID（用于 fallback）
   * @param state 初始化时使用的 state（可能是 web course state）
   * @returns 最新课程状态枚举值
   */
  async function refreshCourseStatus(courseId: string, state?: string): Promise<CourseStatusEnum> {
    liveRoomConfigReactive.userId = toSafeString(socialUserStore.userInfo?.id);
    liveRoomConfigReactive.roleType = normalizeRoleType(socialUserStore.userInfo?.type);

    // 与 loadLiveDetail 保持一致：web course state 优先于 courseId
    const webCourseState = isWebCourseState(state) ? toSafeString(state).trim() : '';
    const rawData: any = webCourseState ? await getLiveDetail(webCourseState) : await getLiveDetail(courseId);
    const resp = rawData?.data || {};

    calcDiff(Number(rawData?.timestamp || Date.now()));

    const playStartTime = resp.playType === 0 ? resp.playStartTime : resp.liveStreamingStart;
    const playEndTime = resp.playType === 0 ? resp.playEndTime : resp.liveStreamingEnd;
    const nowTimestamp = getDateAfterCalibration().getTime();
    let resolvedStatus = assignCourseStatus(resp.status, playStartTime, nowTimestamp);
    const refreshedMediaSrc = toSafeString(resp.playType === 0 ? resp.cdnMediaPath : resp.pullUrl);
    if (
      resolvedStatus === CourseStatusEnum.courseNotStreaming &&
      playStartTime &&
      new Date(convertToISO8601CST(playStartTime)).getTime() <= nowTimestamp &&
      refreshedMediaSrc
    ) {
      // 倒计时归零后，后端课程状态可能仍短暂停留在“未开播”，但推流地址已经可用。
      // 这里仅在“已到开播时间 + 有播放源”的刷新链路归一为 success，保证播放器、观看统计和红包/积分入口一起启动；
      // 未到开播时间的 FECountDown 仍保持等待态，避免提前启动业务数据。
      resolvedStatus = CourseStatusEnum.success;
    }

    // 参考 refreshLiveDetailForPlayback，复用 applyCourseDetailFromResp
    // 传入 skipProductFields: true 避免商品/优惠券闪烁
    // 不传 skipPlaybackFields，让它自动更新 hasLivePlayback、livePlaybackUrl 以及禁言等业务字段
    applyCourseDetailFromResp(resp, {
      skipProductFields: true
    });

    // status 属于前端推导的特殊状态，不包含在公共映射中，需单独赋值
    liveCourseDetailReactive.status = resolvedStatus;

    // 刷新 mediaSrc：直播状态变更（未开播→直播中）时需要更新播放地址。
    // 仅直播回放已切换时保护回放地址；伪直播/循环流仍需要接收最新播放源。
    const canUseMediaSource = resolvedStatus === CourseStatusEnum.success
      || liveRoomConfigReactive.roleType !== RoleTypeEnum.Member;
    const shouldPreservePlaybackMediaSrc =
      liveRoomConfigReactive.isStreamCycleMode && liveCourseDetailReactive.hasLivePlayback === 1;
    if (canUseMediaSource && !shouldPreservePlaybackMediaSrc) {
      if (refreshedMediaSrc) {
        liveCourseDetailReactive.mediaSrc = refreshedMediaSrc;
      }
    }

    liveCourseDetailReactive.watchSec = await restoreWatchSecIfNeeded({
      resolvedStatus,
      roleType: liveRoomConfigReactive.roleType,
      userId: liveRoomConfigReactive.userId,
      courseId: liveCourseDetailReactive.id,
      currentWatchSec: liveCourseDetailReactive.watchSec,
      force: liveCourseDetailReactive.hasLivePlayback === 1 || Number(liveCourseDetailReactive.watchSec || 0) <= 0,
    });

    return resolvedStatus;
  }

  return {
    liveSystemVarReactive,
    liveRoomConfigReactive,
    liveCourseDetailReactive,
    initSystemVar,
    resolveInitParams,
    loadLiveDetail,
    refreshCourseStatus,
    refreshLiveDetailForPlayback,
    resetBootstrapState
  };
}
