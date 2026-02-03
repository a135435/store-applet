<template>
    <View class="onboarding-wrapper" :style="{ 'background': `#fff`, }
        ">
        <van-loading vertical v-if="!showPopup">
            <p style="word-break: break-all;">{{ errorInfoRef }}</p>
        </van-loading>
        
        <!-- 弹窗 -->
        <van-popup v-model:show="showPopup" round closeable @close="navigateToMiniProgram">
            <view class="popup-content">
                <view class="popup-header">
                    <text class="popup-title">提示</text>
                </view>
                <view class="popup-body">
                    <text class="popup-message">是否跳转</text>
                </view>
                <view class="popup-footer">
                    <button class="confirm-btn" @click="navigateToMiniProgram">确定</button>
                </view>
            </view>
        </van-popup>
    </View>
</template>

<script setup lang="ts">
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { CacheConfig } from "@/utils/S/cache/config";
import { createCacheStorage } from "@/utils/S/cache/storage";
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
import { navigateTo, switchTab } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { getLoginCode } from '@/utils/wxSdkUtils/account';
import { accountLogin } from '@/services/api/account';
import { ref, onMounted, nextTick } from "vue";
import {
  getWXUserInfo,
  isAllowDrainage,
  getOfficialState,
  refreshUserInfo,
  getSystemVarValueByList
} from "@/services/api/S";
import { afterLogin } from "@/utils/S/accountUtils";
// import { useOpenLoginDialog } from "../Demo/components/OpenLoginDialog/hooks/useOpenLoginDialog";
import { onShow, onLoad } from "@dcloudio/uni-app";
// import OpenLoginDialog from "@/pages/S/Demo/components/OpenLoginDialog/index.vue"
import { isObject,isString,isEmpty } from "@/utils/isUtils";
import { randomSleep } from "@/utils/S/commonUtils";
import { useSgLogin } from "@/hooks/S/useSgLogin";
import {DPScene, getDPInfoDetail} from "@/services/api/S/dp";
import {SystemVarEnum} from "@/enum/systemVar";
const { sgLogin } = useSgLogin();
const errorInfoRef = ref<string | null>('正在加载中...');
const userStore = useUserStoreWithoutSetup()
const storeUserInfo = useUserInfoStoreWithoutSetup()
const isShowCourseDetailRef = ref(false)
// 控制弹窗显示
const showPopup = ref(false);
// 用于存储跳转参数
const navigateParams = ref({});
const revertType = ref(1)
const getRevertType = async () =>{
  const [revertTypeResp] = await getSystemVarValueByList([SystemVarEnum.revertType])
  revertType.value = Number(revertTypeResp?.value) || 1
}
// const { changeOpenLoginDialogShow } = useOpenLoginDialog()
const codeStorage = createCacheStorage(CacheConfig.Code)

// 关闭弹窗
function closePopup() {
    showPopup.value = false;
}

// 跳转到小程序
function navigateToMiniProgram() {
    wx.navigateToMiniProgram({
        ...navigateParams.value,
        success(res) {
            console.log("跳转成功");
        },
        fail(e) {
            console.log(`跳转失败:${e}`);
            uni.showToast({
                title: '跳转失败',
                icon: 'none'
            });
        }
    });
    closePopup();
}

async function getStoreToken() {
    try {
        const _loginCode = await getLoginCode();
        const userInfo: any = await accountLogin({
            code: _loginCode,
            sharingType: 1
        })
        storeUserInfo.setUserInfo(userInfo)
        storeUserInfo.setUnionId(userInfo.encryptUnionId)
        storeUserInfo.setToken(userInfo.token)
    } catch (error) {
      throw new Error(error)
    }
}

// 判断用户注册时间是否已满三天
function isRegisterTimeMoreThanThreeDays(registerTime: string): boolean {
  if (!registerTime) {
    return false;
  }

  // 将注册时间字符串转换为日期对象
  const registerDate = new Date(registerTime.replace(/-/g, '/')); // 兼容 Safari
  // 获取当前时间
  const nowDate = new Date();

  // 计算时间差（毫秒）
  const timeDifference = nowDate.getTime() - registerDate.getTime();

  // 转换为天数
  const daysDifference = timeDifference / (1000 * 60 * 60 * 24);

  // 判断是否满三天
  return daysDifference >= 3;
}

