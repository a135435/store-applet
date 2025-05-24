import { JRequest } from "@/services/index";

const enum ChatApiEnum {
    /** 查询历史消息 */
    queryHistoryMessage = "/applet/imMessage/page",
    /** 获取IM用户签名 */
    getGenUserSign = "/applet/im/getImUserSig",
    /** 获取IM系统配置 */
    getIMAppInfo = "/im/getImSysConfig",
    /** 通知后端最后一条已读消息 */
    readLastMessage = "/applet/imContact/updateUnreadCount",
}

/** 查询历史消息 */
export async function queryHistoryMessage(params) {
    return JRequest.post({
        url: ChatApiEnum.queryHistoryMessage,
        params
    });
}

/** 获取IM用户签名 */
export async function getGenUserSign(userId:string) {
    return JRequest.get({
        url: `${ChatApiEnum.getGenUserSign}?imUserId=${userId}`,
    });
}

/** 通知后端最后一条已读消息 */
export async function readLastMessage(params:any) {
    return JRequest.post({
        url: ChatApiEnum.readLastMessage,
        params
    });
}


