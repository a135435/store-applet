<template>
  <view class="card-item" @click="jumpToUrl('ContentArticleDetail', { id: cardInfo.id })">
    <!-- 文本内容区域 - 左上角和左下角 -->
    <view class="text-container">
      <view class="title">{{ cardInfo.title }}</view>
      <view class="read-count"><van-icon name="eye-o" style="margin-right: 4rpx;"/>阅读数 {{ cardInfo.views }}</view>
    </view>
    <!-- 图片区域 - 右侧 -->
    <view class="image-container">
      <image
          :src="cardInfo.titleImage || imag123e"
          mode="aspectFill"
          :lazy-load="true"
      ></image>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed,  } from "vue";
import imag123e from '@/static/images/home/imag234e.png'
import { useCommon } from "@/hooks";
type Props = { cardInfo: any, placeOrder?: string, }
const { jumpToUrl } = useCommon()
const props = withDefaults(defineProps<Props>(),
    { cardInfo: () => ({}), customStyle: () => ({}), placeOrder: '', }
);
</script>
<style scoped lang="scss">
.card-item {
  box-sizing: border-box;
  width: 100%;
  display: flex;
  align-items: center;
  padding: 16rpx;
  background: #fff;
  border-radius: 16rpx;
  margin-bottom: 16rpx;

  .text-container {
    flex: 1; /* 文本区域占满剩余空间 */
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 160rpx; /* 固定高度确保对齐 */
    margin-right: 16rpx;
    padding: 8rpx 0;

    .title {
      font-size: 28rpx;
      font-weight: bold;
      color: #333;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .read-count {
      font-size: 20rpx; /* 小字体 */
      color: #999;
      align-self: flex-start; /* 左对齐 */
    }
  }

  .image-container {
    width: 208rpx;
    height: 144rpx;
    border-radius: 24rpx;
    image {
      width: 100%;
      height: 100%;
    }
  }
}
</style>
