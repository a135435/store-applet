<template>
  <view class="list">
    <scroll-view v-if="infoData.length" :scroll-y="true" class="card-list"
                 @scrolltolower="handleLoad"
                 refresher-enabled="{{true}}"
                 refresher-triggered="{{triggered}}"
                 @refresherrefresh="onRefresh"
    >
      <view class="pres-wrapper" v-for="item in infoData">
        <MessageCard :placeOrderKey="placeOrderKey" :info="item"/>
      </view>
    </scroll-view>
    <view class="empty" v-else>
      <view  v-if="loading" >
        <van-loading size="18px">加载中...</van-loading>
      </view>
      <van-empty v-if="emptyRef && !loading" :image="messageIsEmpty"  description="暂无消息"/>
      <van-empty v-else-if="!token" :image="NotLogged"  description="登录后查看"/>
      <van-button v-if="!token" custom-style="background: #1677FF;
                  border-radius: 4px 4px 4px 4px;
                  font-weight: 500;
                  font-size: 14px;
                  color: #FFFFFF;
                  line-height: 22px;
                  text-align: left;
                  font-style: normal;
                  text-transform: none;
                  padding: 6rpx 24rpx;
                  float: right;
                  width: 320rpx;
                  height: 80rpx;
                  border-radius: 1998rpx 1998rpx 1998rpx 1998rpx;"
                  round type="primary" @click="jumpToUrl('Login')">
        登录
      </van-button>
      <van-empty v-if="isNotnet" :image="messageIsEmpty" description="请求失败，检查后刷新"/>
    </view>
    <Tabbar/>
  </view>
</template>
<script lang="ts" setup >
import { ref, reactive ,computed, onMounted } from 'vue'
import { onShow,onLoad } from '@dcloudio/uni-app';
import messageIsEmpty from "@/static/images/message/messageIsEmpty.png";
import NotLogged from "@/static/images/message/NotLogged.png";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
import { useCommon } from "@/hooks";
import MessageCard from "@/pages/Message/components/messageCard.vue";
import Tabbar from "@/components/Tabbar/index.vue";
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
import {routesMap} from "@/routes/maps";
import {RouteName} from "@/routes/enums/routeNameEnum";
import {pageConversation} from "@/services/api/message";
const { setSelectedTabKey, setTabbarDisplay } = useTabbar();
const { info,token } = storeToRefs(userInfoStore())
const { jumpToUrl } = useCommon()
const isNextPageFinishedRef = ref(false)
const isNotnet = ref(false)
const infoData = ref([])
const emptyRef = ref(false)
const triggered = ref(false)
const placeOrderKey = ref(null);
const preType = ref("")
const coursePageVO = {
  current:1,
  size:20,
  total:1
}
onLoad((e) => {
  placeOrderKey.value = e.placeOrder;
  preType.value = e.preType
})
const loading = ref(false)

async function onRefresh(){
  coursePageVO.current = 1
  coursePageVO.total = 1
  infoData.value = []
  isNextPageFinishedRef.value = false
  if (token.value){
    await messageList()
  }
}
onShow(()=>{
  onRefresh()
  setSelectedTabKey(routesMap[RouteName.Message].path)
  setTabbarDisplay(true)
})
async function messageList(){
  emptyRef.value = false
  loading.value = true
  isNotnet.value = false
  try{
    let data = {
      userId:info.value.id,
      interviewStatus:null,
      userType:0
    }
    let resp = await pageConversation({
      data:data,
      pageVO: coursePageVO,
    })
    if(resp){
      const _tempList = infoData.value
      infoData.value = [
        ..._tempList,...resp.pageDTO.records
      ]
      coursePageVO.current = Number(resp.pageDTO.current)
      coursePageVO.size = Number(resp.pageDTO.size)
      coursePageVO.total = Number(resp.pageDTO.total)
    }
    if(resp.pageDTO.records.length == 0){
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
    messageList()
  }
}
</script>
<style scoped lang="scss" >
@import '@/components/Tabbar/style.scss';
.list{
  box-sizing: border-box;
  width: 100vw;
  height: calc(100vh - $tabber-height);
  padding-bottom: 30rpx;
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
  box-sizing: border-box;
}
</style>