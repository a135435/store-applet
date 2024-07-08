import {JRequest} from "@/services/index"
import { basicPlatformUrl } from "@/utils/urlUtils"

const enum IntegralStoreHome{
    getRule = "/applet/pointRule/list",
    getPointLevelList = "/pointLevel/list",
    getCsLevel = "/appletPointLevel/getCsLevel",
    findRemindExpirePoints = "/applet/pointRecord/findRemindExpirePoints",
    getAvailPoints = "/applet/pointRecord/getAvailPoints",
    getPointsRecord = "/applet/pointRecord/pointsRecord"
}

//查询系统参数
export async function getRule(){
    return JRequest.post({
        url:IntegralStoreHome.getRule,
        requestConfig:{
            withToken:false
        }
    })
}
// 查询会员等级列表
export async function getPointLevelList(){
    return JRequest.post({
        url:IntegralStoreHome.getPointLevelList,
    })
}
// 查询当前会员等级
export async function getCsLevel(){
    return JRequest.post({
        url:IntegralStoreHome.getCsLevel,
    })
}
// 顶部积分过期提醒
export async function findRemindExpirePoints(){
    return JRequest.post({
        url:IntegralStoreHome.findRemindExpirePoints,
        requestConfig:{
            withToken:false
        }
    })
}
// 积分商城首页-积分余额展示
export async function getAvailPoints(){
    return JRequest.post({
        url:IntegralStoreHome.getAvailPoints,
        requestConfig:{
            withToken:false
        }
    })
}
// 小程序积分明细
export async function getPointsRecord(params){
    return JRequest.post({
        url:IntegralStoreHome.getPointsRecord,
        params,
        requestConfig:{
            withToken:false
        }
    })
}