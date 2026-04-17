<!--
 * @module components/management/ManagementInformation
 * @description ManagementInformation 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * ManagementInformation 功能组件
 -->
<template>
  <view class="manager-info-box" :style="managementInfoIconStyle">
    <view class="user-card">
      <view class="back-entry" @tap="handleBack">
        <van-icon name="arrow-left" size="22px" color="#fff" />
      </view>
      <view class="user-info">
        <img class="avatar" :src="avatarUrl" mode="aspectFill" />
        <view class="info">
          <text class="name">{{ userName }}</text>
          <text class="meta-row">ID {{ userIdText }}</text>
        </view>
      </view>
    </view>
    <view v-if="showManagementInfoEntry" class="manager-info-icon-wrapper" @tap.stop="handleOpenManagementInfo">
      <img :src="ManagementInfoBtn" alt="" class="manager-info-icon" />
      <text class="manage-info-text">经营信息</text>
    </view>
  </view>
  <van-popup
    v-model:show="isManagementInfoShow"
    position="bottom"
    round
    class="management-info-popup"
    :close-on-click-overlay="true"
  >
    <view class="management-info-content">
      <view class="management-info-header">
        <text class="management-info-title">经营信息</text>
        <view class="management-info-close" @click.stop="isManagementInfoShow = false">
          <img class="clearable-icon" :src="ClearableIconSrc" alt="close" />
        </view>
      </view>

      <view class="management-info-list">
        <view v-if="isLoading" style="height: 300px; display: flex; align-items: center; justify-content: center;">
          <van-loading color="#1989fa" />
        </view>
        <view
          v-else-if="!managementInfo"
          style="height: 300px; display: flex; align-items: center; justify-content: center;"
        >
          <van-empty description="暂无经营信息" :image="FailureImg" image-size="160" />
        </view>
        <template v-else>
          <view class="management-info-item">
            <view class="management-info-label">主播真实姓名</view>
            <view class="management-info-value">{{ managementInfo.name || '-' }}</view>
          </view>
          <view class="management-info-item">
            <view class="management-info-label">直播间经营者联系方式</view>
            <view class="management-info-value">{{ managementInfo.contactInfo || '-' }}</view>
          </view>
          <view class="management-info-item">
            <view class="management-info-label">直播间经营组织</view>
            <view class="management-info-value">{{ managementInfo.orgName || '-' }}</view>
          </view>
          <view class="management-info-item">
            <view class="management-info-label">直播间经营组织信用代码</view>
            <view class="management-info-value">{{ managementInfo.orgCreditCode || '-' }}</view>
          </view>
          <view class="management-info-item" style="margin-bottom: 0;">
            <view class="management-info-label">直播间经营地址</view>
            <view class="management-info-value">{{ fullAddress }}</view>
          </view>
        </template>
      </view>

      <view class="management-info-indicator"></view>
    </view>
  </van-popup>
</template>

<script setup lang="ts">
/**
 * @copyFrom src/subPackages/S/Demo/components/ManagementInformation/index.vue
 * @description 复用录播经营信息样式，在 JTLive 中改为读取直播页上下文。
 */

import { computed } from 'vue'
import ManagementInfoBtn from '@/static/images/opt/managementInfoBtn.png'
import ClearableIconSrc from '@/static/images/opt/clearable.png'
import FailureImg from '@/static/images/distribution/orderEmpty.png'
import defaultAvatar from '@/static/images/user/defaultAvatar.jpg'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { useManagementInfo } from './hooks/useManagementInfo'

const userStore = useUserStoreWithoutSetup()

// 使用 computed 确保响应式更新，避免首次进入时 userInfo 为 null 导致不渲染
const avatarUrl = computed(() => userStore.userInfo?.avatarImg || defaultAvatar)
const userName = computed(() => userStore.userInfo?.name || '')
const userIdText = computed(() => userStore.userInfo?.number || '')

const {
  showManagementInfoEntry,
  isManagementInfoShow,
  managementInfoIconStyle,
  managementInfo,
  isLoading,
  handleOpenManagementInfo,
  handleBack,
} = useManagementInfo()

const fullAddress = computed(() => {
  if (!managementInfo.value) {
    return '-'
  }

  const {
    provinceCode = '',
    cityCode = '',
    districtCode = '',
    detailAddress = '',
  } = managementInfo.value

  return `${provinceCode}${cityCode}${districtCode}${detailAddress}` || '-'
})
</script>

<style scoped lang="less">
.manager-info-box {
  position: fixed;
  left: 0;
  z-index: 9;
  max-width: 300px;
  display: flex;
  flex-direction: column;
}

.user-card {
  display: flex;
  align-items: center;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 0 12px 12px 0;
  padding: 8px;
  margin-bottom: 12px;
  box-sizing: border-box;
  margin-right: 8px;
}

.back-entry {
  width: 32px;
  height: 32px;
  margin-right: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.user-info {
  display: flex;
  align-items: center;
}

.avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  margin-right: 6px;
  object-fit: cover;
}

.info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.name {
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  line-height: 1.4;
  margin-bottom: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 82px;
}

.meta-row {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 82px;
}

.manager-info-icon-wrapper {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 88px;
  height: 26px;
  padding: 0 8px;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 0 12px 12px 0;
  box-sizing: border-box;
}

.manager-info-icon {
  width: 14px;
  height: 14px;
}

.manage-info-text {
  font-weight: 500;
  font-size: 13px;
  color: #fff;
  line-height: 13px;
}

.management-info-popup {
  background: transparent;
  padding: 0;
  width: 100%;
}

.management-info-content {
  max-height: 65vh;
  background: #fff;
  border-radius: 12px 12px 0 0;
  display: flex;
  flex-direction: column;
}

.management-info-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px 26px;
}

.management-info-title {
  display: flex;
  justify-content: center;
  flex: 1;
  font-size: 18px;
  font-weight: bold;
  color: #333;
  margin: 0;
}

.management-info-close {
  cursor: pointer;
  padding: 4px;
}

.clearable-icon {
  width: 20px;
  height: 20px;
}

.management-info-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 20px 20px;
}

.management-info-item {
  display: flex;
  flex-direction: column;
  margin-bottom: 20px;
}

.management-info-label {
  font-size: 14px;
  color: #999;
  margin-bottom: 8px;
  line-height: 14px;
}

.management-info-value {
  font-size: 16px;
  color: #333;
  line-height: 24px;
  word-break: break-all;
}

.management-info-indicator {
  display: flex;
  justify-content: center;
  align-items: center;
  padding-bottom: calc(env(safe-area-inset-bottom) + 20px);
}

.indicator-bar {
  width: 40px;
  height: 4px;
  background: #e0e0e0;
  border-radius: 2px;
}
</style>
