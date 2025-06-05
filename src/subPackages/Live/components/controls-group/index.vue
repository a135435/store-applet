<template>
  <view class="controls-container">
    <view class="time">00:01</view>
    <view class="controls" v-if="false">
      <van-button type="default">默认按钮</van-button>
    </view>
    <view class="controls-group" v-else>
      <view class="control-item">
        <image :src="muteIcon" mode="scaleToFill" class="item-img" />
        <view class="item-text">静音</view>
      </view>
      <view class="control-item">
        <image :src="hangUpIcon" mode="scaleToFill" class="item-img" />
        <view class="item-text">挂断</view>
      </view>
      <view class="control-item">
        <image :src="switchCameraIcon" mode="scaleToFill" class="item-img" />
        <view class="item-text">切换摄像头</view>
      </view>
      <view class="control-item">
        <image :src="speaker" mode="scaleToFill" class="item-img" />
        <view class="item-text">扬声器</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted } from "vue";
import hangUpIcon from "@/static/images/inquiry/videoChatIcon/hangUpIcon.png";
import muteIcon from "@/static/images/inquiry/videoChatIcon/muteIcon.png";
import speaker from "@/static/images/inquiry/videoChatIcon/speaker.png";
import switchCameraIcon from "@/static/images/inquiry/videoChatIcon/switchCameraIcon.png";
import unMuteIcon from "@/static/images/inquiry/videoChatIcon/unMuteIcon.png";
import unSpeaker from "@/static/images/inquiry/videoChatIcon/unSpeaker.png";
import unSwitchCameraIcon from "@/static/images/inquiry/videoChatIcon/unSwitchCameraIcon.png";
</script>
<style scoped lang="less">
.controls-container {
  position: fixed;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 400rpx;
  padding: 48rpx 24rpx;
  box-sizing: border-box;
  .time{
    color: #FFFFFF;
    text-align: center;
    padding: 24rpx 0;
    box-sizing: border-box;
  }
  .controls {
  }
  .controls-group {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    width: 100%;
    .control-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 100%;
      gap: 12rpx;

      .item-img {
        width: 128rpx;
        height: 128rpx;
      }
      .item-text{
        font-size: 24rpx;
        color: #FFFFFF;
      }
    }
  }
}
</style>
