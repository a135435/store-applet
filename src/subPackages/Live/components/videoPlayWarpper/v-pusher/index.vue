<template>
  <view class="v-pusher" >
    <live-pusher class="live-pusher" :url="videoChatStreamUrl.pushUrl" autopush />
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted} from 'vue';
import useVideoChat from '@/subPackages/Live/hooks/useVideoChat.js';
const { videoChatStreamUrl } = useVideoChat();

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