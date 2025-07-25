import { JRequest } from "@/services/index";
import {sPlatformUrl} from "@/utils/S/urlUtils";
const enum MemberHBApi{
    findMemberHb = "/applet/memberPersonalCenter/findMemberHb",
    getReward ="/applet/memberPersonalCenter/getReward",
}
export function getRewardInfo(id:string){
    return JRequest.get<string>({
        url:sPlatformUrl(MemberHBApi.getReward),
        params:{id}
    });
}



export interface FindMemberHbItem {
    "courseId": string,
    "courseName": string,
    "createTime": string,
    "hbRecordId": string,
    "status": 0 | 11,
    "payStatus": string,
    'pageInfo':string,
    'mchId':string
}

export function findMemberHb(){
    return JRequest.post<Array<FindMemberHbItem>>({
        url: sPlatformUrl(MemberHBApi.findMemberHb),
        params:{},
    });
}
