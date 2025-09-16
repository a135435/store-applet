import {JRequest} from "@/services/index"
import { basicPlatformUrl } from "@/utils/urlUtils";
import type { SystemParamKeyEnum , SystemPDFKeyEnum } from "@/enum/systemConfigEnum"
//健康服务接口
const enum SystemApiEnum{
	getDisplayStatue="/systemConfig/getDisplayStatue",
	// getConfigMessage = "/systemConfig/findAppletSubscriptionMessageNotifications",
	getConfigMessage = "/applet/globalConfigs/findAppletSubscriptionMessageNotifications",
	getParamByKey = "/systemConfig/getParamByKey",
	getGlobalConfigs = "/applet/globalConfigs/getGlobalConfigs",
	addWxMsgHistory = "/applet/wxMsgHistory/add",
	getAgreementByKey = "/applet/globalConfigs/getAgreement",
	/** 小程序获取积分商城配置 */
	getIntegralStoreConfig = "/applet/globalConfigs/getPointHomeConfig",
	getBusinessQualification = "/applet/businessQualification/list",
	getAboutUs = "/applet/aboutUs/get",
	addComplaint = "/applet/complaint/add",
	getContactUs = "/applet/globalConfigs/getContactUs",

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
		url:SystemApiEnum.getConfigMessage,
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
export async function getParamByKey(params:SystemParamKeyEnum|SystemPDFKeyEnum){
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
// 查询协议
export async function getAgreementByKey(params:SystemParamKeyEnum|SystemPDFKeyEnum){
	let _url = `${SystemApiEnum.getAgreementByKey}?key=${params}`
    return JRequest.get({
        url:_url,
        requestConfig:{
            withToken:true
        }
    })
}

/** 小程序获取积分商城配置 */
export async function getIntegralStoreConfig(){
    return JRequest.get({
        url:SystemApiEnum.getIntegralStoreConfig,
        requestConfig:{
            withToken:false
        }
    })
}
/** 获取经营资质 */
export async function getBusinessQualification() {
	return JRequest.post({
		url:SystemApiEnum.getBusinessQualification,
		params:{},
		requestConfig:{
            withToken:false
        }
	})
}
/** 获取关于我们 */
export async function getAboutUs() {
	return JRequest.get({
		url:SystemApiEnum.getAboutUs,
		requestConfig:{
            withToken:false
        }
	})
}
/** 提交投诉 */
export async function addComplaint(params) {
	return JRequest.post({
		url:SystemApiEnum.addComplaint,
		params:{
			data: {...params}
		},
		requestConfig:{
            withToken:false
        }
	})
}
/** 获取联系我们手机号（积分商城启用配置） */
export async function getContactUs() {
	return JRequest.get({
		url:SystemApiEnum.getContactUs,
		requestConfig:{
            withToken:false
        }
	})
}