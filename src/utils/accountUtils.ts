import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import { getLoginCode } from "./wxSdkUtils/account";
import { accountLogin } from "@/services/api/account";
import { clearAllStorage } from "./cache/storage";

export async function reLoginAfterTokenValid(){
    const userStore = useUserInfoStoreWithoutSetup()
    if(userStore.info.mobile){
        try{
            const _loginCode = await getLoginCode()
            const resp = await accountLogin({
				code:_loginCode,
			})
            const { gender , nickName , mobile , name , idNo , token } = resp
            const userInfo = {
				gender,
				nickName,
				mobile,
				name,
				idNo
			}
			userStore.setUserInfo(userInfo)
            if(token){
                userStore.setToken(token)
                return true
            }
            else{
                return false
            }
        }
        catch(e){
            console.log(`获取当前用户登录code失败: ${e}`);
            logoutHandler()
            return false
        }
    }
    else{
        logoutHandler()
        return false
    }

}
export function logoutHandler(){
    clearAllStorage()
    const userStore = useUserInfoStoreWithoutSetup()
    userStore.$reset();
    uni.showToast({
        title: `当前登录已失效`,
        icon: "none",
    });
    uni.navigateTo({
        url: `/pages/Login/index`,
    });
}