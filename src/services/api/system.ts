import {JRequest} from "@/services/index"
import { basicPlatformUrl } from "@/utils/urlUtils";
import type { SystemParamKeyEnum } from "@/enum/systemConfigEnum"
//健康服务接口
const enum SystemApiEnum{
	getDisplayStatue="/systemConfig/getDisplayStatue",
	getConfigMessage = "/systemConfig/findAppletSubscriptionMessageNotifications",
	getParamByKey = "/systemConfig/getParamByKey",
	getGlobalConfigs = "/applet/globalConfigs/getGlobalConfigs",
	addWxMsgHistory = "/applet/wxMsgHistory/add",
	getAgreementConfigs = "/applet/globalConfigs/getAgreementConfigs"
}
interface SystemConfigParams{
	version:string
}
export async function getDisplayStatue(params:SystemConfigParams){
	let _url = `${basicPlatformUrl(SystemApiEnum.getDisplayStatue)}?version=${params.version}`
	return JRequest.get({
		url:_url,
		requestConfig:{
			withToken:true
		}
	})
}
export async function getConfigMessage(params){
	return JRequest.post({
		url:`${basicPlatformUrl(SystemApiEnum.getConfigMessage)}`,
		params:params,
		requestConfig:{
			withToken:false
		}
	})
}
// 添加订阅记录
export async function addWxMsgHistory(params) {
	return JRequest.post({
		url:SystemApiEnum.addWxMsgHistory,
		params:{data:params},
		requestConfig:{
			withToken:false
		}
	})
}
//查询系统参数
export async function getParamByKey(params:SystemParamKeyEnum){
	let _url = `${basicPlatformUrl(SystemApiEnum.getParamByKey)}?key=${params}`
    return JRequest.get({
        url:_url,
        requestConfig:{
            withToken:true
        }
    })
}
//获取全局配置
export async function getGlobalConfigs(params:SystemConfigParams){
	let _url = `${SystemApiEnum.getGlobalConfigs}?currentVersion=${params.version}`
    return JRequest.get({
        url:_url,
        requestConfig:{
            withToken:false
        }
    })
}

//获取配置文件路径
export async function getAgreementConfigs(){
	let _url = SystemApiEnum.getAgreementConfigs
	return JRequest.get({
		url:_url,
		requestConfig:{
			withToken:false
		}
	})
}