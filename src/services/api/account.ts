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
	return JRequest.post({
		url:`${AccountApiEnum.login}?code=${params.code}`,
		requestConfig:{
			withToken:true
		}
	})
}