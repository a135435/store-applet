import {JRequest} from "@/services/index"

//签名发送
const enum AccountApiEnum{
	login="/applet/login",
	getStateInfo = '/applet/redirect',
	getPhone = '/applet/getAppletPhone'
}



interface AccountLoginParams{
	code:string,
}
export async function accountLogin(params:AccountLoginParams){
	let _url = `${AccountApiEnum.login}?code=${params.code}`
	return JRequest.post({
		url:_url,
		requestConfig:{
			withToken:true
		}
	})
}
export async function getUserPhoneByCode(phoneCode:string){
	return JRequest.post({
		url:AccountApiEnum.getPhone,
		params:{
			phoneCode
		},
		requestConfig:{
			withToken:true
		}
	})
}
export async function getStateInfo(state:string){
	return JRequest.get<{
		productId:string,
		hasMobile:boolean
	}>({
		url: `${AccountApiEnum.getStateInfo}?key=${state}`,
	})
}