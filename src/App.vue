<script setup lang="ts">
import { onLaunch, onShow, onHide, onLoad } from "@dcloudio/uni-app";
import { accountLogin, getStateInfo } from "./services/api/account";
import { getLoginCode } from "./utils/wxSdkUtils/account";
import { useUserInfoStoreWithoutSetup } from "./stores/modules/user";
onLaunch(() => {
  console.log("App Launch");
});
onShow(() => {
  console.log("App Show");
});
onHide(() => {
  console.log("App Hide");
});
onLoad(async (query)=>{
  let _state:string
  const options = wx.getLaunchOptionsSync()
  if(options.scene == 1167){
    _state = options.query?.state
  }
  else{
    _state = query.scene
  }
  if(_state){
    try{
      const { productId, hasMobile } = await getStateInfo(_state)
      if(!productId){
        return
      }
      else{
        if (hasMobile) {
          const _loginCode = await getLoginCode()
          try {
            const resp = await accountLogin({
              code: _loginCode,
            })
            const userStore = useUserInfoStoreWithoutSetup();
            const { gender, nickName, mobile, name, idNo, token } = resp
            const userInfo = {
              gender,
              nickName,
              mobile,
              name,
              idNo
            }
            userStore.setUserInfo(userInfo)
            if (token) {
              userStore.setToken(token)
            }
          }
          catch (e) {
            console.log('login error:', e);
          }
        }
        uni.redirectTo({
          url: `/pages/Category/goodsDetail/index?id=${productId}`
        })
      }
     
    }
    catch(e){
      console.log('get state error:',e);
    }
  }
})
//1167
</script>
<style lang="scss" >
 @import '/src/wxcomponents/vant/common/index.wxss';
 @import '/src/style/vantVar.wxss';
 @import "/src/static/css/common.scss";

</style>
