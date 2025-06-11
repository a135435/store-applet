<template>
  <view class="v-player">
    <live-player
      class="live-player"
      :src="pullInfo.url"
      autoplay
      @statechange="statechange"
      @error="error"
      mode="RTC"
    />
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
const props = withDefaults(defineProps<{
  pullInfo: any
}>(), {
  pullInfo: {
    url:'',
    uid:'0',
  },
});

const statechange = (e: any) => {
  console.log('statechange', e.detail.code);
};
const error = (e: any) => {
  console.error('error', e.detail.errMsg);
};
</script>

<style lang="scss" scoped>
.v-player {
  width: 100%;
  height: 100%;
  border: 1px solid red;
    .live-player {
        width: 100%;
        height: 100%;
    }
}
</style>
