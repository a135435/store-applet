import { JRequest } from "@/services/index";
import type {PageVOType} from "@/subPackages/User/prescription/types";

const enum MessageApiEnum {
    /** 分页查询用户会话列表 */
    pageConversation = "/applet/imContact/pageConversation",
}

// 获取地址数据
interface AddressDataParams{
    data: {
        userId:string,
        interviewStatus:number,
        userType:number,
    },
    pageVO:PageVOType
}

/** 分页查询用户会话列表 */
export async function pageConversation(params:AddressDataParams) {
    return JRequest.post({
        url: MessageApiEnum.pageConversation,
        params
    });
}




