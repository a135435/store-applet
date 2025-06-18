<template>
  <view class="video-play-wrapper">
    <movable-area class="movable-area" :style="computedStyle" >
        <movable-view class="movable-view userA" :x="x" :y="y" :friction="99" :damping="99"  direction="all" @change="onChange" @click="handleWindowSwitch(handleTypeEnums.movableView)" v-if="getCurrentVideoMode == 2" >
            <view class="solo-video" >
                <vPusher v-if="!isSelfScreen" />
                <vPlayer v-else :pullInfo="pullSteamUrl[0]" />
            </view>
        </movable-view>
        <view class="userA" v-else @click="handleWindowSwitch(handleTypeEnums.pushWindowA)" >
            <vPusher />
        </view>
        <view class="userB" v-if="getCurrentVideoMode >= 2" @click="handleWindowSwitch(handleTypeEnums.pullWindowB)">
            <vPusher v-if="isSelfScreen && getCurrentVideoMode == 2" />
            <vPlayer v-else :pullInfo="pullSteamUrl[0]" />
        </view>
        <view class="userC" v-if="getCurrentVideoMode == 3" @click="handleWindowSwitch(handleTypeEnums.pullWindowC)" ><vPlayer :pullInfo="pullSteamUrl[1]" /></view>
    </movable-area>
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted, computed} from 'vue'
import vPlayer from "./v-player/index.vue";
import vPusher from "./v-pusher/index.vue";
import { useRectInfo } from "@/hooks";
const { getRectSizeInfo, rectInfo } = useRectInfo();
import useVideoChat from '@/subPackages/Live/hooks/useVideoChat.js';
import { onLoad } from '@dcloudio/uni-app';
const { videoChatStreamUrl, getCurrentVideoMode } = useVideoChat();

onLoad(() => {
    getRectSizeInfo();
    y.value = rectInfo.value.rectbtnHeight + rectInfo.value.mTSize
})
/** 三人通话布局 */
const videoChatLayout = ref('"b b" "b b" "c a"');
const computedStyle = computed(() => {
    const gridAreas = [ '"a a" "a a" "a a"', '"b b" "b b" "b b"', videoChatLayout.value ];
    return {
        gridTemplateAreas: gridAreas[getCurrentVideoMode.value - 1],
    };
});

const enum handleTypeEnums {
    /** 小窗 */
    movableView = 'movable-view',
    /** 推流窗口A */
    pushWindowA = 'push-window-a',
    /** 拉流窗口B */
    pullWindowB = 'pull-window-b',
    /** 拉流窗口C */
    pullWindowC = 'pull-window-c',
}

/** 是否自己大屏 */
const isSelfScreen = ref(false);

/** 窗口切换 */
const handleWindowSwitch = (type) => {
    switch (type) {
        case handleTypeEnums.movableView:
            isSelfScreen.value = !isSelfScreen.value;
            break;
        case handleTypeEnums.pushWindowA:
            videoChatLayout.value = '"a a" "a a" "b c"';
            break;
        case handleTypeEnums.pullWindowB:
            videoChatLayout.value = '"b b" "b b" "c a"';
            break;
        case handleTypeEnums.pullWindowC:
            videoChatLayout.value = '"c c" "c c" "b a"';
            break;
    }
    
};

/** 处理拉流地址 */
const pullSteamUrl = computed(() => {
    const steams = []
    Object.keys(videoChatStreamUrl.pullUrlMap).forEach((key) => {
        steams.push(videoChatStreamUrl.pullUrlMap[key]);
    });
    return steams;
});

const x = ref(10)
const y = ref(10)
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
        grid-template-columns: 50% 50%;
        grid-template-rows: 1fr 1fr 1fr;
        .userA,
        .userB,
        .userC {
            // border: 1px solid white;
        }
        .movable-view{
            width: 224rpx;
            height: 300rpx;
            border-radius: 16rpx ;
            overflow: hidden;
        }
        .solo-video{
            width: 100%;
            height: 100%;
        }
        .userA {
            grid-area: a;
            z-index: 99;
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