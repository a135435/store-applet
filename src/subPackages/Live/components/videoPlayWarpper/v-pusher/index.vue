<template>
  <view class="v-pusher">
    <live-pusher
      class="live-pusher"
      :url="videoChatStreamUrl.pushUrl"
      autopush
      :aspect="getCurrentVideoMode === 3 ? '3:4' : '9:16'"
      :device-position="mediaState.frontOrBack || 'front'"
      :enable-mic="mediaState.isMute"
      :audio-volume-type="mediaState.isSpeakerOn ? 'voicecall' : 'media'"
      id="live-pusher"
      ref="livePushRef"
      @statechange="bindstatechange"
    />
    <view style="color: red; font-size: 24rpx;" >
      {{ mediaState }}
  </view>
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted } from "vue";
import useVideoChat from "@/subPackages/Live/hooks/useVideoChat.js";
const { videoChatStreamUrl, getCurrentVideoMode, mediaState, livePushRef:livePushRef } = useVideoChat();

const bindstatechange = (e)=>{
  console.log('bindstatechange',e);
}
</script>
<style scoped lang="scss">
.v-pusher {
  width: 100%;
  height: 100%;
  border: 1px solid red;
  .live-pusher {
    width: 100%;
    height: 100%;
  }
}
</style>
