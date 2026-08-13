<template>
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
    <view class="consume-quota-dialog">
      <!-- 图标 -->
      <view class="consume-quota-dialog__icon-wrap">
        <image
          class="consume-quota-dialog__icon"
          :src="iconQuota"
          mode="aspectFit"
        />
      </view>

      <!-- 提示文案 -->
      <text class="consume-quota-dialog__title">{{ title }}</text>

      <!-- 操作按钮 -->
      <view class="consume-quota-dialog__btn" @click="handleContact">
        <text class="consume-quota-dialog__btn-text">{{ buttonText }}</text>
      </view>
    </view>
  </van-popup>
</template>

<script lang="ts" setup>
import { computed } from "vue";
import { getStaticImageUrl } from "@/utils/imageUtils";

defineOptions({ name: "ConsumeQuotaDialog" });

const props = withDefaults(
  defineProps<{
    /** 是否显示弹窗 */
    show: boolean;
    /** 标题文案，默认"支付受限，已达到消费上限" */
    title?: string;
    /** 按钮文案，默认"联系工作人员" */
    buttonText?: string;
  }>(),
  {
    title: "支付受限，已达到消费上限",
    buttonText: "我知道了，去联系工作人员",
  }
);

const emit = defineEmits<{
  (e: "update:show", val: boolean): void;
  (e: "contact"): void;
}>();

/** 双向绑定 show */
const _show = computed({
  get: () => props.show,
  set: (val: boolean) => emit("update:show", val),
});

/** 警告图标 */
const iconQuota = getStaticImageUrl("order/confirmOrder/consumeQuota@2x.png");

/** 关闭弹窗 */
function onClose() {
  _show.value = false;
}

/** 点击联系工作人员按钮 */
function handleContact() {
  emit("contact");
}
</script>

<style lang="scss" scoped>
.consume-quota-dialog {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60rpx;
  width: 600rpx;
  height: 502rpx;
  box-sizing: border-box;

  &__icon-wrap {
    width: 124rpx;
    height: 124rpx;
    margin-bottom: 40rpx;
  }

  &__icon {
    width: 100%;
    height: 100%;
  }

  &__title {
    font-weight: 500;
    font-size: 36rpx;
    color: #333333;
    text-align: center;
    font-style: normal;
    text-transform: none;
    line-height: 50rpx;
    margin-bottom: 80rpx;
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
    text-align: left;
    font-style: normal;
    text-transform: none;
    line-height: 50rpx;
  }
}
</style>
