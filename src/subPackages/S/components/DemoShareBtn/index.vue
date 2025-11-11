<template>
    <template v-if="examRoomConfigReactive.roomStyle == RoomStyleEnum.course">
      <template v-if="isQWCourseComputed">
        <van-button v-if='isQWCodeAuthRef!= 1'  @click="openAuthPopup" :custom-style="customStyle">
          <image class="play-icon" :src="ShareIconSrc" alt=""></image>
        </van-button>
        <van-button v-else  open-type="share" :custom-style="customStyle">
          <image class="play-icon" :src="ShareIconSrc" alt=""></image>
        </van-button>
      </template>
      <van-button 
        v-else-if="userStore.userInfo.type == RoleTypeEnum.Admin && userStore.userInfo.id == stateCache.gmId" 
        :custom-style="customStyle"
        open-type="share"
      >
      <image class="play-icon" :src="ShareIconSrc" alt=""></image>
      </van-button>
    </template>
    <template v-else>
      <template v-if="isQWCourseComputed">
        <van-button v-if='isQWCodeAuthRef!= 1' block round :color='props.primaryColor' size="small" @click="openAuthPopup">分享视频</van-button>
        <van-button v-else round :color='props.primaryColor' block size="small" open-type="share">分享视频</van-button>
      </template>
      <van-button 
        v-else-if="userStore.userInfo.type == RoleTypeEnum.Admin && userStore.userInfo.id == stateCache.gmId" 
        block
        round 
        :color='props.primaryColor'
        size="small" 
        open-type="share"
      >
        分享视频
      </van-button>
    </template>
    <van-popup
      :show="popupShowRef"
      overlay-style="z-index:1000001 !important"
      custom-style="z-index:1000002 !important;width:70%;height: auto"
      round
      position="center"
      :close-on-click-overlay="false"
      root-portal
      lock-scroll
    >
      <view class="popup-title">分享校验</view>
      <view class="content-class">

     
      <van-cell-group>
          <van-field
            :value="authCodeRef"
            type="number"
            clearable
            :disabled="isQWCodeAuthRef == 1"
            placeholder="请输入分享校验码"
            @change="handleInputChange"
            use-button-slot
            :border="false"
            custom-style="    
              background: #f8f8f8;
              border-radius: 8px;
              line-height: 28px;
              height: 40px;
              padding: 0px 6px;
              align-items: center;
            "
          >
            <van-button 
              slot="button" 
              :color='props.primaryColor'
              size="small" 
              :disabled="isNullStringOrNullOrUnDef(authCodeRef) || isQWCodeAuthRef == 1"
              @click="onAuthCodeClick"
            >
              验证
            </van-button>
          </van-field>
      </van-cell-group>
    </view>
      <view class="btn-wrapper">
        <van-button block custom-style='border:none;' style='flex: 1;border-right: 1px solid #e9e9e9;' plain @click="onPopupClose">取消</van-button>
        <van-button block custom-style='border:none;' style='flex: 1;' :disabled='isQWCodeAuthRef != 1' open-type="share" plain :color='props.primaryColor'>分享</van-button>
      </view>
    </van-popup>

</template>
<script setup lang="ts">
import { RoleTypeEnum } from '@/enum/S/role';
import { useCourseId } from '@/subPackages/S/Demo/hooks/useCourseId';
import { useExamDetail } from '@/hooks/S/useExamDeatil';
import ShareIconSrc from "@/static/images/stream/share.png"
import { authShareCode, getActivityId } from '@/services/api/S';
import { useUserStore } from '@/stores/S/user';
import { isBoolean, isNullStringOrNullOrUnDef } from '@/utils/isUtils';
import { CacheConfig } from '@/utils/S/cache/config';
import { createCacheStorage } from '@/utils/S/cache/storage';
import { computed, ref, watch } from 'vue';
import { useDemoShareStateState } from './useDemoShareStateState';
import {onLoad} from "@dcloudio/uni-app";
import { RoomStyleEnum } from "@/subPackages/S/Demo/type"
const {courseDetailReactive,examRoomConfigReactive} = useExamDetail()
const userStore = useUserStore()
const stateCacheStorage = createCacheStorage(CacheConfig.State);
const stateCache = stateCacheStorage.get()
const authCodeRef = ref('')
const isAuthLoading = ref(false)
const { courseId } = useCourseId()
const {isQWCourseComputed,isQWCodeAuthRef,setIsQWCodeAuthRef,updateShareActivityId} = useDemoShareStateState()
const props = withDefaults(defineProps<{
  primaryColor?: string
}>(),{
  primaryColor: '#4051FF'
})

const popupShowRef = ref(false)
const customStyle = computed(()=>{
  return `border: none;padding: 0px;padding-top: 4px;display: flex;`
})
watch(()=>courseDetailReactive.id,()=>{
  isQWCodeAuthRef.value = -1
  authCodeRef.value = ''
  isAuthLoading.value = false
},{immediate:true})

function onPopupClose(){
  popupShowRef.value = false
  if(isQWCodeAuthRef.value != 1){
    authCodeRef.value = ''
  }
  isAuthLoading.value = false
}

function openAuthPopup(){
  if(isQWCodeAuthRef.value != 1){
    authCodeRef.value = ''
  }
  isAuthLoading.value = false
  popupShowRef.value = true
}
function handleInputChange(event){
  authCodeRef.value = event.detail
}

async function onAuthCodeClick(){
  if(isAuthLoading.value || isNullStringOrNullOrUnDef(authCodeRef.value)){
    return
  }
  else{
    try{
      isAuthLoading.value = true
      let result = false
      if(isNullStringOrNullOrUnDef(userStore.officialState.qwCode)){
        result = await authShareCode(courseId,authCodeRef.value)
      }
      else{
        result = (authCodeRef.value == userStore.officialState.qwCode?true:false)
      }
      if(isBoolean(result)){
        setIsQWCodeAuthRef(result ? 1 : 0)
      }
      else{ 
        setIsQWCodeAuthRef(result=='true'? 1 : 0)
      }
      if(isQWCodeAuthRef.value == 0){
        uni.showToast({
          title:'分享校验码校验失败，请检查校验码是否正确',
          icon:'none'
        })
      }
      else if(isQWCodeAuthRef.value == 1){
        await updateShareActivityId()
      }
    }
    catch(e){
      uni.showToast({
        title:e,
        icon:'none'
      })
    }
    finally{
      isAuthLoading.value = false
    }
  }
}
</script>
<style scoped lang="less">
.btn-wrapper{
  display: flex;
  justify-content: center;
}
.popup-title{
  padding: 24px 24px 7px;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 16px;
  font-weight: 600;
  box-sizing: border-box;
}
.content-class{
  padding: 20px 20px;
  background: #fff;
}
.play-icon{
  width: 30px;
  height: 30px;
}
</style>