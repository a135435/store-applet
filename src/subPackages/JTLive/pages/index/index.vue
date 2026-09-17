<!--
  直播间页面（重构）

  @description
  小程序直播间主页面，支持：
  - 直播播放器（BasePlayer）
  - 评论列表（CommentList，预留）
  - IM 互动（IM SDK）
  - 权限控制

  @version 1.0.0
  @date 2026-04-02
-->
<template>
  <page-meta>
    <page-skyline render-by-skyline="true" default-display-block="true" disable-smooth="false" />
  </page-meta>
  <view class="live-room-page">
    <LiveRoomContent />
    <FeedbackButton />
    <RoomStatusPopup />
  </view>
</template>

<script setup lang="ts">
/**
 * JTLive 主页面壳层
 *
 * @description
 * 当前页面只保留三类职责：
 * - 挂载 Skyline 页面配置
 * - 组合 `LiveRoomContent`
 * - 通过 `useLiveRoomPage` 暴露页面事件和状态
 */

import LiveRoomContent from '@/subPackages/JTLive/components/room/LiveRoomContent/index.vue'
import FeedbackButton from '@/subPackages/JTLive/components/feedback/FeedbackButton/index.vue'
import RoomStatusPopup from '@/subPackages/JTLive/components/room/RoomStatusPopup/index.vue'
import { useLiveRoomPage } from './hooks/useLiveRoomPage'
import { provideLiveRoomPageContext } from './hooks/useLiveRoomPageContext'
import { onShareAppMessage } from '@dcloudio/uni-app'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { isWebCourseState } from '@/utils/JTLive/state'

import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/S/cache/config";
import { buildCheckSharePath, buildSharePath } from "@/utils/sharePath";
// 只引 JTLive 自身的路由表：避免把全量 routesMap（14 个 map）打进 JTLive 分包
import { JTLive as JTLiveRouteMap } from "@/routes/maps/jtlive.map";
import { RouteName } from "@/routes/enums/routeNameEnum";
// import { useChatMock } from './mock/useChatMock'

const page = useLiveRoomPage()

provideLiveRoomPageContext(page)

const userStore = useUserStoreWithoutSetup()

/** 直播间页面路径（兜底字面量与 jtlive.map.ts 的 JTLive 路由一致，防路由表被裁剪） */
const LIVE_ROOM_PAGE_PATH =
  JTLiveRouteMap[RouteName.JTLive]?.path || 'subPackages/JTLive/pages/index/index'

// onShareAppMessage(() => {
//   const courseDto = userStore.officialState?.courseDto
//   const actualState = userStore.officialState?.state
//   const shareState = isWebCourseState(actualState)
//     ? actualState
//     : userStore.miniProgramState

//   const sharePath = shareState
//     ? `/subPackages/JTLive/pages/check/index?state=${shareState}`
//     : `/subPackages/JTLive/pages/index/index?liveId=${page.liveInfo.value?.liveId || ''}`

//   return {
//     title: courseDto?.title || page.liveInfo.value?.title || '直播课程',
//     path: sharePath,
//     imageUrl: courseDto?.img || page.liveInfo.value?.cover || '',
//   }
// })

// 修改分享事件，添加校验码逻辑
onShareAppMessage(() => {
  const promise = new Promise((resolve) => {
    const dpStorage = createCacheStorage(CacheConfig.DPConfig)
    const dpStorageCache = dpStorage.get() || {}
    // 优先 dpStorageCache → 兜底 rawMiniProgramState
    const miniProgramState =
      dpStorageCache.miniProgramState ||
      userStore.rawMiniProgramState ||
      ''

    const courseDto = userStore.officialState?.courseDto
    const liveId = page.liveInfo.value?.liveId || ''
    // 优先带 state 的中转页（能恢复登录态）；state 不可用/缺失时回退直播间直链：
    // 无 state 的 Check 会走「清缓存 → 跳公众号授权页」白屏，比直链更糟。
    // 注意直链兜底只保证卡片能打开（新用户无 state 进直播间仍会提示缺少参数），
    // 两者都拿不到时不传 path，由微信回退当前页。
    const sharePath =
      buildCheckSharePath(miniProgramState) ||
      (liveId ? buildSharePath(LIVE_ROOM_PAGE_PATH, { liveId }) : '')
    const shareData = {
      title: courseDto?.title || page.liveInfo.value?.title || '直播课程',
      imageUrl: courseDto?.img || page.liveInfo.value?.cover || '',
      ...(sharePath ? { path: sharePath } : {}),
    }
    resolve(shareData)
  })
  return { promise }
})

// 聊天 Mock：模拟生产每秒 40 条评论，autoStart 自动启动，onUnmounted 自动清理
// useChatMock({
//   autoStart: true,
//   duration: 0,
//   interval: 1000,
//   minMessages: 40,
//   maxMessages: 40,
// })
</script>

<style lang="scss" scoped>
.live-room-page {
  // 固定整页视口，减少小程序键盘弹起时 100vh 重算带来的直播画面上移。
  position: fixed;
  inset: 0;
  background-color: #090909;
  overflow: hidden;
  contain: layout style paint;
  isolation: isolate;
  transform: translateZ(0);
}
</style>
