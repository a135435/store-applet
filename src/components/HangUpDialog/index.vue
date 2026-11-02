<template>
  <!-- 本项目无 uview-plus，弹窗统一用 vant-weapp（wxcomponents）的 van-popup，写法对齐 ConsumeQuotaDialog -->
  <van-popup
    :show="_show"
    round
    :closeable="false"
    position="center"
    :safe-area-inset-bottom="true"
    :close-on-click-overlay="false"
    @close="onClose"
    teleport="body"
  >
    <view class="hang-up-dialog">
      <!-- 防挂机提示文案（后端 hangUpTips，随防挂机弹窗展示） -->
      <text class="hang-up-dialog__tips">{{ tips }}</text>

      <!-- 确定按钮 -->
      <view class="hang-up-dialog__btn" @click="handleConfirm">
        <text class="hang-up-dialog__btn-text">{{ buttonText }}</text>
      </view>
    </view>
  </van-popup>
</template>

<script lang="ts" setup>
import { computed } from "vue";

defineOptions({ name: "HangUpDialog" });

const props = withDefaults(
  defineProps<{
    /** 是否显示弹窗 */
    show: boolean;
    /** 防挂机提示文案（后端 hangUpTips） */
    tips?: string;
    /** 按钮文案，默认"确定" */
    buttonText?: string;
  }>(),
  {
    tips: "您已长时间未操作，请确认是否还在观看",
    buttonText: "确定",
  }
);

const emit = defineEmits<{
  (e: "update:show", val: boolean): void;
  (e: "confirm"): void;
}>();

/** 双向绑定 show */
const _show = computed({
  get: () => props.show,
  set: (val: boolean) => emit("update:show", val),
});

/** 点击确定：恢复播放与倒计时 */
function handleConfirm() {
  emit("confirm");
}

/** 关闭弹窗（van-popup @close 回调；已禁用遮罩点击与关闭按钮，正常链路不会触发） */
function onClose() {
  _show.value = false;
}
</script>

<style lang="scss" scoped>
.hang-up-dialog {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60rpx;
  width: 600rpx;
  box-sizing: border-box;
  // 兜底：防止子内容撑破容器圆角边界
  overflow: hidden;

  &__tips {
    width: 100%;
    font-weight: 500;
    font-size: 34rpx;
    color: #333333;
    text-align: center;
    line-height: 50rpx;
    margin-bottom: 60rpx;
    white-space: pre-wrap;
    // 后端 hangUpTips 可能含超长连续字符（无空格/断点），强制任意字符处换行，防止单行溢出弹窗
    word-break: break-all;
  }

  &__btn {
    width: 480rpx;
    height: 88rpx;
    background: #4D9CFD;
    border-radius: 16rpx;
    display: flex;
    align-items: center;
    justify-content: center;

    &:active {
      opacity: 0.9;
    }
  }

  &__btn-text {
    font-weight: 500;
    font-size: 32rpx;
    color: #FFFFFF;
    line-height: 50rpx;
  }
}
</style>