async function handleAfterLogin() {
    try {
        const userStore = useUserStoreWithoutSetup();
        let isAllowDrainageFlag = true
        let isDPMode = false
        try {
            isDPMode = userStore.officialState.isDPMode
        }
        catch (e) {
            isDPMode = false
        }
        if (!isDPMode) {
            try {
                const resp = await isAllowDrainage()
                isAllowDrainageFlag = resp === 'true' ? true : false
            }
            catch (e) {
                isAllowDrainageFlag = true
            }
        }
        else {
            isAllowDrainageFlag = true
        }
        if(userStore.officialState.scene == DPScene.Course){
            if ((userStore.userInfo.dealerId && userStore.userInfo.groupMgrId && userStore.userInfo.groupMgrId !== '1000') || isAllowDrainageFlag) {
                isShowCourseDetailRef.value = true
                const dpStorage = createCacheStorage(CacheConfig.DPConfig)
                let relationJumpApplet: any = {}
                if (dpStorage.get('relationJumpAppletJson')){
                  relationJumpApplet = JSON.parse(dpStorage.get('relationJumpAppletJson') || '')
                }
                if (!isEmpty(relationJumpApplet)) {
                  // 对象不为空
                  const keys = Object.keys(relationJumpApplet)
                  // 随机获取一个key值
                  if (keys.length > 0) {
                    const randomKey = keys[Math.floor(Math.random() * keys.length)];
                    console.log("随机获取的key值:", randomKey);
                    console.log("对应的value值:", relationJumpApplet[randomKey]);
                    if(userStore.userInfo.type == 1 && (!isRegisterTimeMoreThanThreeDays(userStore.userInfo.registerTime) || !userStore.userInfo.registerTime)){
                      // 设置跳转参数并显示弹窗
                      navigateParams.value = {
                        appId: randomKey,
                        path: `${relationJumpApplet[randomKey]?.path}?state=${userStore.miniProgramState}`,
                        extraData: {},
                        envVersion: relationJumpApplet[randomKey]?.envVersion
                      };
                      showPopup.value = true;
                    }else {
                      // 非会员且
                      navigateTo({
                        url: RouteName.Demo,
                      });
                    }
                  }else {
                    // 设置跳转参数并显示弹窗
                    navigateTo({
                      url: RouteName.Demo,
                    });
                  }
                }else {
                  // 设置跳转参数并显示弹窗
                  navigateTo({
                    url: RouteName.Demo,
                  });
                }
                //获取商城token
                getStoreToken()
            }
            else {
                uni.showToast({
                    title: `您当前无权限观看该内容`,
                    icon: "none",
                });
                codeStorage.remove()
                // changeOpenLoginDialogShow(false)
                errorInfoRef.value = '您当前无权限观看该内容';
                // navigateTo({
                //     url: RouteName.Home,
                // });
            }
        }
         else if(userStore.officialState.scene == DPScene.MemberSignup || userStore.officialState.scene == DPScene.DealerSignup || userStore.officialState.scene == DPScene.MgrSignup){
            navigateTo({
                url: RouteName.Signup,
            });
            return
        }
    }
    catch (e) {

    }
}

onLoad(async (e) => {
    if (e.state) {
        isShowCourseDetailRef.value = true;
        sgLogin(e.state);
        return
    }else if (e.scene) {
      if (e.scene.substring(0, 3) == "sg_" || e.scene.startsWith('QrLink_')) {
        await sgLogin(e.scene);
        return
      }
    }

    isShowCourseDetailRef.value = false

    const code = codeStorage.get()

    // changeOpenLoginDialogShow(false)

    const authStorage = createCacheStorage(CacheConfig.Token);
    const _token = authStorage.get("value");
    const _wxappid = authStorage.get("wxappId");

    if (_token && _wxappid == userStore.officialState.appId) {
        try {
          await getRevertType()
          if(revertType.value == 2){
            codeStorage.remove()
            authStorage.remove()
            navigateTo({
              url: RouteName.SWebView,
            });
            return
          }else{
            const resp = await refreshUserInfo()
            await afterLogin(resp)
            await handleAfterLogin()
            return
          }
        }
        catch (e) {
            codeStorage.remove()
            authStorage.remove()
            navigateTo({
                url: RouteName.SWebView,
            });
        }



    }
    else {
        if (code) {
            try {
                // const loginParams = {
                //     type: 'wx',
                //     appId: userStore.officialState.appId,
                //     code: code,
                //     stateType: 'course',
                //     state: userStore.officialState.state
                // }
                const loginParams = {
                    type: 'wx',
                    appId: userStore.officialState.appId,
                    code: code,
                    
                }
                if(userStore.officialState.scene == DPScene.Course){
                    loginParams.stateType = 'course'
                    loginParams['state'] = userStore.officialState.state
                }
                else if(userStore.officialState.scene == DPScene.MemberSignup){
                    loginParams.stateType = 'link'
                    loginParams['state'] = userStore.officialState.state
                }
                else if(userStore.officialState.scene == DPScene.DealerSignup || userStore.officialState.scene == DPScene.MgrSignup){
                    loginParams.stateType = 'notVerify'
                }
                await randomSleep(100, 150)
                const resp = await getWXUserInfo(loginParams)
                await randomSleep(100, 150)
                await afterLogin(resp)
                await handleAfterLogin()
            }
            catch (e) {
                codeStorage.remove()
                uni.showToast({
                    title: `err:${e}`,
                    icon: "none",
                });
                console.log(e, "登录失败");
                // changeOpenLoginDialogShow(false)
                errorInfoRef.value = `登录异常，请刷新小程序重试:${e}`;
                // navigateTo({
                //     url: RouteName.Home,
                // });
            }
        }
        else {
            navigateTo({
                url: RouteName.SWebView,
            });
        }
    }
})
</script>

<style lang="less" scoped>
.onboarding-wrapper {
    background-repeat: no-repeat;
    background-position: center;
    background-size: contain;
    height: 100vh;
    width: 100vw;
    display: flex;
    justify-content: center;
    align-items: center;
}

.blur-wrapper {
    width: 100%;
    height: 100%;
    // padding-top: 24%;
    background-color: rgba(153, 153, 153, 0.7);
    display: flex;
    justify-content: center;
    align-items: center;
    box-sizing: border-box;
    -webkit-backdrop-filter: blur(10px);
    backdrop-filter: blur(10px);
}

.popup-content {
    padding: 20px;
    width: 80vw;
}

.popup-header {
    text-align: center;
    margin-bottom: 20px;
}

.popup-title {
    font-size: 18px;
    font-weight: bold;
}

.popup-body {
    margin-bottom: 30px;
    text-align: center;
}

.popup-message {
    font-size: 16px;
}

.popup-footer {
    display: flex;
    justify-content: space-between;
}

.confirm-btn {
  background-color: #007aff;
  color: white;
  width: 50%;
  border-radius: 25rpx;
  border: none;
}

.cancel-btn {
    background-color: #f0f0f0;
}

.confirm-btn {
    background-color: #007aff;
    color: white;
}
</style>