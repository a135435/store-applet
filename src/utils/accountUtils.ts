import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import { accountLogin } from "@/services/api/account";
import { clearAllStorage } from "./cache/storage";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";


export async function userLogin(loginCode:string,phoneCode?:string){
    try{
        const resp = await accountLogin({
            code:loginCode,
            phoneCode
        })
        const userStore = useUserInfoStoreWithoutSetup();
        const { gender , nickName , mobile , name , idNo , token } = resp
        if(token){
            const userInfo = {
                gender,
                nickName,
                mobile,
                name,
                idNo
            }
            userStore.setUserInfo(userInfo)
            userStore.setToken(token)
            return true
        }
        else{
            throw new Error('no token return')
        }
    }
    catch(e){
        throw new Error(`${e}`)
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
    navigateTo({
        url: RouteName.Login,
    });
}