import { UserType } from "@/enum/userTypeEnum"
import {JRequest} from "@/services/index"

//签名发送
const enum AccountApiEnum{
	login="/applet/login",
	jtlogin="/applet/jtLogin",
	getStateInfo = '/applet/redirect',
	getPhone = '/applet/getAppletPhone',
	wxAuthLogin = '/app/wxAuth/login'
}



interface AccountLoginParams{
	code:string,
	sharingInfo?:string,
	sharingType?:number
}

interface AccountjtLoginParams{
	code:string,
	orderCode:string
}

export interface LoginResp{
	idNo: string,
	mobile: string,
	nickname: string,
	token: string,
	name:string,
	gender:string,
	type: UserType,
	encryptUnionId?: string
}



export async function accountLogin(params:AccountLoginParams){
	let _url = `${AccountApiEnum.login}`
	return JRequest.post<LoginResp>({
		url:_url,
		params:{data:{
			code:params.code,
			...(params.sharingInfo ? {sharingInfo : params.sharingInfo} : {}),
			sharingType:params.sharingType ?? 0
		}},
		requestConfig:{
			withToken:true
		}
	})
}
export async function accountjtLogin(params:AccountjtLoginParams){
	let _url = `${AccountApiEnum.jtlogin}?code=${params.code}&orderCode=${params.orderCode}`
	return JRequest.post<LoginResp>({
		url:_url,
		requestConfig:{
			withToken:true
		}
	})
}
export async function wxAuthLogin(params:{
	loginKey:string,
	code:string
}){
	return JRequest.post<boolean>({
		url:AccountApiEnum.wxAuthLogin,
		params:{data:{
			loginKey:params.loginKey,
			code:params.code
		}},
		requestConfig:{
			withToken:false,
			enableTokenRefresh:false
		}
	})
}
export async function getUserPhoneByCode(phoneCode:string){
	return JRequest.post<string>({
		url:`${AccountApiEnum.getPhone}?phoneCode=${phoneCode}`,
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
