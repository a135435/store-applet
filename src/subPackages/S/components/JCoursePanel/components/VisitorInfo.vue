<template>
    <div class="visitor-info-wrapper">
        <div class="info-wrapper">
            <image class='user-avatar' :src="userStore.userInfo.avatarImg" alt=""></image>
            <div class="user-info">
                <p class="user-name">{{ userStore.userInfo.name }}</p>
                <p class="user-id"> ID:{{ userStore.userInfo.number || userStore.userInfo.id}}</p>
                <div class="statistics-wrapper">
                  <div v-if="courseMinVirtualNum && courseMaxVirtualNum" class="statistics-label">
                      <image :src="CountSrc" alt=""></image>
                      <p>{{ randomUserCountRef }}</p>
                  </div>
                </div>
<!--                <view class='btn-wrapper'>-->
<!--                  <DemoShareBtn v-if='isShowShareBtnComputed'/>-->
<!--                </view>-->
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { useUserStore } from '@/stores/S/user';
import { useCourseVirtualNumber } from '@/subPackages/S/Demo/components/VirtualNumber/hooks/useCourseVirtualNumber';
import { computed,onBeforeUnmount, onMounted } from 'vue';
import DemoShareBtn from '@/subPackages/S/components/DemoShareBtn/index.vue'
import CountSrc from "@/static/images/course/count.png"
import { RoleTypeEnum } from '@/enum/S/role';
import { createCacheStorage } from '@/utils/S/cache/storage';
import { CacheConfig } from '@/utils/S/cache/config';
const userStore = useUserStore()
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
const stateCacheStorage = createCacheStorage(CacheConfig.State);
const stateCache = stateCacheStorage.get()
const isShowShareBtnComputed = computed(()=>{
  if(userStore.officialState.createType == 'qw'){
    return true
  }
  else{
    return userStore.userInfo.type == RoleTypeEnum.Admin && userStore.userInfo.id == stateCache.gmId
  }
})

</script>

<style scoped lang="less">
 .visitor-info-wrapper {
    display: flex;
    justify-content: space-between;
    align-items: center;
    .info-wrapper {
        display: flex;
        align-items: center;
        .user-avatar {
            width: 48rpx;
            height: 48rpx;
            border-radius: 50%;
            margin-right: 12rpx;
        }
        .user-info {
          display: flex;
          align-items: center;
            line-height: 24px;
            .user-name {
              max-width: 60%;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
              font-weight: 500;
              font-size: 28rpx;
              color: #666666;
              line-height: 32rpx;
              text-align: left;
              font-style: normal;
              text-transform: none;
              margin-right: 12rpx;
            }
            .user-id {
              font-weight: 400;
              font-size: 22rpx;
              color: #999999;
              line-height: 28rpx;
              text-align: left;
              font-style: normal;
              text-transform: none;
            }
        }
    }
    .statistics-wrapper{
        .statistics-label{
            display: flex;
            align-items: center;
            justify-content: center;
            min-width: 42px;
            margin-left: 8rpx;
            height: 20px;
            border-radius: 43px;
            padding:0;
            font-size: 12px;
            image{
                width: 16px;
                height: 16px;
                margin-right: 5px;
            }
            p{
                font-size: 10px;
                font-weight: 400;
                color: #4051FF;
                line-height: 16px;
                // margin-left: 4px;
            }
        }
    }
}


</style>