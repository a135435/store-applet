<template>
    <view class="levelSwiperContainer">
        <swiper :current="currentRef" class="level-swiper" previous-margin="48rpx" next-margin="48rpx"
            @change="levelSwiperData">
            <swiper-item class="level-swiper-item" :class="{ 'is-active': currentRef == 0 }">
                <view class="level-view" @click.stop>
                    <image class="level-view-Bg" :src="vipLevelBG1" mode="scaleToFill" />
                    <view class="level-view-title colorBronze">已达成</view>
                    <view class="level-propgress">
                        <view class="propgress-title colorBronze">您已达成此等级。</view>
                        <van-progress :percentage="50" stroke-width="8" :show-pivot="false"
                            color="linear-gradient( 90deg, #72D5EC 0%, #89ECF2 100%)" />
                    </view>
                </view>
            </swiper-item>
            <swiper-item class="level-swiper-item" :class="{ 'is-active': currentRef == 1 }">
                <view class="level-view" @click.stop>
                    <image class="level-view-Bg" :src="vipLevelBG2" mode="scaleToFill" />
                    <view class="level-view-title colorSilver">当前等级</view>
                    <view class="level-propgress">
                        <view class="propgress-title colorSilver">您已达成此等级。</view>
                        <van-progress :percentage="50" stroke-width="8" :show-pivot="false"
                            color="linear-gradient( 90deg, #93A5E2 0%, #89BEEA 68%)" />
                    </view>
                </view>
            </swiper-item>
            <swiper-item class="level-swiper-item" :class="{ 'is-active': currentRef == 2 }">
                <view class="level-view" @click.stop>
                    <image class="level-view-Bg" :src="vipLevelBG3" mode="scaleToFill" />
                    <view class="level-view-title colorGold">当前等级</view>
                    <view class="level-propgress">
                        <view class="propgress-title colorGold">需达成上一等级解锁。</view>
                        <van-progress :percentage="50" stroke-width="8" :show-pivot="false"
                            color="linear-gradient( 90deg, #FFE285 0%, #FFAF7E 100%)" />
                    </view>
                </view>
            </swiper-item>

        </swiper>
    </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted } from 'vue'
import vipLevelBG1 from "@/static/images/integralHome/vipLevelBG1.png"
import vipLevelBG2 from "@/static/images/integralHome/vipLevelBG2.png"
import vipLevelBG3 from "@/static/images/integralHome/vipLevelBG3.png"
import { getCsLevel , getPointLevelList } from "@/services/api/integralStore"
import { onLoad, onShow } from '@dcloudio/uni-app'
const currentRef = ref(1)

onLoad(()=>{
    getPointLevelListFn()
})

onShow(()=>{
    getLevelInfo()
})

const getLevelInfo = ()=> {
    getCsLevel().then(res=>{
        // console.log(res,'会员等级信息success');
    }).catch(err=>{
        console.log(err,'会员等级信息错误');
    })
}

const getPointLevelListFn = ()=> {
    getPointLevelList().then(res=>{
        // console.log(res,'会员等级列表success');

    }).catch(err=>{
        console.log(err,'会员信息错误');
        
    })
}


const levelSwiperData = (event) => {
    const { current: current, source: source } = event.detail
    console.log(current, source);
    currentRef.value = current
}

</script>
<style scoped lang="scss">
.levelSwiperContainer {
    .level-swiper {
        height: 380rpx;

        .level-swiper-item {
            box-sizing: border-box;
            display: flex;
            align-items: center;
            justify-content: center;

            .level-view {
                position: relative;
                width: 95%;
                height: 80%;
                transition: width 0.5s ease, height 0.5s ease;

                // border: 1px solid red;
                .level-view-Bg {
                    width: 100%;
                    height: 100%;
                    position: absolute;
                    top: 0px;
                    left: 0px;
                    z-index: -1;
                }

                .level-view-title {
                    font-size: 25rpx;
                    position: absolute;
                    top: 33%;
                    left: 32rpx;
                }

                .level-propgress {
                    width: 90%;
                    position: absolute;
                    bottom: 12%;
                    left: 32rpx;

                    .propgress-title {
                        font-size: 22rpx;
                        margin: 20rpx 0rpx;
                        display: flex;
                        align-items: center;

                        .customer-icon {
                            width: 20rpx;
                            height: 20rpx;
                        }
                    }
                }
            }

        }

        .is-active>.level-view {
            width: 100%;
            height: 100%;
        }
    }

}

.colorBronze {
    color: #5AB5C5;
}

.colorSilver {
    color: #7785B1;
}

.colorGold {
    color: #EEA61D;
}
</style>