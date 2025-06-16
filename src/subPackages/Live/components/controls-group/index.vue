<template>
  <view class="controls-container">
    <view class="time">{{getCurrentVideoMode}}</view>
    <view class="controls-group" >
      <view class="control-item" @click="handleMute" >
        <image :src="mediaState.isMute ? muteIcon : unMuteIcon" mode="scaleToFill" class="item-img" />
        <view class="item-text">静音</view>
      </view>
      <view class="control-item" @click="handleHangUp">
        <image :src="hangUpIcon" mode="scaleToFill" class="item-img" />
        <view class="item-text">挂断</view>
      </view>
      <view class="control-item" @click="handleSwitchCamera">
        <image :src="mediaState.frontOrBack === 'front' ? switchCameraIcon : unSwitchCameraIcon" mode="scaleToFill" class="item-img" />
        <view class="item-text">切换摄像头</view>
      </view>
      <view class="control-item" @click="handleSpeaker">
        <image :src="mediaState.isSpeakerOn ? unSpeaker : speaker" mode="scaleToFill" class="item-img" />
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

import useVideoChat from '@/subPackages/Live/hooks/useVideoChat.js';
const { mediaState, handleMute, handleSpeaker, handleSwitchCamera, handleHangUp, getCurrentVideoMode } = useVideoChat();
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
    display: flex;
    justify-content: center;
    align-items: center;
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
