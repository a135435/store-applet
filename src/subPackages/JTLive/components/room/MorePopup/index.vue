<!--
 * @module components/room/MorePopup
 * @description 直播间更多功能弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 提供直播间的更多功能入口，包括：
 * - 分享：调用微信原生分享
 * - 介绍：跳转到直播间介绍弹窗
 *
 * @props
 * - show: boolean - 控制弹窗显示/隐藏
 * - showShare: boolean - 是否显示分享按钮
 * - showDesc: boolean - 是否显示介绍按钮
 * - showActivity: boolean - 是否显示活动红包按钮
 * - descLabel: string - 介绍按钮的文字
 * - activityLabel: string - 活动红包按钮文字
 *
 * @emits
 * - update:show: (value: boolean) - 更新显示状态
 * - emitBtn: (type: 'share' | 'desc') - 选择功能
 * - emitBtn: (type: 'share' | 'desc' | 'activity') - 选择功能
 *
 * @features
 * - 微信分享：使用 open-type="share" 调用原生分享
 * - 动态配置：可根据条件显示/隐藏功能按钮
 * - 响应式布局：支持 2 个入口的自适应排列
 *
 * @example
 * ```vue
 * <MorePopup
 *   v-model:show="showMore"
 *   :show-share="true"
 *   :show-desc="true"
 *   desc-label="直播间介绍"
 *   @emitBtn="handleSelect"
 * />
 * ```
 -->
<template>
  <van-popup
    :show="show"
    round
    position="bottom"
    custom-style="height: 30%; width: 100%;"
    @close="emit('update:show', false)"
  >
    <view class="more-popup">
      <view class="more-popup__title">
        <view class="title-bar title-bar--long" />
        <view class="title-bar title-bar--short" />
        <text>更多功能</text>
        <view class="title-bar title-bar--short" />
        <view class="title-bar title-bar--long" />
      </view>

      <view class="more-popup__actions">
        <button
          v-if="showShare"
          class="more-popup__action more-popup__action--button"
          open-type="share"
          @tap="handleSelect('share')"
        >
          <image class="more-popup__icon" :src="shareIcon" mode="aspectFit" />
          <text>分享</text>
        </button>

        <view
          v-if="showDesc"
          class="more-popup__action"
          @tap="handleSelect('desc')"
        >
          <image class="more-popup__icon" :src="descIcon" mode="aspectFit" />
          <text>{{ descLabel }}</text>
        </view>

        <view
          v-if="showActivity"
          class="more-popup__action"
          @tap="handleSelect('activity')"
        >
          <image class="more-popup__icon" :src="activityIcon" mode="aspectFit" />
          <text>{{ activityLabel }}</text>
        </view>

        </view>
    </view>
  </van-popup>
</template>

<script setup lang="ts">
import descIcon from '@/subPackages/JTLive/assets/image/stream/desc.png'
import shareIcon from '@/static/images/stream/share.png'
import redPacketIcon from '@/static/images/opt/countdownhb.png'

interface Props {
  show: boolean
  showShare: boolean
  showDesc: boolean
  showActivity: boolean
  descLabel: string
  activityLabel: string
}

defineProps<Props>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  emitBtn: [value: 'share' | 'desc' | 'activity']
}>()

const activityIcon = redPacketIcon

function handleSelect(type: 'share' | 'desc' | 'activity') {
  emit('update:show', false)
  emit('emitBtn', type)
}
</script>

<style scoped lang="scss">
.more-popup {
  width: 100%;
}

.more-popup__title {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24rpx 0;
  color: #333;
  font-size: 32rpx;
  font-weight: 600;
}

.title-bar {
  width: 8rpx;
  margin: 0 10rpx;
  background: #ff4d00;
  border-radius: 4rpx;
}

.title-bar--long {
  height: 28rpx;
}

.title-bar--short {
  height: 22rpx;
}

.more-popup__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  padding: 24rpx;
  row-gap: 16rpx;
}

.more-popup__action {
  flex: 0 0 25%;
  padding: 24rpx 8rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  color: #666;
  font-size: 24rpx;
  line-height: 32rpx;
}

.more-popup__action--button {
  background: transparent;
  border: none;
  margin: 0;
  border-radius: 0;
}

.more-popup__action--button::after {
  border: none;
}

.more-popup__icon {
  width: 120rpx;
  height: 120rpx;
  margin-bottom: 8rpx;
}
</style>
