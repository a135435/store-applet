<script setup lang="ts">
import {onLoad} from "@dcloudio/uni-app";
import useShare from "@/pages/OrderAgentResult/hooks/useShare";
type AdverProps={
  orderCode:string
}
const props = withDefaults(defineProps<AdverProps>(),{
  orderCode:''
})
let onShareAppMessage
onLoad(()=>{
  useShare({
    title:"请您查看订单详情并付款",
    orderCode:props.orderCode
  })
})
</script>
<template>
  <van-button
      size="small"
      open-type="share"
      custom-style="margin-left: 16rpx;padding: 4rpx 24rpx;
                          background-color: #ECF5FF;
                          height:48rpx;
                          font-size:24rpx;
                          line-height:40rpx;
                          color: #4DA4FF;
                          border: none;
                          font-weight:400;
                          border-radius: 1998rpx;"
  >分享给客户</van-button>
</template>

<style scoped lang="scss">

</style>