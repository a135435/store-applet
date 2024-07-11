import {JRequest} from "@/services/index"
import { basicPlatformUrl } from "@/utils/urlUtils"

const enum IntegralStoreHome{
    getRule = "/applet/pointRule/list",
    getPointLevelList = "/pointLevel/list",
    getCsLevel = "/appletPointLevel/getCsLevel",
    findRemindExpirePoints = "/applet/pointRecord/findRemindExpirePoints",
    getAvailPoints = "/applet/pointRecord/getAvailPoints",
    getPointsRecord = "/applet/pointRecord/pointsRecord",
    getPointChannel = "/applet/pointChannel/list"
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
export async function getAvailPoints(channelId:string){
    return JRequest.get({
        url:`${IntegralStoreHome.getAvailPoints}?channelId=${channelId}`,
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
// 积分商城首页-获取积分渠道列表（只获取当前用户参与的）
export async function getPointChannel() {
    return JRequest.post({
        url:IntegralStoreHome.getPointChannel,
        requestConfig:{
            withToken:false
        }
    })
}

const enum IntegralGoods{
    getPointSift = "/applet/pointSift/list",
    getPointProduct = "/applet/pointProduct/page/search"
}
// 查询所有积分筛选
export async function getPointSift() {
    return JRequest.post({
        url:IntegralGoods.getPointSift,
        requestConfig:{
            withToken:false
        }
    })
}
// 分页查询积分商品(搜索 商品不走缓存)
export async function getPointProduct(params) {
    return JRequest.post({
        url:IntegralGoods.getPointProduct,
        params,
        requestConfig:{
            withToken:false
        }
    })
}


import { GetPayStatusParams } from "./payment"
const enum IntegralOrder{
    createOrder = "/applet/point/order/createOrder",
    toCheckOut = "/applet/point/order/toCheckOut",
    WXPay = "/applet/point/order/pay",
    QueryOrderPayment = "/applet/point/order/queryOrderPayment"
}

//创建订单（需要request-no校验幂等性）
export async function IntegralCreateOrder(params,requestNo:string){
    return JRequest.post({
        url: IntegralOrder.createOrder,
        params:{data:params},
        requestConfig:{
            extendHeaders:{
                "request-no":requestNo
            },
        }
    });
}

// 前往收银台 （订单id获取收银台数据）
export async function ToCheckOut(params:GetPayStatusParams){
    return JRequest.get({
        url:`${IntegralOrder.toCheckOut}?orderCode=${params.orderCode}`,
        requestConfig:{
            withToken:false,
            extendResHeaders:['request-no']
        }
    })
}

import { WXPayParams } from "./payment"
export async function WXPay(params:WXPayParams,requestNo:string){
    return JRequest.post({
        url:IntegralOrder.WXPay,
        params:{data:params} ,
        requestConfig:{
            withToken:false,
            extendHeaders:{
                "request-no":requestNo
            },
        },
    })
}

// 主动查询微信支付
export async function QueryOrderPayment(params:GetPayStatusParams){
    return JRequest.post({
        url:IntegralOrder.QueryOrderPayment,
        params:{data:params},
        requestConfig:{
            withToken:false
        }
    })
}