<!--
 * @module components/room/DescPopup
 * @description 直播间介绍弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 显示直播间的详细介绍内容，支持富文本展示
 *
 * @props
 * - show: boolean - 控制弹窗显示/隐藏
 * - title: string - 弹窗标题
 * - content: string - 富文本内容（HTML 格式）
 *
 * @emits
 * - update:show: (value: boolean) - 更新显示状态
 *
 * @features
 * - 富文本支持：自动处理图片样式，确保图片自适应宽度
 * - 空状态处理：无内容时显示"暂无介绍"
 * - 响应式布局：高度 90%，适配不同屏幕
 *
 * @example
 * ```vue
 * <DescPopup
 *   v-model:show="showDesc"
 *   :title="直播间介绍"
 *   :content="liveDesc"
 * />
 * ```
 -->
<template>
  <van-popup
    :show="show"
    round
    position="bottom"
    custom-style="height: 90%; width: 100%;"
    @close="emit('update:show', false)"
  >
    <view class="desc-popup">
      <view class="desc-popup__title">
        <view class="title-bar title-bar--long" />
        <view class="title-bar title-bar--short" />
        <text>{{ title }}</text>
        <view class="title-bar title-bar--short" />
        <view class="title-bar title-bar--long" />
      </view>

      <view class="desc-popup__body">
        <view v-if="content" class="desc-content">
          <view v-html="formattedContent" />
        </view>
        <view v-else class="desc-empty">
          <text>暂无介绍</text>
        </view>
      </view>
    </view>
  </van-popup>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  show: boolean
  title: string
  content: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:show': [value: boolean]
}>()

function formatContent(content: string) {
  return content.replace(/<img\b([^>]*)>/gi, (_, attrs: string) => {
    if (/style=/i.test(attrs)) {
      return `<img${attrs.replace(/style=(['"])(.*?)\1/i, (_styleMatch, quote: string, styleValue: string) => `style=${quote}${styleValue};max-width:100%;height:auto;display:block;${quote}`)}>`
    }

    return `<img${attrs} style="max-width:100%;height:auto;display:block;">`
  })
}

const formattedContent = computed(() => formatContent(props.content || ''))
</script>

<style scoped lang="scss">
.desc-popup {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #fff;
}

.desc-popup__title {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24rpx;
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

.desc-popup__body {
  flex: 1;
  padding: 0 24rpx 24rpx;
  box-sizing: border-box;
  overflow: hidden;
}

.desc-content,
.desc-empty {
  height: 100%;
  padding: 24rpx;
  box-sizing: border-box;
  border-radius: 24rpx;
  background: #f8f8f8;
  overflow-y: auto;
  color: #333;
  font-size: 28rpx;
  line-height: 1.8;
}

.desc-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
}
</style>
