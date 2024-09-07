<template>
  <view class="product-box">
    <view class="product-list" :style="customStyle">
      <view class="product-item"  v-for="item in list" :key="item.id">
        <image mode="aspectFill" :src="item.imgPath"></image>
        <view class="content-name">{{ item.name }}</view>
        <view class="content-desc">{{ item.dosage }}</view>
      </view>
    </view>
    <view class="opt-btn" @click="handleOpen" v-if="list.length > _count">
      {{ curStatus ? '查看更多' : '收起' }}
    </view>
    <view class="tip" v-if="remark">
      <image :src="tipIcon" mode="aspectFit"></image>
      <text>{{ remark }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted, getCurrentInstance, watch, nextTick,computed } from "vue";
import tipIcon from "@/static/images/common/tip.png";
const props = withDefaults(defineProps<{
  list: any[],
  remark: string,
}>(), {
  list: () => ([]),
  remark:''
})
const instance = getCurrentInstance()
const query = uni.createSelectorQuery().in(instance)
const curStatus = ref<boolean>(true);
const productViewH = ref<number>(0);
const ProductDropH = ref<number>(0);
const _count = ref<number>(1);
const customStyle = computed(()=>{
  const statusH = !curStatus.value ? `${productViewH.value}px` : `${ProductDropH.value}px`
  return {
    height: props.list.length  > _count.value && productViewH.value ? statusH : 'auto'
  }
})
const handleOpen = () => {
  const flag  = !curStatus.value
  curStatus.value = flag
}
const getViewH = async (selector:string): Promise<number> => {
  return new Promise<number>((resolve, reject) => {
    query
      .select(selector)
      .boundingClientRect((res: any) => {
        if (res) {
          resolve(<number>res.height)
        } else {
          reject('获取失败')
        }
      })
      .exec();
  })
}


watch(() => props.list, () => {
  nextTick(async () => {
    try {
      const childH = await getViewH('.product-item')
      productViewH.value = await getViewH('.product-list')
      ProductDropH.value = childH * _count.value
    } catch (error) {
      console.log(error)
    }
  })
}, {
  deep: true,
  immediate:true
})
</script>

<style scoped lang="scss">
.product-box {
  color: #666;
  font-size: 24rpx;
  border-radius: 16rpx;
  padding: 16rpx 24rpx;
  background: #F8F8F8;

  .product-list {
    width: 100%;
    overflow: hidden;
    transition: all 0.3s;
    display: flex;
    flex-wrap: wrap;

    .product-item {
      width:32%;
      padding-bottom: 10rpx;
      border-right: 2rpx solid #EEEEEE;
      display: flex;
      flex-direction: column;
      align-items: center;
      margin-bottom: 20rpx;
      &:nth-child(3n+3){
        border-right:none;
      }
      image {
        min-width: 100rpx;
        width: 80rpx;
        height: 80rpx;
        border-radius: 8rpx;
      }

      .content-desc,.content-name {
        text-align: center;
        font-size: 20rpx;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .content-name {
        color: #333333;
        font-weight: bold;
        margin-bottom: 8rpx;
        font-size: 24rpx;
        margin: 8rpx 0;
      }

    }
  }

  .opt-btn {
    padding: 22rpx 0;
    text-align: center;
    font-size: 24rpx;
  }

  .tip {
    image {
      display: inline-block;
      width: 28rpx;
      height: 28rpx;
      transform: translate(0, 5rpx);
      margin-right: 4rpx;
    }

    text {
      font-size: 28rpx;
    }
  }
}
</style>