<template>
  <view class="product-box">
    <view class="product-list" :style="customStyle">
      <view class="product-item"  v-for="item in list" :key="item.id">
        <image mode="aspectFill" :src="item.imgPath"></image>
        <view class="content">
          <view class="content-name text-ellipsis">{{ item.name }}</view>
          <view class="content-desc text-ellipsis">{{ item.dosage }}</view>
        </view>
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
const _count = ref<number>(3);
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

  .product-list {
    overflow: hidden;
    transition: all 0.3s;

    .product-item {
      display: flex;
      padding-bottom: 10rpx;

      image {
        min-width: 100rpx;
        width: 96rpx;
        height: 96rpx;
        border-radius: 20rpx;
        margin-right: 16rpx;
      }

      .content {
        border-bottom: 2rpx solid #EEEEEE;
        padding-bottom: 30rpx;
        width: calc(100% - 120rpx);

        .content-name {
          color: #000;
          font-weight: bold;
          margin-bottom: 8rpx;
          font-size: 26rpx;
        }

        .content-desc {
          font-size: 24rpx;
        }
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
    }

    text {
      font-size: 28rpx;
    }
  }
}
</style>