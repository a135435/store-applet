<template>
    <view class="product-box">
        <view class="product-list">
            <view class="product-item" v-for="item in list" :key="item.id">
                <image mode="aspectFill" :src="item.img"></image>
                <view class="content">
                    <view class="content-name text-ellipsis">{{ item.name }}</view>
                    <view class="content-desc">{{ item.desc }}</view>
                </view>
            </view>
        </view>
        <view class="opt-btn">
            {{ curStatus?'收起':'查看更多' }}
        </view>
        <view class="tip">
           <image :src="tipIcon" mode="aspectFill"></image>
           <text>本产品由国药股份有限公司广州旗舰店配送，7个工作日内发货</text>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import tipIcon from "@/static/images/common/tip.png";
const props = withDefaults(defineProps<{
   list:any[]
}>(),{
  list:()=>([])
})
const curStatus = ref<boolean>(false);
const list = ref<any[]>([
    {
      id:1,
      name:'商品名称商品名称商品名称商品名称商品名称商品名称商品名称商品名称商品名称商品名称',
      desc:'商品描述',
      img:"https://img1.baidu.com/it/u=1917618081,2394256458&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715274000&t=883f9774dc2080c9272564ae04faaa14",
    },
    {
      id:2,
      name:'商品名称',
      desc:'商品描述',
      img:"https://img1.baidu.com/it/u=1917618081,2394256458&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715274000&t=883f9774dc2080c9272564ae04faaa14",
    },
    {
      id:3,
      name:'商品名称',
      desc:'商品描述',
      img:"https://img1.baidu.com/it/u=1917618081,2394256458&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715274000&t=883f9774dc2080c9272564ae04faaa14",
    },
    {
      id:4,
      name:'商品名称',
      desc:'商品描述',
      img:"https://img1.baidu.com/it/u=1917618081,2394256458&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715274000&t=883f9774dc2080c9272564ae04faaa14",
    },
    {
      id:5,
      name:'商品名称',
      desc:'商品描述',
      img:"https://img1.baidu.com/it/u=1917618081,2394256458&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715274000&t=883f9774dc2080c9272564ae04faaa14",
    },
    {
      id:6,
      name:'商品名称',
      desc:'商品描述',
      img:"https://img1.baidu.com/it/u=1917618081,2394256458&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715274000&t=883f9774dc2080c9272564ae04faaa14",
    },
    {
      id:7,
      name:'商品名称',
      desc:'商品描述',
      img:"https://img1.baidu.com/it/u=1917618081,2394256458&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715274000&t=883f9774dc2080c9272564ae04faaa14",
    },
    {
      id:8,
      name:'商品名称',
      desc:'商品描述',
      img:"https://img1.baidu.com/it/u=1917618081,2394256458&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1715274000&t=883f9774dc2080c9272564ae04faaa14",
    },
])
</script>

<style scoped lang="scss">
.product-box{
    color: #666;
    font-size: 24rpx;
    .product-list{
        .product-item{
            display: flex;
            margin-bottom: 10rpx;
            image{
              min-width: 100rpx;
              width: 100rpx;
              height: 100rpx;
              border-radius: 20rpx;
              margin-right: 20rpx;
            }
            .content{
                border-bottom: 2rpx solid #EEEEEE;
                padding-bottom: 30rpx;
                width: calc(100% - 120rpx);
                .content-name{
                   color: #000;
                   font-weight: bold;
                   margin-bottom: 20rpx;
                   font-size: 26rpx;
                }
                .content-desc{
                    
                }
            }
        }
    }
    .opt-btn{
        padding: 20rpx 0;
        text-align: center;
    }
    .tip{
      image{
        display: inline-block;
        width:30rpx;
        height: 30rpx;
        transform: translate(0,5rpx);
      }
      text{
        font-size: 28rpx;
      }
    }
}
</style>