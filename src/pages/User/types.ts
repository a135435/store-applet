import type { RouteName } from '@/routes/enums/routeNameEnum';
import { getStorePCPrefix, getURLPrefix } from "@/utils/urlUtils"

export interface ItemInfo{
    url: RouteName | 'toast' ;
    name: string;
    count: number;
    img: string;
    props?:Record<string,string|number>;
    isShow?:boolean;
}

export const enum PreType{
    /** 已开方*/
    HasOpen = 'hasOpen',
    /** 未开方*/
    NotOpen = 'notOpen',
}

/** 会员等级系统配置枚举 */
export const enum MemberLevelConfigEnum {
  /** 会员等级升级统计条件 */
  MEMBER_LEVEL_UPGRADE_CONDITION = "sto_point_upgrade_conditions",
  /** 会员等级升级规则 */
  MEMBER_LEVEL_UPGRADE_RULE = "sto_point_upgrade_rules",
  /** 会员等级降级规则 */
  MEMBER_LEVEL_DOWNGRADE_RULE = "sto_point_de_escalation_rules",
  /** 会员等级有效期 */
  MEMBER_LEVEL_VALIDITY = "sto_point_expiration_date",
  /** 会员等级是否启用 */
  MEMBER_LEVEL_IS_ENABLE = "sto_point_level_enable",
}

/** 头衔类型：1=默认头衔；2=自定义头衔 */
export const enum MemberTitleType {
    /** 默认头衔 */
    DEFAULT = 1,
    /** 自定义头衔 */
    CUSTOM = 2,
}

/** 降级规则  1=变更为最低等级会员(默认) 2=降低一级*/
export const enum DownGradeRuleEnum {
    /** 变更为最低等级会员 */
    LowestLevel = 1,
    /** 降低一级 */
    LowerOneLevel = 2,
}

/** 升级条件  1=按照积分统计(默认) 2按照现金统计 */
export const enum UpgradeConditionEnum {
    /** 按照积分统计 */
    ByIntegral = 1,
    /** 按照现金统计 */
    ByCash = 2,
}