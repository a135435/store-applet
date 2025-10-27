export const enum SystemVarEnum{
    /**答错满X次重置进度 */
    ErrorAnswerMaxCount='answer_wrong_count_reset',
    /**答错次数满预设次数后是否重置进度 */
    IsCanExamResetByMaxTime = 'answer_wrong_is_reset',
    /**经销商注册方式 */
    registerDealer='registerDealer',
    /**群管注册方式 */
    registerGM='registerGM',
    /**是否允许发送新会员红包 */
    isSendNewMemberHb='isSendNewMemberHb',
    /**答题进度上传间隔最小值 */
    ongoingUpdateTimeMin='answer_anchor_interval_time_min',
    /**答题进度上传间隔最大值 */
    ongoingUpdateTimeMax='answer_anchor_interval_time_max',
    /**间隔X秒允许发送一次评论 */
    liveCommentSendIntervalTime='liveComment_send_interval_time',
    /**完播后刷新页面是否允许答题 */
    isCanAnswerWhenCompleted='is_can_answer_when_completed',
    /**分销推广设置 */
    isEnableDistributionPromotion='distribution_promotion_settings',
    /**打印前端错误日志（已弃用） */
    isOpenErrorLog='is_open_error_log',
    /**是否允许群管降级 */
    allowDealerDowngradeMgr = 'allow_dealer_downgrade_mgr',
    /**是否开启会员审核 */
    memberMxamine='EXAMINE',
    /**会员归属维度 1 ：公众号 ； 2：训练营（默认以公众号为归属维度） */
    revertType='REVERT_TYPE',
    /**经销商自主充值手续费 */
    dealer_recharge_money_ratio="DEALER_RECHARGE_MONEY_RATIO",
    /**会员看课被限是否显示课程链接的群管昵称 */
    isShowExamMgrInfo='is_show_exam_mgrInfo',
    /**会员答题正确是否显示公众号关注 */
    isShowFollowwxOffical = 'is_show_follow_wxOffical',
    /**H5端会员注册时是否显示群管昵称和头像 */
    isShowExamOnboardingMgrInfo = 'is_show_mgr_info',
    /**H5端是否显示看课状态和更换会员归属 */
    isShowMemberCourseStatus = 'is_show_course_status',
    /**超过课程时间是否允许答题 */
    allowAnswerAfterPlayEndTime='allow_answer_after_play_end_time',
    /**是否限制会员可领取红包金额 */
    limitMemberMoney='LIMIT_MEMBER_MONEY',
    /**会员可领取红包余额上限 */
    memberMoneyUpperLimit='MEMBER_MONEY_UPPER_LIMIT',
    /**是否开启经销商第三方充值方式 */
    isOpenDealerRecharge='is_open_dealer_recharge',
    /**是否开启商城功能 */
    isOpenMall='is_open_mall',
    /**商城域名 */
    mallDomainName = 'mall_domain_name',
    /** 是否跳转小程序正式版*/
    isMallRelease='is_mall_release',
     /** 经销商自主充值金额*/
    dealerRechargeCustomAmout='dealer_recharge_custom_amout',
    /**限制地区用户注册使用 */
    loginBanConfig = 'LoginBanConfig',
    /**会员答题正确是否显示红包金额 */
    isShowHbAmount = 'is_show_hb_amount',
    /**点击过课程链接是否可在链接有效期后再次观看 */
    isCanEnterCourseWhenExpired='is_can_enter_course_when_expired',
    /**回放视频播放状态重置（弃用） */
    isResetLiveCycle= 'is_reset_live_cycle',
    mallAppID = 'MALL_APP_ID',
    /**是否开启课程专属链接 */
    isOpenExclusiveLink='is_open_exclusive_link',
    /** 评论拉取间隔评论*/
    commentFrequency = 'GET_COURSE_COMMENT_FREQUENCY',
    /** 自主充值第三方*/
    payPaymentPlatform = 'pay_payment_platform',
    /**红包额度 */
    hbAmount = 'SCRM_GM_HB_MONEY_LIMIT',
    /**录播直播风格的看课进度设置：0/1/2   
     * 
     * 0：默认原有的规则
     * 
     * 1：不论直播看了多长时间，观看回放时，都是从头开始播放
     * 
     * 2：直播看课进度与回放进度保持一致 
     * 
     * */
    streamPlaybackMode = 'stream_playback_mode',
    /**是否开启ai功能 */
    AIEnable = 'AI_Enable',
    /** 是否关闭注册通道 */
    isCloseRegisterChannel = 'IS_CLOSE_REGISTER',
      /** 是否开启视频水印*/
    showVideoWatermark = 'show_video_watermark',
     /** 多域名列表 */
    domainList = 'DOAMIN_LIST',
     /** 原始域名 */
    originDomain = 'domain_name',
      /** 是否允许创建会员邀请链接*/
    isAllowMemberSignup = 'is_allow_member_signup',
    /** 小程序看课开关 */
    mpWatchSwitch = 'MINI_PROGRAM_WATCH_SWITCH',
    /**商户号确认域名 */
    verifyReceiptDomain='VERIFY_RECEIPT',
     /**小程序页面路径 */
    mpPath='MINI_PROGRAM_PAGE_PATH',
    /** 是否会员看课绑定训练营/营期 */
    isBindCampPeriod = 'is_bind_camp_period',
}
