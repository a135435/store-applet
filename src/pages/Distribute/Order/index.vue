<template>
  <view class="orderContainer">
    {{ orderType }}
    <van-tabs
      color="#4DA4FF"
      title-active-color="#4DA4FF"
      title-inactive-color="#666666"
      line-height="4rpx"
      :active="orderType"
      sticky
      @change="tabsChange"
      animated
      use-before-change
      @beforeChange="onBeforeChange"
      swipeable
    >
      <van-tab
        v-for="(item, index) in tabs"
        :key="index"
        :name="item.status"
        :title="item.title + item.status"
      >
        <!-- <orderList :list="orderListRef"></orderList> -->
        <view class="emptyBox" v-if="orderListRef.length === 0 && !loading">
          <image :src="orderEmpty" alt="" />
          <view class="emptyNotice">暂无订单</view>
        </view>
      </van-tab>
    </van-tabs>
  </view>
</template>
<script setup lang="ts">
import { reactive, ref } from "vue";
import { onReachBottom, onShow, onLoad } from "@dcloudio/uni-app";
import orderList from "./components/orderList.vue";
import orderEmpty from "@/static/images/distribution/orderEmpty.png";
import {
  getOrder,
  PageVO,
  DistributeOrderStatusParams,
} from "@/services/api/distribute";

const vanTabs = ref(null);

onLoad((e) => {
  if (e.tabsType) {
    orderType.value = e.tabsType;
  }
});

const orderType = ref<DistributeOrderStatusParams>(
  DistributeOrderStatusParams.all
);

const pageVO = reactive<PageVO>({
  current: 1,
  size: 10,
});
const total = ref(0);
const orderListRef = ref([]);
const loading = ref(false);

const getOrderList = (
  params = { orderStatus: orderType.value, isClear: false }
) => {
  console.log(orderType.value, "orderType.value", params.orderStatus);

  loading.value = true;
  uni.showLoading({
    title: `加载中...`,
    mask: true,
  });
  return new Promise((resolve, reject) => {
    getOrder({
      pageVO,
      data: {
        allocationStatus:
          params.orderStatus != DistributeOrderStatusParams.all
            ? params.orderStatus
            : ("" as DistributeOrderStatusParams),
      },
    })
      .then((res) => {
        if (params.isClear) orderListRef.value = [];
        orderListRef.value.push(...res.records);
        total.value = res.total;
      })
      .catch((err) => {
        if (params.isClear) orderListRef.value = [];
        uni.showToast({
          title: `获取订单列表失败${err}`,
          icon: "none",
        });
      })
      .finally(() => {
        resolve(true);
        wx.hideLoading({ noConflict: true });
        loading.value = false;
      });
  });
};

const tabsChange = (e) => {
  orderType.value = e.detail.name;
  pageVO.current = 1;
};

onShow(() => {
  pageVO.current = 1;
  total.value = 0;
  // orderType.value = DistributeOrderStatusParams.all;
  getOrderList({ orderStatus: orderType.value, isClear: true });
});

// 触底加载
onReachBottom(() => {
  if (orderListRef.value.length >= total.value) return;
  pageVO.current++;
  getOrderList();
});

const onBeforeChange = (event) => {
  const { callback, title, name } = event.detail;
  pageVO.current = 1;
  total.value = 0;
  getOrderList({ orderStatus: name, isClear: true }).then(() => {
    callback(true);
  });
  // setTimeout(() => {
  //   uni.hideLoading();
  //   callback(true);
  // }, 2000);
};

const tabs = [
  {
    title: "全部",
    status: DistributeOrderStatusParams.all,
  },
  {
    title: "待结算",
    status: DistributeOrderStatusParams.wait,
  },
  {
    title: "已结算",
    status: DistributeOrderStatusParams.allocated,
  },
  {
    title: "已取消",
    status: DistributeOrderStatusParams.canceled,
  },
];
</script>
<style lang="scss">
.orderContainer {
  height: 100%;
  //   border: 1px solid red;
  .emptyBox {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    margin-top: 200rpx;
    image {
      width: 400rpx;
      height: 400rpx;
    }
    .emptyNotice {
      font-size: 28rpx;
      color: #666666;
    }
  }
}
</style>
<style>
page {
  background-color: #f5f5f5;
}
</style>
