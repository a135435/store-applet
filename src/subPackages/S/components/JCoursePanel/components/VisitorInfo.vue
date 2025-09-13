<template>
    <div class="visitor-info-wrapper">
        <div class="info-wrapper">
            <image class='user-avatar' :src="userStore.userInfo.avatarImg" alt=""></image>
            <div>
                <div class="user-info">
                    <p class="user-name">{{ userStore.userInfo.name }}</p>
                    <p class="user-id"> ID:{{ userStore.userInfo.number || userStore.userInfo.id}}</p>
                </div>
            </div>
        </div>
        <div class="statistics-wrapper">
            <div v-if="courseMinVirtualNum && courseMaxVirtualNum" class="statistics-label" style='background: #ECEEFF;'>
                <image :src="CountSrc" alt=""></image>
                <p>{{ randomUserCountRef }}</p>
            </div>
        </div>
      <view class='btn-wrapper'>
        <DemoShareBtn v-if='isShowShareBtnComputed'/>
      </view>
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
    margin-bottom: 12px;
    justify-content: space-between;
    align-items: center;
    .info-wrapper {
        display: flex;
        .user-avatar {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            margin-right: 8px;
        }
        .user-info {
            line-height: 24px;
            .user-name {
                color: #333333;
                font-size: 14px;
                font-weight: 600;
                line-height: 18px;
            }
            .user-id {
                color: #999999;
                font-size: 10px;
                line-height: 14px;
            }
        }
    }
    .statistics-wrapper{
        .statistics-label{
            display: flex;
            align-items: center;
            justify-content: center;
            min-width: 52px;
            height: 20px;
            border-radius: 43px;
            padding: 0px 6px;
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
                margin-left: 4px;
            }
        }
    }
}


</style>