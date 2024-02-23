export function getOAuthProvider(){
	return new Promise((resolve,reject)=>{
		uni.getProvider({
			service:'oauth',
			success:(res)=>{
				resolve(res)
			},
			fail:(err)=>{
				reject(err)
			}
		})
	})
}

export function checkSession(){
	return new Promise((resolve,reject)=>{
		uni.checkSession({
			success:(res)=>{
				resolve(res)
			},
			fail:(err)=>{
				reject(err)
			}
		})
	})
}

export function getSetting(withSubscriptions=false){
	return new Promise((resolve,reject)=>{
		uni.getSetting({
			success:(res)=>{
				resolve(res)
			},
			fail:(err)=>{
				reject(err)
			}
		})
	})
}

export function authorize(scope){
	if(!scope) throw new Error("请输入需要授权的scope")
	return new Promise((resolve,reject)=>{
		uni.authorize({
			scope:scope,
			success:(res)=>{
				resolve(res)
			},
			fail:(err)=>{
				reject(err)
			}
		})
	})
}

export function getUserProfile({desc="用于完善用户信息",success,fail}){
	uni.getUserProfile({
		desc,
		success:(res)=>{
			if(success) success(res)
		},
		fail:(err)=>{
			if(fail) fail(err)
		}
	})
}

export function OAuthLogin(provider="weixin"){
	return new Promise((resolve,reject)=>{
		uni.login({
			provider,
			success:(res)=>{
				resolve(res)
			},
			fail:(err)=>{
				reject(err)
			}
		})
	})
}
export function checkScope(scope){
	if(!scope) throw new Error("请输入需要授权的scope")
	return new Promise((resolve,reject)=>{
		getSetting().then(res=>{
			const {authSetting} = res
			if(authSetting[scope]) resolve(true)
			else resolve(false)
		}).catch(err=>{
			reject(err)
		})
	})
}