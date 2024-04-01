import {JRequest} from "@/services/index"

//签名发送
const enum AccountApiEnum{
	login="/applet/login",
	getStateInfo = '/applet/redirect'
}



interface AccountLoginParams{
	code:string,
	phoneCode?:string
}
export async function accountLogin(params:AccountLoginParams){
	let _url = `${AccountApiEnum.login}?code=${params.code}`
	if(params.phoneCode) _url = _url + `&phoneCode=${params.phoneCode}`
	return JRequest.post({
		url:_url,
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