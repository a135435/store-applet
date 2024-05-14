<script setup lang="ts">
import { onLaunch, onShow, onHide } from "@dcloudio/uni-app";
import { getStateInfo } from "./services/api/account";
import { getDisplayStatue } from "./services/api/system";
import { getLoginCode } from "./utils/wxSdkUtils/account";
import { navigateTo } from "./routes/utils/navigateUtils";
import { RouteName } from "./routes/enums/routeNameEnum";
import { userLogin } from "./utils/accountUtils";
import { isObject } from "./utils/isUtils";
import { useSystemStoreWithoutSetup } from "./stores/modules/system";
let isAlreadyLaunch = false
const systemStore = useSystemStoreWithoutSetup()
onLaunch(async() => {
  console.log("App Launch");
  bootstrap()
  try{
    await checkState()
  }
  catch(e){
    console.log('launch check error',e);
  }
  isAlreadyLaunch = true
});
onShow(async() => {
  console.log("App Show");
  if(isAlreadyLaunch){
    try{
      bootstrap()
      await checkState()
    }
    catch(e){
      console.log('show check error',e);
  }
  }
  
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
async function checkState() {
  let _state:string
  const options = wx.getLaunchOptionsSync()
  if(options.scene == 1167){
    const _extraData = options.referrerInfo.extraData || {}
    const extraData = isObject(_extraData)?_extraData:JSON.parse(_extraData)
    _state = extraData.state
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
}
async function bootstrap() {
  try {
    const res = await getDisplayStatue({version:systemStore.version})
    systemStore.setLimit(res)
  } catch (error) {
    console.log('getDisplayStatue error:',error)
  }
}



</script>
<style lang="scss" >
 @import '/src/wxcomponents/vant/common/index.wxss';
 @import '/src/style/vantVar.wxss';
 @import "/src/static/css/common.scss";

</style>
