<template>
  <view class="list">
    <view v-if="infoData.length" class="pres-wrapper" v-for="(item,index) in infoData" :key="index">
      <appointment-for-medical-card :info="item" @share="sharingInquiryId = $event"/>
    </view>
    <view class="empty" v-else>
      <view  v-if="loading" >
        <van-loading size="18px">加载中...</van-loading>
      </view>
      <van-empty v-if="emptyRef && !loading || !token" :image="EmptyPres"  description="暂无问诊预约"/>
      <van-button v-if="!token" custom-style="padding:0 60rpx" round type="primary" @click="jumpToUrl('Login')">
        登录查看问诊预约列表
      </van-button>
      <van-empty v-if="isNotnet" :image="NoInter" description="请求失败，检查后刷新"/>
    </view>
  </view>
</template>
<script lang="ts" setup >
import { ref, reactive ,computed, onMounted } from 'vue'
import {presNew, presMyPreBook, physAssist} from '@/services/api/user';
import { onShow, onLoad, onShareAppMessage } from '@dcloudio/uni-app';
import EmptyPres from "@/static/images/prescription/emptyPres.png";
import NoInter from "@/static/images/prescription/noInter.png";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
import { useCommon } from "@/hooks";
import AppointmentCard from "@/subPackages/User/myAppointmentList/components/appointmentCard.vue";
import myAppointment from "@/subPackages/User/myAppointmentList/hooks";
import AppointmentForMedicalCard
  from "@/subPackages/User/appointmentForMedicalConsultation/components/appointmentForMedicalCard.vue";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { routesMap } from "@/routes/maps";
const { token } = storeToRefs(userInfoStore())
const { jumpToUrl } = useCommon()
const isNextPageFinishedRef = ref(false)
const isNotnet = ref(false)
const infoData = ref([])
/** 当前触发微信好友分享的问诊单 ID */
const sharingInquiryId = ref<string>("")
const emptyRef = ref(false)
const triggered = ref(false)
const preType = ref("")
const coursePageVO = {
  current:1,
  size:20,
  total:1
}
onLoad((e) => {
  preType.value = e.preType
  // #ifdef MP-WEIXIN
  wx.hideShareMenu({ menus: ["shareAppMessage"] });
  // #endif
})
/** 分享预约单时只携带问诊单 ID，封面使用微信页面截图 */
onShareAppMessage((target: any) => {
  const inquiryId = target.from === "button"
    ? String(target.target?.dataset?.detail?.inquiryId || sharingInquiryId.value)
    : sharingInquiryId.value;
  return {
    title: "问诊预约单",
    path: `/${routesMap[RouteName.AppointmentShare].path}?inquiryId=${encodeURIComponent(inquiryId)}`,
  };
});
const loading = ref(false)
async function onRefresh(){
  coursePageVO.current = 1
  coursePageVO.total = 1
  infoData.value = []
  isNextPageFinishedRef.value = false
  if(token.value){
    await presInit()
  }
}
onShow(()=>{
  onRefresh()
})
async function presInit(){
  emptyRef.value = false
  loading.value = true
  isNotnet.value = false
  try{
    let resp;
    resp = await physAssist({
      pageVO: coursePageVO,
    })
    if(resp){
      const _tempList = infoData.value
      infoData.value = [
        ..._tempList,...resp.records
      ]
      coursePageVO.current = Number(resp.current)
      coursePageVO.size = Number(resp.size)
      coursePageVO.total = Number(resp.total)
    }
    if(resp.records.length == 0){
      emptyRef.value = true
    }
    loading.value = false
  }
  catch(e){
    console.log(e);
    isNotnet.value = true
    loading.value = false
    await uni.showToast({
      title: `${e}`,
      icon: "error",
      mask: true
    });
  }

}
function handleLoad(){
  let currentSize = coursePageVO.current * coursePageVO.size
  let shouldIncrement = currentSize < coursePageVO.total;
  if(shouldIncrement){
    coursePageVO.current++
    presInit()
  }
}
</script>
<style scoped lang="scss" >
.list{
  box-sizing: border-box;
  width: 100vw;
  height: 100%;
  min-height:100vh;
  background-color: #F3F3F3;
  padding-bottom: 30rpx;
  .empty{
    width: 100%;
    // height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    :deep(.van-empty) {
      padding-bottom: 0;
    }
    :deep(.van-empty__image){
      width: 520rpx;
      height: 480rpx;
    }
  }
}
.pres-wrapper{
  padding: 24rpx 24rpx 0 24rpx ;
  box-sizing: border-box;
}
</style>
