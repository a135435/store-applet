<template>
  <view class="live-container">
      <videoPlayWarpper/>
    <!-- 操作 -->
    <controls-group />
  </view>
</template>
<script setup lang="ts">
import controlsGroup from "./components/controls-group/index.vue";
import videoPlayWarpper from "./components/videoPlayWarpper/index.vue";
import { onLoad } from '@dcloudio/uni-app'
import useVideoChat from '@/subPackages/Live/hooks/useVideoChat.js';
const { init } = useVideoChat();
onLoad(() => {
  // 初始化视频通话
  const uid = "user2";
  const roomId = "test1234";
  const token = "001683a5e93cd8a350179707168QwD486ICnlM+aB6OR2gIAHRlc3QxMjM0BQB1c2VyMgYAAAAejkdoAQAejkdoAgAejkdoAwAejkdoBAAejkdoBQAejkdoIABwaeWAbxW/TwEPddUV5sTu1aiQnZPK1szlFGGY1rjayA==";
  init({uid, roomId, token})
});

</script>
<style lang="scss" scoped>
.live-container {
  height: 100vh;
  width: 100vw;
  background: #272323;
}
</style>
