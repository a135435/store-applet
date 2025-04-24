<template>
  <text :style="{color}" class="price" >
    <text :style="{fontSize:smallSize}" >￥</text>
    <text :style="{fontSize:largeSize}" > {{ integerPart }} </text>
    <text>.</text>
    <text :style="{fontSize:smallSize}" >{{decimalPart}}</text>
  </text>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted , computed} from 'vue'
interface Props{
    price:number        // 价格（单位分）
    color?:string
    largeSize:string
    smallSize:string
}
const props = withDefaults(defineProps<Props>(),{
    price:0,
    color:'#FF3B2F',
    largeSize:'36rpx',
    smallSize:'24rpx'
})

// 确保 price 是一个有效的数字
const numericPrice = computed(() => {
  return Number(props.price) || 0;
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
.price{
  font-family: "DINPro";
  font-weight: bold;
}

</style>