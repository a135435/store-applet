<template>
  <view class="department-recommend" v-if="departmentRecommendList.length > 0">
    <template v-for="(item, index) in departmentRecommendList" :key="index">
      <view
        class="service-item"
        v-if="item.isShow"
        @click="jumpTo(item.url, item.props)"
      >
        <view class="item-icon">
          <image :src="item.img" mode="scaleToFill" />
          <view class="van-badge" v-if="item.count">{{ item.count }}</view>
        </view>
        <view class="item-info">{{ item.name }}</view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { RouteName } from "@/routes/enums/routeNameEnum";
import departmentRecommendIcon from "@/static/images/inquiry/quickInquiry.png";

const jumpTo = (url: string, props: any) => {};

const departmentRecommendList = computed(() => [
  {
    img: departmentRecommendIcon,
    name: "收货地址",
    url: RouteName.UserAddress,
    count: 0,
    isShow: true,
  },

  {
    img: departmentRecommendIcon,
    name: "优惠券",
    url: "toast",
    count: 0,
    isShow: true, // 于1.1.3版本隐藏优惠券
  },
  {
    img: departmentRecommendIcon,
    name: "积分",
    url: RouteName.IntegralHome,
    count: 0,
    isShow: true,
  },

  {
    img: departmentRecommendIcon,
    name: "设置",
    url: RouteName.UserSettings,
    count: 0,
    isShow: true,
  },
]);
</script>

<style lang="scss" scoped>
@import "@/pages/Inquiry/inquiryStyle.scss";

.department-recommend {
  @include boxGeneral();

  // grid布局行高132rpx 每行固定3个
  display: grid;
  grid-template-columns: repeat(4, 1fr);

  .service-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 132rpx;

    .item-icon {
      width: 64rpx;
      height: 64rpx;

      image {
        width: 100%;
        height: 100%;
      }
    }

    .item-info {
      font-size: 24rpx;
      margin-top: 10rpx;
    }
  }
}
</style>
