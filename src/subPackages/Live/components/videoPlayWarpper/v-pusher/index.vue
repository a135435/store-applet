<template>
  <view class="v-pusher">
    <live-pusher
      class="live-pusher"
      :url="videoChatStreamUrl.pushUrl"
      autopush
      :aspect="getCurrentVideoMode === 3 ? '3:4' : '9:16'"
      :device-position="mediaState.frontOrBack || 'front'"
      :enable-mic="true"
      :audio-volume-type="mediaState.isSpeakerOn ? 'media' : 'voicecall'"
      id="live-pusher"
      ref="livePushRef"
      @statechange="bindstatechange"
      @netstatus="bindnetstatus"
    />
    <!-- <view style="color: red; font-size: 24rpx;" >
      {{ mediaState }}
  </view> -->
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted } from "vue";
import useVideoChat from "@/subPackages/Live/hooks/useVideoChat.js";
const { videoChatStreamUrl, getCurrentVideoMode, mediaState, livePushRef:livePushRef,pusherStateChange, pusherNetStatusChange,publish, unpublish } = useVideoChat();

const bindstatechange = async (e)=>{
  console.log('pusherStatechange',e, 'code', e.detail.code);
  // emit to page
      // this.triggerEvent('pusherstatechange', e);
      pusherStateChange(e)

      switch (e.detail.code) {
        case -1307:
          pusherNetStatusChange({
            detail: {
              info: {
                videoFPS: 0,
                videoGOP: 0,
              },
            },
          })
          await unpublish()
          publish()
          break;
        case 5001:
        case 1008:
          break;
        default:
          break;
      }
}

const bindnetstatus = (e)=>{
  console.log('pusherNetstatus',e, 'code', e.detail.code);
  pusherNetStatusChange(e)
}
</script>
<style scoped lang="scss">
.v-pusher {
  width: 100%;
  height: 100%;
  // border: 1px solid red;
  .live-pusher {
    width: 100%;
    height: 100%;
  }
}
</style>
