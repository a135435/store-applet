<template>
  <view class="v-player">
    <live-player
      class="live-player"
      :src="pullInfo.url"
      autoplay
      @statechange="statechange"
      @netstatus="netstatus"
      @error="error"
      mode="RTC"
      object-fit="fillCrop"
    />
      <!-- <image
        v-if="getCurrentVideoMode == 3" class="audio-icon"
        :src="pullInfo.streamType.audio ? unMuteIcon : muteIcon"
        mode="scaleToFill"
      /> -->
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import unMuteIcon from "@/static/images/inquiry/videoChatIcon/unMuteIcon.png";
import muteIcon from "@/static/images/inquiry/videoChatIcon/muteIcon.png";
import useVideoChat from "@/subPackages/Live/hooks/useVideoChat.js"
const { getCurrentVideoMode, playerStateChange, playerNetStatusChange,subscribe } = useVideoChat();
const props = withDefaults(defineProps<{
  pullInfo: any
}>(), {
  pullInfo: {
    url:'',
    uid:'0',
  },
});

const statechange = (e: any) => {
  console.log('playerStatechange', e, 'code', e.detail.code);
    playerStateChange({
      uid: props.pullInfo.uid,
      e,
      screen: false,
    })
    switch (e.detail.code) {
      case -2301:
        subscribe(props.pullInfo.uid, false)
        break;
      default:
        break;
    }
};

const netstatus = (e: any) => {
  console.log('playerNetstatus', e);
  playerNetStatusChange({
      uid: props.pullInfo.uid,
      e,
      screen: false,
    })
};

const error = (e: any) => {
  console.error('error', e.detail.errMsg);
};
</script>

<style lang="scss" scoped>
.v-player {
  width: 100%;
  height: 100%;
  // border: 1px solid red;
  position: relative;
    .live-player {
        width: 100%;
        height: 100%;
    }
    .audio-icon{
      position: absolute;
      bottom: 10rpx;
      right: 10rpx;
      width: 40rpx;
      height: 40rpx;
      .audio-icon-img{
        width: 100%;
        height: 100%;
      }
    }
}
</style>
