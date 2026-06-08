<template>
  <view class="visitor-info-wrapper">
    <view class="info-wrapper">
      <image class='user-avatar' :src="userStore.userInfo.avatarImg" alt=""></image>
      <view>
        <view class="user-info">
          <text class="user-name">{{ userStore.userInfo.name }}</text>
          <text class="user-id"> ID:{{ userStore.userInfo.number || userStore.userInfo.id }}</text>
        </view>
      </view>
    </view>
    <view class="statistics-wrapper">
      <view v-if="courseMinVirtualNum && courseMaxVirtualNum" class="statistics-label" style='background: #ECEEFF;'>
        <image :src="CountSrc" alt=""></image>
        <text>{{ randomUserCountRef }}</text>
      </view>
    </view>
    <view class='btn-wrapper'>
      <DemoShareBtn v-if='isShowShareBtnComputed' />
    </view>
  </view>
</template>

<script setup lang="ts">
import { useUserStore } from '@/stores/S/user';
import { useCourseVirtualNumber } from '@/subPackages/S/Demo/components/VirtualNumber/hooks/useCourseVirtualNumber';
import { computed, onBeforeUnmount, onMounted } from 'vue';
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
onMounted(() => {
  startCalcCourseVirtualNumberTimer()
})
onBeforeUnmount(() => {
  stopCalcCourseVirtualNumberTimer()
})
const stateCacheStorage = createCacheStorage(CacheConfig.State);
const stateCache = stateCacheStorage.get()
const isShowShareBtnComputed = computed(() => {
  if (userStore.officialState.createType == 'qw') {
    return true
  }
  else {
    return userStore.userInfo.type == RoleTypeEnum.Admin && userStore.userInfo.id == stateCache.gmId
  }
})

</script>

<style scoped lang="less">
.visitor-info-wrapper {
  display: flex;
  margin: 0 20rpx 20rpx 24rpx;
  justify-content: space-between;
  align-items: center;

  .info-wrapper {
    display: flex;
    gap: 12rpx;

    .user-avatar {
      width: 48rpx;
      height: 48rpx;
      border-radius: 50%;
    }

    .user-info {
      line-height: 24px;
      display: flex;
      gap: 12rpx;

      .user-name {
        font-weight: 500;
        font-size: 28rpx;
        color: #666666;
      }

      .user-id {
        font-weight: 400;
        font-size: 22rpx;
        color: #999999;
      }
    }
  }

  .statistics-wrapper {
    .statistics-label {
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 52px;
      height: 20px;
      border-radius: 43px;
      padding: 0px 6px;
      font-size: 12px;

      image {
        width: 16px;
        height: 16px;
        margin-right: 5px;
      }

      text {
        font-size: 20rpx;
        font-weight: 400;
        color: #4051FF;
        line-height: 16px;
        margin-left: 8rpx;
      }
    }
  }
}
</style>