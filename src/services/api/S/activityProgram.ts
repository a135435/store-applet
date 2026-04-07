import { JRequest } from "@/services/index";
import { sPlatformUrl } from "@/utils/S/urlUtils";

const enum ActivityProgramApi {
    getActivityProgram = '/applet/redPacket/getActivityProgram',
    redPacketGrabbing = '/applet/redPacket/redPacketGrabbing',
    getSendHbProgramId = '/applet/redPacket/getSendHbProgramId',
    isReceNewMemberRewards = '/applet/redPacket/isReceNewMemberRewards'
}

export const enum ActivityProgramTypeEnum {
    RedPacket = 1,
    NewMemberRedPacket = 2,
}

export const enum ActivityProgramRuleTypeEnum {
    CourseOnce = 11,
    DayOnce = 12,
    TodayRegister = 21,
    NotReceivedNewMemberReward = 22,
}

export const enum ActivityProgramEndTypeEnum {
    AfterProgramStart = 1,
    BeforeCourseEnd = 2,
}

export const enum ActivityProgramStatusTypeEnum {
    Disable = 0,
    NotStarted = 1,
    InProgress = 2,
    Over = 3,
}

export interface ActivityProgramItem {
    id: string;
    createTime: string;
    updateTime: string;
    activityId: string;
    type: ActivityProgramTypeEnum;
    unitMoney: number;
    dealerUpper: number;
    ruleType: ActivityProgramRuleTypeEnum;
    startMinutes: number;
    endType: ActivityProgramEndTypeEnum;
    endMinutes: number;
    status: ActivityProgramStatusTypeEnum;
    isJoin?: boolean;
}

export interface ActivityProgramParams {
    courseId: string;
    campPeriodId?: string;
    activityId: string;
}

export function getActivityProgram(data: ActivityProgramParams) {
    return JRequest.post<ActivityProgramItem[]>({
        url: sPlatformUrl(ActivityProgramApi.getActivityProgram),
        params: { data },
    });
}

interface RedPacketGrabbingParams {
    courseId: string;
    programId: string;
    programType: ActivityProgramTypeEnum;
    activityId: string;
    campPeriodId?: string;
    coursePlayStartTime: string;
    coursePlayEndTime: string;
    intoDate: string;
}

export function redPacketGrabbing(data: RedPacketGrabbingParams) {
    return JRequest.post<{ money: number }>({
        url: sPlatformUrl(ActivityProgramApi.redPacketGrabbing),
        params: { data },
    });
}

export function getSendHbProgramId(activityId: string) {
    return JRequest.post<string[]>({
        url: sPlatformUrl(ActivityProgramApi.getSendHbProgramId),
        params: {
            data: { activityId }
        },
    });
}

export function isReceNewMemberRewards(memberId: string) {
    return JRequest.post<boolean>({
        url: sPlatformUrl(ActivityProgramApi.isReceNewMemberRewards),
    });
}
