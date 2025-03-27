<template>
    <div>
        <template v-if="courseMinVirtualNum && courseMaxVirtualNum">
            <div v-if="props.displayUserInfo" class="virtual-number-userInfo-wrapper">
                <image class='avatar' :src="userStore.userInfo.avatarImg" alt=""></image>
                <div class="info-wrapper">
                    <p class="nick-name">{{ userStore.userInfo.name }}</p>
                    <div class="virtual-number">
                        <image :src="PopularitySrc" alt=""></image>
                        <p class="count">{{ randomUserCountRef }}</p>
                    </div>
                </div>
               
            </div>
            <div v-else-if="props.text" class="virtual-number-text-wrapper">
                <image :src="PopularitySrc" alt=""></image>
                <p>在线人数·</p>
                <p class="count">{{ randomUserCountRef }}</p>
            </div>
            <div v-else class='virtual-number-wrapper'>
                <image :src="PopularitySrc" alt=""></image>
                <p>在线人数</p>
                <p class="count">{{ randomUserCountRef }}</p>
            </div>
        </template>
    </div>
</template>
<script setup lang="ts">
    import PopularitySrc from "@/subPackages/S/assets/image/course/popularity.png"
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
    .virtual-number-wrapper{
        display: inline-flex;
        height: 22px;
        align-items: center;
        background: rgba(0,0,0,0.6);
        border-radius: 100px;
        padding: 0px 6px;
        image{
            height: 14px;
            margin-right: 4px;
        }
        p{
            color: #fff;
            font-size: 12px;
        }
        .count{
            margin-left: 4px;
        }
    }
    .virtual-number-text-wrapper{
        @height:14px;
        display: inline-flex;
        align-items: center;
        image{
            height: @height;
            margin-right: 4px;
        }
        p{
            color: #666666;
            font-size: 11px;
            line-height: @height;
        }
        .count{
            margin-left: 4px;
        }
    }
    .virtual-number-userInfo-wrapper{
        display: flex;
        align-items: center;
        padding: 2px 5px;
        background: rgba(0,0,0,0.4);
        border-radius: 51px;
        width: 120px;
        .avatar{
            height: 26px;
            width: 26px;
            border-radius: 50%;
            overflow: hidden;
            margin-right: 4px;
        }
        .info-wrapper{
            font-size: 12px;
            line-height: 16px;
            color:#fff;
            width: calc(100% - 30px);
            .nick-name{
                white-space: nowrap;
                text-overflow: ellipsis;
                overflow: hidden;
            }
            .virtual-number{
                display: flex;
                background:transparent;
                width: 100%;
                font-size:10px;
                align-items: center;
                image{
                    height: 14px;
                }
            }
        }
    }
</style>