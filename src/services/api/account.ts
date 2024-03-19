import {JRequest} from "@/services/index"

//签名发送
const enum AccountApiEnum{
	login="/applet/login"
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