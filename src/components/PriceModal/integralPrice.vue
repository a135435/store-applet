<template>
  <view class="integralPrice">
    <text v-if="integral > 0">
      <text class="largeText numFace">{{ integral }}</text>
      <text class="smallText">积分</text>
    </text>
    <text class="smallText" v-if="numericPrice > 0 && integral > 0">+</text>
    <text v-if="numericPrice > 0">
      <text class="largeText numFace">{{ integerPart }}</text>
      <text class="smallText">.</text>
      <text class="smallText numFace">{{ decimalPart }}元</text>
    </text>
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted, computed } from 'vue'
interface Props {
  integral: number,
  money?: number
}
const props = withDefaults(defineProps<Props>(), {
  integral: 0,
  money: 0
})



// 确保 money 是一个有效的数字
const numericPrice = computed(() => {
  return Number(props.money) || 0;
});

// 计算价格的整数部分
const integerPart = computed(() => {
  const priceStr = (numericPrice.value / 100).toFixed(2); // 保证小数点后有两位
  return priceStr.split('.')[0]; // 获取小数点前的部分
});

// 计算价格的小数部分
const decimalPart = computed(() => {
  const priceStr = (numericPrice.value / 100).toFixed(2); // 保证小数点后有两位
  return priceStr.split('.')[1]; // 获取小数点后的部分
});

</script>
<style scoped lang="scss">
@import '@/static/css/fonts.scss';

.integralPrice {
  color: var(--error-color);
  display: flex;
  align-items: baseline;
  box-sizing: border-box;
  font-weight: bold;
  .largeText {
    font-size: 32rpx;
  }

  .smallText {
    font-size: 20rpx;
  }

  .numFace {
    font-family: "DINPro";
  }
}
</style>