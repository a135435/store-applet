<template>
  <view class="product-box">
    <view class="product-list">
      <view class="product-item" v-for="item in list" :key="item.id">
        <image mode="aspectFill" :src="item.imgPath"></image>
        <view class="content">
          <view class="content-name text-ellipsis">{{ item.name }}</view>
          <view class="content-desc">{{ item.dosage }}</view>
        </view>
      </view>
    </view>
    <view class="opt-btn" @click="handleOpen" v-if="list.length > 3">
      {{ curStatus ? '收起' : '查看更多' }}
    </view>
    <view class="tip">
      <image :src="tipIcon" mode="aspectFill"></image>
      <text>本产品由国药股份有限公司广州旗舰店配送，7个工作日内发货</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted,getCurrentInstance } from "vue";
import tipIcon from "@/static/images/common/tip.png";
// const props = withDefaults(defineProps<{
//    list:any[]
// }>(),{
//   list:()=>([])
// })
const list = ref<any[]>([
  {
    id: "1788832216529846274",
    name: "红枣",
    dosage: "口服",
    imgPath: "http://172.16.10.30:8858/common/downloadFile?filePath=/image/20240510/a29130f5c33e903155839f3b2fb325f1.jpg"
  },
  {
    id: "1788832216529846275",
    name: "红枣",
    dosage: "口服",
    imgPath: "http://172.16.10.30:8858/common/downloadFile?filePath=/image/20240510/a29130f5c33e903155839f3b2fb325f1.jpg"
  },
  {
    id: "1788832216529846276",
    name: "红枣",
    dosage: "口服",
    imgPath: "http://172.16.10.30:8858/common/downloadFile?filePath=/image/20240510/a29130f5c33e903155839f3b2fb325f1.jpg"
  },
  {
    id: "1788832216529846277",
    name: "红枣",
    dosage: "口服",
    imgPath: "http://172.16.10.30:8858/common/downloadFile?filePath=/image/20240510/a29130f5c33e903155839f3b2fb325f1.jpg"
  },
  {
    id: "1788832216529846278",
    name: "红枣",
    dosage: "口服",
    imgPath: "http://172.16.10.30:8858/common/downloadFile?filePath=/image/20240510/a29130f5c33e903155839f3b2fb325f1.jpg"
  },
]);
const curStatus = ref<boolean>(false);
const handleOpen = () => {
  curStatus.value = !curStatus.value
  const instance = getCurrentInstance()
  console.log(instance,'======instance')
  const query = uni.createSelectorQuery().in(instance)
  console.log(query,'======query')
  // query
  //   .select('.product-list')
  //   .boundingClientRect((data) => {
  //     console.log(data,'======data');
  //   })
  //   .exec();
}
</script>

<style scoped lang="scss">
.product-box {
  color: #666;
  font-size: 24rpx;

  .product-list {
    .product-item {
      display: flex;
      margin-bottom: 10rpx;

      image {
        min-width: 100rpx;
        width: 100rpx;
        height: 100rpx;
        border-radius: 20rpx;
        margin-right: 20rpx;
      }

      .content {
        border-bottom: 2rpx solid #EEEEEE;
        padding-bottom: 30rpx;
        width: calc(100% - 120rpx);

        .content-name {
          color: #000;
          font-weight: bold;
          margin-bottom: 20rpx;
          font-size: 26rpx;
        }

        .content-desc {}
      }
    }
  }

  .opt-btn {
    padding: 20rpx 0;
    text-align: center;
  }

  .tip {
    image {
      display: inline-block;
      width: 30rpx;
      height: 30rpx;
      transform: translate(0, 5rpx);
    }

    text {
      font-size: 28rpx;
    }
  }
}
</style>