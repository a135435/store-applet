import {JRequest} from "@/services/index"


const enum ShareApi{
  pageShareList = '/applet/queryCourseShareList',
  getMemberSubCount = "/applet/getMemberSubCount"
}


export interface GetShareItem{
    memberId:string,
    memberName:string,
    img:string,
    recommendCount:string,
}

export function pageShareList(courseId:string){
    return JRequest.post<{
        current:string,
        total:string,
        size:string,
        records:Array<GetShareItem>
    }>({
        url: ShareApi.pageShareList,
        params:{
            data:{courseId},
            pageVO:{
                current:1,
                size:10
            }
        },
    });
}

export function getMemberSubCount(memberId:string){
    return JRequest.get<number>({
        url: ShareApi.getMemberSubCount,
        params:{
            memberId
        },
    });
}