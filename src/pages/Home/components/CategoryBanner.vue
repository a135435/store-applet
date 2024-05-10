<template>
    <view class="cate-banner">
        <view class="cate-list">
            <view class="cate-item" v-for="item in categoryData" :key="item.id" @click="handleNav('store',item)">
                <image :src="item.img" mode="aspectFill"></image>
                <view class="cate-name text-ellipsis">{{ item.name }}</view>
            </view>
        </view>
        <view class="card-list" v-if="isShowCard">
            <view class="card-item" @click="jumpToUrl(item.key)" :style="{ 'background-image': `url(${item.bgUrl})` }"
                v-for="(item, index) in catePannelData" :key="item.key">
                <view class="card-left">
                    <view class="card-line" :style="{backgroundColor:item.color}"></view>
                    <view class="card-title">{{ item.name }}</view>
                    <view class="card-desc">{{ item.subName }}</view>
                </view>
                <image :src="item.icon" mode="widthFix"></image>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
import { ref,onMounted } from "vue";
import cureIcon from "@/static/images/home/cure.png";
import storeIcon from "@/static/images/home/store.png";
import Group_cure from "@/static/images/home/Group_cure.png";
import Group_store from "@/static/images/home/Group_store.png";
import { useCommon } from "@/hooks";
const { jumpToUrl } = useCommon()
type PannelKeys = "Therapy" | "Cate";
interface Pannel {
  key:PannelKeys;
  name: string;
  subName: string;
  icon: string;
  bgUrl:string;
  color:'rgba(52, 202, 143, 0.7)'|'rgba(252, 154, 59, 0.7)';
}
const props = withDefaults(
    defineProps<{
        isShowCard:boolean;
    }>(),
    {
        isShowCard:true
    }
);
const categoryData = ref<any[]>([
    {
        id:1,
        name:"心理健康心理健康心理健康心理健康心理健康",
        img:Group_store,
    },
    {
        id:2,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:3,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:4,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:5,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:6,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:7,
        name:"心理健康",
        img:Group_store,
    },
    {
        id:8,
        name:"心理健康",
        img:Group_store,
    },
  ]);
  const catePannelData = ref<Pannel[]>([
    {
      key:'Therapy',
      name: "健康疗法",
      subName: "养生抗衰",
      icon: cureIcon,
      bgUrl:Group_cure,
      color:'rgba(52, 202, 143, 0.7)'
    },
    {
      key:'Cate',
      name: "健康商城",
      subName: "好物不贵",
      icon: storeIcon,
      bgUrl:Group_store,
      color:'rgba(252, 154, 59, 0.7)'
    },
  ]);
  const getCategoryData = async () => {
    try {
    } catch (error) {
      uni.showToast({
        title: `获取失败：${error}`,
        mask: true,
        icon: "none",
      });
    }
  };
</script>

<style scoped lang="scss">
.cate-banner {
    width: 100%;
    box-sizing: border-box;

    .cate-list {
        display: flex;
        flex-wrap: wrap;

        .cate-item {
            width: calc(100% / 4);
            padding: 20rpx 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            margin-bottom: 20rpx;
            
            image {
                border-radius: 20rpx;
                width: 100rpx;
                height: 100rpx;
                margin-bottom: 10rpx;
            }
            
            .cate-name {
                font-size: 24rpx;
                color: #333;
                text-align: center;
                padding: 0 8rpx;
            }
        }
    }

    .card-list {
        margin-top: 30rpx;
        display: flex;
        justify-content: space-between;

        .card-item {
            box-sizing: border-box;
            padding: 20rpx;
            width: calc(100% / 2.1);
            display: flex;
            justify-content: space-between;
            align-items: center;
            background-repeat: no-repeat;
            background-size:100% 100%;

            .card-left {
                position: relative;
                margin-right: 10rpx;
                .card-line{
                    position: absolute;
                    left: 0rpx;
                    top: 30rpx;
                    border-radius: 40rpx;
                    width: 30rpx; 
                    height: 13rpx;
                }

                .card-title {
                    margin-bottom: 20rpx;
                    font-size: 30rpx;
                    font-weight: bold;
                }

                .card-desc {
                    color: #999;
                    font-size: 24rpx;
                }
            }
            image{
                width: 120rpx;
            }
        }
    }
}
</style>
