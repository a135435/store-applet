import type {
    LastContentTypeEnum,
    OnlineStatusEnum,
    RegistrationStatusEnum,
    SessionStatusEnum, titleTypeEnum,
    UserTypeEnum
} from "@/enum/userTypeEnum";
import type {ConsultationType, medicalConsultationStatus} from "@/enum/medicalConsultationEnum";

export interface imUserDTODate {
    // 键值
    id:string,
    // 创建时间
    createTime:string,
    // 修改时间
    updateTime:string,
    // IM用户ID
    imUserId:string,
    // 用户ID
    userId:string,
    // 用户类型。0=小程序用户；1=医生
    userType:UserTypeEnum,
    // 登录状态。Online=前台运行状态；PushOnline=后台运行状态；Offline=未登录状态
    onlineStatus:OnlineStatusEnum,
    // 登录平台。iPhone、Android、Web、PC、iPad、Mac
    platforms:string,
    // 是否会话中。0=否；1=是
    isInConversation:SessionStatusEnum,
    // 会话开始时间
    conversationBeginTime:string,
    // 会话结束时间
    conversationEndTime:string,
    // 注册状态。0=已删除；1=正常使用
    registrationState:RegistrationStatusEnum,
    // 注册时间
    registrationTime:string,
}

export interface pageDTODate {
    // 键值
    id:string,
    // 创建时间
    createTime:string,
    // 修改时间
    updateTime:string,
    // IM用户ID
    imUserId:string,
    // 用户ID
    userId:string,
    // 用户类型。0=小程序用户；1=医生
    userType:UserTypeEnum,
    //好友用户ID
    contactUserId:string,
    // 好友用户类型。0=小程序用户；1=医生
    contactUserType:UserTypeEnum,
    // 联系人IM用户ID
    contactImUserId:string,
    // 会话ID
    conversationId:string,
    // 最后发送内容的客户端唯一标识
    lastMsgId:string,
    // 最后发送内容
    lastContent:string,
    // 最后发送内容类型
    lastMsgType:LastContentTypeEnum,
    // 最后发送时间
    lastContentTime:string,
    // 未读消息数
    unreadCount:string,
    // 昵称
    nickname:string,
    // 头像
    img:string,
    // 科室名称
    departmentName:string,
    // 职称
    title:titleTypeEnum
}

export interface videoMessage {
    id: string,
    customerId: string,
    doctorId: string,
    type: ConsultationType,
    consultationStatus: medicalConsultationStatus,
    preBookTime: string,
    departmentName: string,
    institutionName: string,
    doctorName: string,
    title: titleTypeEnum,
    doctorImg: string
}