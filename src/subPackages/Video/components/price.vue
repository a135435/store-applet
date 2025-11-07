<template>
  <view class="price-wrapper">
    <!-- 前缀 -->
    <view class="prefix">￥</view>
    <!-- 整数 -->
    <view class="integer">{{ partInfo.integerPart }}</view>
    <!-- 小数 -->
    <view class="decimals">{{ `.${partInfo.decimalPart}` }}</view>
  </view>
</template>

<script lang="ts" setup>
import { computed } from 'vue'

/** props */
const props = defineProps<{
  productSku: {
    price: number
  }
}>()

/** 价格 */
const _price = computed(() => {
  // 获取价格，默认为 0
  const price = props.productSku['price'] ?? 0
  // 计算并返回格式化后的价格
  return (price / 100).toFixed(2)
})

/** 价格整数与小数部分 */
const partInfo = computed(() => {
  const str = _price.value + ''
  const index = str.indexOf('.')
  return {
    integerPart: index > -1 ? str.substring(0, index) : str,
    decimalPart: index > -1 ? str.substring(index + 1) : '',
  }
})
</script>

<style lang="scss" scoped>
@import '@/static/css/fonts.scss';
.price-wrapper {
  display: flex;
  align-items: baseline;
  color: var(--error-color);
  font-family: 'DINPro';
  .prefix {
    font-size: 24rpx;
    font-weight: bold;
  }
  .integer {
    font-size: 40rpx;
    font-weight: bold;
    word-break: break-all;
  }
  .decimals {
    font-size: 24rpx;
    font-weight: bold;
  }
}
</style>
