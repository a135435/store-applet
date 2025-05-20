<template>
  <view class="list">
    <scroll-view v-if="messageList.length" :scroll-y="true" class="card-list"
                 @scrolltolower="handleLoad"
                 refresher-enabled="{{true}}"
                 refresher-triggered="{{triggered}}"
                 @refresherrefresh="onRefresh"
    >
      <view class="pres-wrapper" v-for="(item,index) in messageList" :key="index">
        <MessageCard :info="item"/>
      </view>
    </scroll-view>
    <view class="empty" v-else>
      <view  v-if="MessageLoading" >
        <van-loading size="18px">加载中...</van-loading>
      </view>
      <van-empty v-if="emptyRef && !MessageLoading" :image="messageIsEmpty"  description="暂无消息"/>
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
import UserMessage from "@/pages/Message/hooks/useMessage"
const { getMessageList,messageList,handleLoad,messagePageVO,MessageLoading }  = UserMessage()
const { setSelectedTabKey, setTabbarDisplay } = useTabbar();
const { info,token } = storeToRefs(userInfoStore())
const { jumpToUrl } = useCommon()
const isNextPageFinishedRef = ref(false)
const isNotnet = ref(false)
const emptyRef = ref(false)
const triggered = ref(false)
async function onRefresh(){
  messagePageVO.current = 1
  messagePageVO.total = 1
  messageList.value = []
  isNextPageFinishedRef.value = false
  if (token.value){
    await getMessageList()
  }
}
onShow(()=>{
  if (messageList.value.length < 1){
    onRefresh()
  }
  setSelectedTabKey(routesMap[RouteName.Message].path)
  setTabbarDisplay(true)
})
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