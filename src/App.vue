<script setup lang="ts">
import { onLaunch, onShow, onHide } from "@dcloudio/uni-app";
import { getStateInfo } from "./services/api/account";
import { getLoginCode } from "./utils/wxSdkUtils/account";
import { navigateTo } from "./routes/utils/navigateUtils";
import { RouteName } from "./routes/enums/routeNameEnum";
import { userLogin } from "./utils/accountUtils";
onLaunch(async() => {
  console.log("App Launch");
  let _state:string
  const options = wx.getLaunchOptionsSync()
  if(options.scene == 1167){
    _state = options.referrerInfo?.extraData?.state
  }
  else{
    _state = options.query.scene
  }
  if(_state){
    try{
      await jumpToGoodsDetailByState(_state)
    }
    catch(e){
      console.log('get state error:',e);
    }
  }
});
onShow(() => {
  console.log("App Show");
});
onHide(() => {
  console.log("App Hide");
});

async function jumpToGoodsDetailByState(state:string){
  try{
    const { productId, hasMobile } = await getStateInfo(state)
    if(!productId){
      return 
    }
    else{
      if (hasMobile) {
        const _loginCode = await getLoginCode()
        try {
          await userLogin(_loginCode)
        }
        catch (e) {
          console.log('login error:', e);
        }
      }
      navigateTo({
        url:RouteName.GoodsDetail,
        props:{
          id:productId
        }
      })
      return
    }
  }
  catch(e){
    console.log('get state error:',e);
    return
  }
}

</script>
<style lang="scss" >
 @import '/src/wxcomponents/vant/common/index.wxss';
 @import '/src/style/vantVar.wxss';
 @import "/src/static/css/common.scss";

</style>
