import {createStorage} from "../cache/storage.js"
const cookieStorage = createStorage({key:"COOKIE"})
let cacheCookie = ''
const checkLogin = function(){
	cacheCookie = cookieStorage.get();
	if(!cacheCookie){
		uni.navigateTo({
			url:"../../pages/login/login"
		})
	}
}
const returnLoginStatus = function(){
	cacheCookie = cookieStorage.get();
	return cacheCookie?true:false
}

export{
	checkLogin,
	returnLoginStatus
}