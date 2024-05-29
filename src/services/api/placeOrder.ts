import {JRequest} from "@/services/index"
import type { PageVOType } from "@/pages/User/prescription/types";

const enum PlaceOrderApi{
    bindGroupManager = '/applet/placeOrder/bindGroupManager',
    pageSearchSgGmMember = '/applet/placeOrder/pageSearchSgGmMember',
    pageSearchSgGmCourse = '/applet/placeOrder/pageSearchSgGmCourse',
}

//获取群管名下会员
export async function queryPageSearchSgGmMember(params){
    return JRequest.post({
        url: PlaceOrderApi.pageSearchSgGmMember,
        params
    });
}

//获取群管关联课程
export async function queryPageSearchSgGmCourse(params){
    return JRequest.post({
        url: PlaceOrderApi.pageSearchSgGmCourse,
        params
    });
}