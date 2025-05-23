<template>
  <view class="list">
    <view class="list-top">
      <view class="list-top-box">
        <view style="display:flex">
          <view class="list-icon"></view>
          购药处方
        </view>
        <view @click="jumpToUrl('PrescriptionList',{preType: PreType.HasOpen})">
          <van-icon name="arrow" />
        </view>
      </view>
    </view>
    <scroll-view v-if="infoData.length" :scroll-y="true" class="card-list"
                 @scrolltolower="handleLoad"
                 refresher-enabled="{{true}}"
                 refresher-triggered="{{triggered}}"
                 @refresherrefresh="onRefresh"
    >
      <view class="pres-wrapper" v-for="(item,index) in infoData" :key="index">
        <prescriptionsCard :placeOrderKey="placeOrderKey" :info="item"/>
      </view>
    </scroll-view>
    <view class="empty" v-else>
      <view v-if="loading" >
        <van-loading size="18px">加载中...</van-loading>
      </view>
      <van-empty v-if="emptyRef && !loading || !token" :image="EmptyPres"  description="暂无处方单，请问诊开方哦"/>
      <van-button v-if="!token" custom-style="padding:0 60rpx" round type="primary" @click="jumpToUrl('Login')">
        登录查看处方单列表
      </van-button>
      <van-empty v-if="isNotnet" :image="NoInter" description="请求失败，检查后刷新"/>
    </view>
  </view>
</template>
<script lang="ts" setup >
import { ref, reactive ,computed, onMounted } from 'vue'
import prescriptionsCard from "./components/prescriptionsCard.vue"
import {getPage, getPageForPresTab} from '@/services/api/prescription';
import { onShow,onLoad } from '@dcloudio/uni-app';
import EmptyPres from "@/static/images/prescription/emptyPres.png";
import NoInter from "@/static/images/prescription/noInter.png";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
import { useCommon } from "@/hooks";
import {PreType} from "@/pages/User/types";
const { token } = storeToRefs(userInfoStore())
const { jumpToUrl } = useCommon()
const isNextPageFinishedRef = ref(false)
const isNotnet = ref(false)
const infoData = ref([])
const emptyRef = ref(false)
const triggered = ref(false)
const placeOrderKey = ref(null);
const presId = ref<string>("")
const coursePageVO = {
  current:1,
  size:20,
  total:1
}
onLoad((e) => {
  presId.value = e.presId
})
const loading = ref(false)
async function onRefresh(){
  coursePageVO.current = 1
  coursePageVO.total = 1
  infoData.value = []
  isNextPageFinishedRef.value = false
  if(token.value){
    await myPrescriptList()
  }else{
  }

}
onShow(()=>{
  onRefresh()
})
async function myPrescriptList(){
  emptyRef.value = false
  loading.value = true
  isNotnet.value = false
  try{
    let resp;
    if(presId.value){
      resp = await getPageForPresTab({
        data:{
          presId:presId.value
        },
        pageVO: coursePageVO,
      })
    }else{
      resp = await getPage({
        pageVO: coursePageVO,
      })
    }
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
    myPrescriptList()
  }
}
</script>
<style scoped lang="scss" >
.list{
  box-sizing: border-box;
  width: 100vw;
  height: 100vh;
  background-color: #F8F8F8;
  padding-bottom: 30rpx;
  .list-top{
    display: flex;
    padding: 24rpx 32rpx 24rpx 24rpx;
    background: #F3F3F3;
    justify-content: space-between;
    font-weight: 500;
    font-size: 32rpx;
    color: #333333;
    line-height: 48rpx;
    text-align: left;
    font-style: normal;
    text-transform: none;
    .list-top-box{
      display: flex;
      width: 100%;
      justify-content: space-between;
      padding: 24rpx 32rpx 24rpx 24rpx;
      background: #FFFFFF;
      border-radius: 16rpx 16rpx 16rpx 16rpx;
      .list-icon{
        width: 6rpx;
        height: 24rpx;
        background: #1677FF;
        border-radius: 198rpx 198rpx 198rpx 198rpx;
        margin: 12rpx 16rpx 12rpx 0;
      }
    }
  }
  .card-list {
    height: 100%;
  }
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
  padding: 20rpx 20rpx 0 20rpx;
  box-sizing: border-box;
}
</style>