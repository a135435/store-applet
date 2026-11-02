import type { CourseStatusEnum, RoomStyleEnum } from './course';
import type { RoleTypeEnum } from './role';

/**
 * 直播间系统变量。
 */
export interface JTLiveSystemVar {
  maxResetCount: number;
  canReset: boolean;
  ongoingUpdateTimeMin: number;
  ongoingUpdateTimeMax: number;
  isCanAnswerWhenCompleted: boolean;
  isShowExamMgrInfo: boolean;
  allowAnswerAfterPlayEndTime: boolean;
  isCanEnterCourseWhenExpired: boolean;
  isOpenMall: boolean;
  isOpenExclusive: boolean;
  liveCommentSendIntervalTime: number;
  /** 是否显示红包金额 */
  isShowHbAmount: boolean;
  /** 是否限制会员金额 */
  limitMemberMoney: boolean;
  /** 会员金额上限 */
  memberMoneyUpperLimit: number;
}

/**
 * 直播间房间配置。
 */
export interface JTLiveRoomConfig {
  userId: string;
  roleType: RoleTypeEnum;
  roomStyle: RoomStyleEnum;
  enableComment: 0 | 1;
  displayCourseDetail: 0 | 1;
  frontSupportShareTop: 0 | 1;
  commentMaxLength: number;
  autoPlay: 0 | 1;
  displayProgress: 0 | 1;
  enablePause: 0 | 1;
  /** 点播/回放随机暂停次数（前端消费用） */
  randomPauseTime: number;
  ongoingTimeSecond: number;
  /** 区间上报最小间隔（秒） */
  ongoingTimeSecondMin: number;
  /** 区间上报最大间隔（秒） */
  ongoingTimeSecondMax: number;
  periodPercent: number;
  isLiveCycle: 0 | 1;
  intervalTime: number;
  isStreamCycleMode: boolean;
  /** 防挂机开关。true=开启；false/null=关闭（取自课程配置） */
  hangUpEnable: boolean;
  /** 防挂机最小出间隔（分钟） */
  hangUpMinMinutes: number;
  /** 防挂机最大出间隔（分钟） */
  hangUpMaxMinutes: number;
  /** 防挂机提示文案（整体文案，随防挂机弹窗展示） */
  hangUpTips: string;
}

/**
 * 答题选项。
 */
export interface JTLiveQuestionItem {
  id: string;
  name: string;
  number: 'A' | 'B' | 'C' | 'D';
  questionId: string;
}

/**
 * 答题题组。
 */
export interface JTLiveQuestionGroup {
  questionId: string;
  answerCount: number;
  questionTitle: string;
  questionList: JTLiveQuestionItem[];
}

/**
 * 直播间经营信息。
 */
export interface JTLiveManagementInfo {
  name: string;
  contactInfo: string;
  orgName: string;
  orgCreditCode: string;
  provinceCode: string;
  cityCode: string;
  districtCode: string;
  detailAddress: string;
}

/**
 * 直播课程详情。
 */
export interface JTLiveCourseDetail {
  id: string;
  /** 上报用课程 ID，独立于 id，避免被重置 */
  courseId: string;
  title: string;
  shareName: string;
  img: string;
  shareDesc: string;
  /** 直播公告兜底文案：首屏未收到实时公告时，回退消费详情接口 advertising */
  advertising: string;
  isCorrect: boolean;
  questionList: JTLiveQuestionGroup[];
  isOpenCoupon: 0 | 1;
  hasLivePlayback: 0 | 1;
  livePlaybackUrl: string;
  frontSignIn: 0 | 1;
  frontRandomSignInCount: number;
  frontPopUpSignInCount: number;
  frontNowSignInCount: number;
  isShowProduct: 0 | 1;
  productSwitch: 0 | 1;
  productPosition: 0 | 1;
  productShowTime: number;
  status: CourseStatusEnum;
  mediaSrc: string;
  playType: 0 | 1;
  playStartTime: string;
  playEndTime: string;
  /** 直播实际开始时间（仅直播课程 playType=1） */
  liveStreamingStart: string;
  /** 直播实际结束时间（仅直播课程 playType=1） */
  liveStreamingEnd: string;
  duration: number;
  answerCount: number;
  watchSec: number;
  dealerId: string;
  groupMgrId: string;
  gmName: string;
  linkExpireDate: string;
  studioOperateInfoId: string;
  studioOperateInfoDTO: JTLiveManagementInfo | null;
  shareId: string;
  activityId: string;
  campPeriodId: string;
  courseTplId: string;
  exclusiveLinkUrl: string;
  imGroupId: string;
  isMute: boolean;
  /** 是否全体禁言 */
  isAllMute: boolean;
  isCloudStream: boolean;
  cloudStreamSendInterval: number;
  questionTriggerSeconds: number;
  completionTime: number;
  videoEntityId: string;
  videoCode: string;
  lastPosition: number;
  /** 录播伪直播是否达到完播（第二轮回放时跳过自动上下架） */
  courseFirstFinishStatus?: boolean | string;
  /** 最小虚拟人数（PC端课程设置中配置） */
  minVirtualNum: number;
  /** 最大虚拟人数（PC端课程设置中配置） */
  maxVirtualNum: number;
}

/**
 * 页面初始化解析结果。
 */
export interface JTLiveResolvedParams {
  liveId: string;
  courseTplId?: string;
  imGroupId?: string;
  endTime?: string;
  state?: string;
}
