<template>
  <van-popup
    v-model:show="showPopup"
    round
    position="bottom"
    custom-style="height: 50%"
    close-on-click-overlay
    safe-area-inset-bottom
    closeable
    close-icon="close"
    @close="onClose"
    z-index="999"
    root-portal
  >
    <view class="drug-abnormal-content">
        <view class="drug-abnormal-content-title">
            提示
        </view>
        <view class="drug-abnormal-content-body">
            <view class="drug-abnormal-content-body-item" v-for="item in errList" :key="item">
                <view class="drug-abnormal-content-body-item-title">
                    <!-- <span class="drug-name" >药品名称</span>
                    <span class="drug-usage" >用法</span>
                    <span class="drug-number" >*1</span> -->
                    {{item}}
                </view>
                <!-- <view class="drug-abnormal-content-body-item-content">
                    已下架
                </view> -->
            </view>
            
        </view>
        <view class="drug-abnormal-content-footer"  >
          <!-- <van-button
          type="primary"
          size="large"
          class="symptom-description-footer-btn"
          round
          color="#1677FF"
          open-type="contact"
        >
          联系客服
        </van-button> -->
        <button open-type="contact" class="drug-abnormal-content-footer-btn">联系客服</button>
        </view>
    </view>
  </van-popup>
</template>

<script lang="ts" setup>
import { computed } from "vue";
import userRectInfo from "@/hooks/useRectInfo";
const props = withDefaults(
  defineProps<{
    show: boolean;
    errList: string[];
  }>(),
  {
    show: false,
    errList: () => []
  }
);

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
}>();

const showPopup = computed({
  get: () => props.show,
  set: (value) => emit("update:show", value),
});

const onClose = () => {
  emit("update:show", false);
};
</script>

<style lang="scss" scoped>
.drug-abnormal-content{
    height: 100%;
    display: flex;
    flex-direction: column;
    z-index: 999;
    &-title{
        font-size: 32rpx;
        font-weight: bold;
        color: #333333;
        text-align: center;
        line-height: 100rpx;
    }
    &-body{
        display: flex;
        flex-direction: column;
        gap: 48rpx;
        overflow-y: auto;
        flex: 1;
        padding: 0rpx 32rpx;
        &-item{
            display: flex;
            align-items: center;
            justify-content: space-between;
            &-title{
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16rpx;
                .drug-name,.drug-usage{
                    font-size: 28rpx;
                    color: #333333;
                }
                .drug-number{
                    color: #666666;
                }
            }
        }
        
    }
    &-footer{
      padding: 24rpx 24rpx 0rpx 24rpx;
      &-btn{
        width: 100%;
        height: 80rpx;
        background-color: #1677FF;
        color: #fff;
        border-radius: 40rpx;
        padding-bottom: 10rpx;
        line-height: 80rpx;
      }
    }
}
</style>
