import {Request} from "@/utils/http/request.js"
import {createStorage} from "@/utils/cache/storage.js"
import {GlobalVar} from "../Global.js"

const cookieStorage = createStorage({key:"COOKIE"})

class jRequest extends Request{
	
	constructor(args) {
	    super(args)
		const cacheCookie = cookieStorage.get()
		this.cookie = cacheCookie?cacheCookie:""
		this.loadExtendsInterceptors()
	}
	loadExtendsInterceptors(){
		
		const _this = this
		uni.addInterceptor('request',{
			invoke(args){
				if(_this.cookie){
					args.header = Object.assign(args.header?args.header:{},{
						// "Cookie":_this.cookie,
					})
				}		
			},
			// success(args){
			// 	const {data} = args
			// 	if(data.code == 401 || data.code == 400 || data.code == 1001){
			// 		uni.redirectTo({
			// 			url:"/pages/login/login?isCode401=true"
			// 		})
			// 		cookieStorage.remove()
			// 	}
			// }
		})
	}
	setCookie(cookie){
		this.cookie= cookie
		cookieStorage.set(cookie)
	}
	
}

export const JRequest = new jRequest({
	timeout:60000,
	preUrl:'',
})
JRequest.setBaseUrl(GlobalVar.BASE_URL)