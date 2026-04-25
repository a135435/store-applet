<template>
    <view>
        <template v-if="courseMinVirtualNum && courseMaxVirtualNum">
            <!-- <view v-if="props.displayUserInfo" class="virtual-number-userInfo-wrapper">
                <img class='share-img avatar' :src="userStore.userInfo.avatarImg" alt="">
                <view class="info-wrapper">
                    <p class="nick-name">{{ userStore.userInfo.name }}</p>
                    <view class="virtual-number">
                        <img class="share-img" :src="PopularitySrc" alt="">
                        <p class="count">{{ randomUserCountRef }}</p>
                    </view>
                </view>
               
            </view>
            <view v-else-if="props.text" class="virtual-number-text-wrapper">
                <img class="share-img" :src="PopularitySrc" alt="">
                <p>在线人数·</p>
                <p class="count">{{ randomUserCountRef }}</p>
            </view>
            <view v-else class='virtual-number-wrapper'>
                <img class="share-img" :src="PopularitySrc" alt="">
                <p>在线人数</p>
                <p class="count">{{ randomUserCountRef }}</p>
            </view> -->
            <view class="virtual-number-badge">
                <text class="virtual-number-badge__icon">&#x1F525;</text>
                <text class="virtual-number-badge__label">在线人数</text>
                <text class="virtual-number-badge__count">{{ randomUserCountRef }}</text>
            </view>
        </template>
    </view>
</template>
<script setup lang="ts">
    import PopularitySrc from "@/static/images/tabbar/cart.png"
    import { useExamDetail } from "../../../../../hooks/S/useExamDeatil";
    import { onBeforeUnmount, onMounted } from "vue";
    import { useUserStore } from "@/stores/S/user";
import { useCourseVirtualNumber } from "./hooks/useCourseVirtualNumber";
    const userStore = useUserStore()
    interface VirtualNumberProps{
        /**是否只显示文本简约模式 */
        text?:boolean
        displayUserInfo?:boolean
    }

    const props = withDefaults(defineProps<VirtualNumberProps>(),{
        text:false,
        displayUserInfo:false
    })
    const {
        startCalcCourseVirtualNumberTimer,
        stopCalcCourseVirtualNumberTimer,
        randomUserCountRef,
        courseMinVirtualNum,
        courseMaxVirtualNum
    } = useCourseVirtualNumber()
    onMounted(()=>{
        startCalcCourseVirtualNumberTimer()
    })
    onBeforeUnmount(()=>{
        stopCalcCourseVirtualNumberTimer()
    })


</script>
<style scoped lang="less">
@import "@/styles/defaultVar.less";
    // .virtual-number-wrapper{
    //     display: inline-flex;
    //     height: 22px;
    //     align-items: center;
    //     background: rgba(0,0,0,0.6);
    //     border-radius: 100px;
    //     padding: 0px 6px;
    //     .share-img{
    //         height: 14px;
    //         margin-right: 4px;
    //     }
    //     p{
    //         color: #fff;
    //         font-size: 12px;
    //     }
    //     .count{
    //         margin-left: 4px;
    //     }
    // }
    // .virtual-number-text-wrapper{
    //     @height:14px;
    //     display: inline-flex;
    //     align-items: center;
    //     .share-img{
    //         height: @height;
    //         margin-right: 4px;
    //     }
    //     p{
    //         color: #666666;
    //         font-size: 11px;
    //         line-height: @height;
    //     }
    //     .count{
    //         margin-left: 4px;
    //     }
    // }
    // .virtual-number-userInfo-wrapper{
    //     display: flex;
    //     align-items: center;
    //     padding: 2px 5px;
    //     background: rgba(0,0,0,0.4);
    //     border-radius: 51px;
    //     width: 120px;
    //     .avatar{
    //         height: 26px;
    //         width: 26px;
    //         border-radius: 50%;
    //         overflow: hidden;
    //         margin-right: 4px;
    //     }
    //     .info-wrapper{
    //         font-size: 12px;
    //         line-height: 16px;
    //         color:#fff;
    //         width: calc(100% - 30px);
    //         .nick-name{
    //             white-space: nowrap;
    //             text-overflow: ellipsis;
    //             overflow: hidden;
    //         }
    //         .virtual-number{
    //             display: flex;
    //             background:transparent;
    //             width: 100%;
    //             font-size:10px;
    //             align-items: center;
    //             .share-img{
    //                 height: 14px;
    //             }
    //         }
    //     }
    // }
    /* 虚拟在线人数胶囊（fixed 定位，与经营信息组件对齐） */
.virtual-number-badge {
  position: fixed;
  left: 0;
  z-index: 21;
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 0 12px 12px 0;
  box-sizing: border-box;

  &__icon {
    font-size: 13px;
    margin-right: 3px;
  }

  &__label {
    font-size: 13px;
    color: rgba(255, 255, 255, 0.7);
    line-height: 26px;
  }

  &__count {
    margin-left: 4px;
    font-size: 13px;
    font-weight: 600;
    color: #fff;
    line-height: 26px;
  }
}
</style>