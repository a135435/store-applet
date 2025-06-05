<template>
  <view class="video-play-wrapper">
    <movable-area class="movable-area" :disabled="isMove" >
        <movable-view class="movable-view userA" :x="x" :y="y"  direction="all" @change="onChange" v-if="isMove">
            <view class="solo-video" ><vPusher /></view>
        </movable-view>
        <view class="userA" v-else >
            <vPusher />
        </view>
        <view class="userB"><vPlayer :pullInfo="pullSteamUrl[0]" /></view>
        <view class="userC"><vPlayer :pullInfo="pullSteamUrl[1]" /></view>
    </movable-area>
    
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted, computed} from 'vue'
import vPlayer from "./v-player/index.vue";
import vPusher from "./v-pusher/index.vue";

import useVideoChat from '@/subPackages/Live/hooks/useVideoChat.js';
const { videoChatStreamUrl } = useVideoChat();

/** 处理拉流地址 */
const pullSteamUrl = computed(() => {
    const steams = []
    Object.keys(videoChatStreamUrl.pullUrlMap).forEach((key) => {
        steams.push(videoChatStreamUrl.pullUrlMap[key]);
    });
    return steams;
});

const isMove = ref(false) // 是否可以移动 两人才允许
const x = ref(100)
const y = ref(0)
const onChange = (e: any) => {
  x.value = e.detail.x
  y.value = e.detail.y
}

</script>
<style scoped lang="scss">
.video-play-wrapper {
    width: 100%;
    height: calc( 100vh - 400rpx);
    font-size: 80rpx;
    color: #fff;
    .movable-area{
        width: 100%;
        height: 100%;
        display: grid;
        /** 布局第一个占满一行  其余两个平分第二行 */
        grid-template-areas:
        "b  b"
        "b  b"
        "c  a";
        .userA,
        .userB,
        .userC {
            border: 1px solid white;
        }
        .solo-video{
            width: 224rpx;
            height: 300rpx;
        }
        .userA {
            grid-area: a;
            z-index: 999;
        }
        .userB {
            flex: 1;
            grid-area: b;
        }
        .userC {
            flex: 1;
            grid-area: c;
        }

    }
}
</style>