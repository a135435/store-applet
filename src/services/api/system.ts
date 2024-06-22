import {JRequest} from "@/services/index"
import { basicPlatformUrl } from "@/utils/urlUtils"
//健康服务接口
const enum SystemApiEnum{
	getDisplayStatue="/systemConfig/getDisplayStatue",
	getConfigMessage = "/systemConfig/findAppletSubscriptionMessageNotifications"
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