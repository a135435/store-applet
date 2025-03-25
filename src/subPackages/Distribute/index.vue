<template>
  <Navigation navBackgroundColor="transparent" @arrowLeftHander="arrowLeftHander">
    <template #center>分销中心</template>
  </Navigation>
  <view
    class="distribute"
    :style="{...customStyle,
      backgroundImage:`url(${distributionBG})`
    }"
  >
    <view class="header">
      <view class="haeder-avatar">
        <!-- <image src="https://img.yzcdn.cn/vant/cat.jpeg" mode="scaleToFill" /> -->
        <van-image
          round
          width="120rpx"
          height="120rpx"
          :src="userStore.info.img ? userStore.info.img : defaultAvatar"
        >
          <van-loading slot="loading" type="spinner" size="20" vertical />
        </van-image>
      </view>
      <view class="header-info">
        <view class="info-name">{{
          userStore.info.nickname ? userStore.info.nickname : "未设置昵称"
        }}</view>
        <view class="info-id">ID：{{ userStore.info.id }}</view>
      </view>
    </view>

    <!-- 推广佣金 -->
    <view class="commissionAmount">
      <view class="commissionAmount-title">推广佣金</view>
      <van-divider />
      <view class="commissionAmount-amount">
        <view class="amount-item" @click="jumpTo(RouteName.DistributeOrder,{tabsType:DistributeOrderStatusParams.wait})" >
          <view>
            <text class="amount-icon">￥</text>
            <text class="amount-number">{{ brokerageInfo.pendingSettlementAmount }}</text>
          </view>
          <view class="amount-type">待结算
            <view class="tooltip" @click.stop="showTooltip = !showTooltip" >
              <van-icon
                :name="questionIcon"
                size="24rpx"
                custom-style="color: #666666"
              />
              <view class="tooltip-content" v-if="showTooltip" >
                订单完成且过维权期后会扭转为已结算状态
                <view class="tooltip-triangle"></view>
              </view>
            </view>  
          </view>
        </view>
        <view class="amount-item" @click="jumpTo(RouteName.DistributeOrder,{tabsType:DistributeOrderStatusParams.allocated})" >
          <view>
            <text class="amount-icon">￥</text>
            <text class="amount-number">{{ brokerageInfo.paidCommission }}</text>
          </view>
          <view class="amount-type">已结算  </view>
        </view>
      </view>
    </view>

    <!-- 推广业绩 & 推广工具 -->
    <view class="handler-card" v-for="(item, index) in handlerArr" :key="index">
      <view class="card-title">{{ item.name }}</view>
      <view class="card-container">
        <view
          class="card-item"
          v-for="(handlerData, index) in item.list"
          :key="index"
          @click="jumpTo(handlerData.url)"
        >
          <view class="card-item-img">
            <van-image :src="handlerData.img" width="64rpx" height="64rpx" />
          </view>
          <view class="card-item-name">{{ handlerData.name }}</view>
        </view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import clientIcon from "@/static/images/distribution/client.png";
import inviteClientIcon from "@/static/images/distribution/inviteClient.png";
import orderIcon from "@/static/images/distribution/order.png";
import questionIcon from "@/static/images/distribution/question.png";
import distributionBG from "@/static/images/distribution/distributionBG.png"
const userStore = useUserInfoStoreWithoutSetup();
import { navigateTo, switchTab } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { getBrokerage , DistributeOrderStatusParams } from "@/services/api/distribute";
import Navigation from "@/components/Navigation/index.vue";
import { useRectInfo } from "@/hooks";
import { onShow } from "@dcloudio/uni-app";
const { rectInfo } = useRectInfo();
const showTooltip = ref(false);

const customStyle = computed(() => {
  const { mBSize, rectbtnHeight, mTSize } = rectInfo.value;
  return {
    paddingTop: `${mBSize + rectbtnHeight + mTSize}px`,
  };
});

onShow(() => {
  showTooltip.value = false;
  getBrokerageFn();
});

const brokerageInfo = reactive({
  pendingSettlementAmount: '--',
  paidCommission:'--'
})

const getBrokerageFn = () => {
  getBrokerage().then((res) => {
    brokerageInfo.pendingSettlementAmount = (res.pendingSettlementAmount / 100).toFixed(2);
    brokerageInfo.paidCommission =( res.paidCommission / 100).toFixed(2);
  }).catch((err) => {
    uni.showToast({
      title: `获取佣金信息失败${err}`,
      icon: "none",
    });
  })
};

const arrowLeftHander = () => {
  switchTab({
    url: RouteName.User,
  });
};

const jumpTo = (url: RouteName,props={}) => {
  navigateTo({
    url: url,
    props
  });
};
const performanceData = ref([
  {
    img: clientIcon,
    name: "客户",
    url: RouteName.DistributeCustomer,
    count: 0,
    isShow: true,
  },
  {
    img: orderIcon,
    name: "订单",
    url: RouteName.DistributeOrder,
    count: 0,
    isShow: true,
  },
]);

const toolsData = ref([
  {
    img: inviteClientIcon,
    name: "邀请客户",
    url: RouteName.DistributeInvite,
    count: 0,
    isShow: true,
  },
]);

const handlerArr = ref([
  {
    name: "推广业绩",
    list: performanceData,
  },
  {
    name: "推广工具",
    list: toolsData,
  },
]);
</script>

<style scoped lang="scss">
@import "@/static/css/fonts.scss";

.distribute {
  height: 100vh;
  background-size: 100% 40%;
  background-repeat: no-repeat;
  box-sizing: border-box;
  padding: 20rpx;
  box-sizing: border-box;
  .header {
    padding: 24rpx;
    display: flex;
    align-items: center;
    .haeder-avatar {
      border: 2px solid #ffffff;
      width: 120rpx !important;
      height: 120rpx;
      border-radius: 50%;
      overflow: hidden;
      margin-right: 40rpx;

      image {
        width: 100%;
        height: 100%;
      }
    }

    .header-info {
      width: calc(100% - 120rpx - 40rpx - 120rpx) !important;
      display: flex;
      flex-direction: column;
      gap: 10rpx;
      .info-name {
        font-size: 32rpx;
        font-weight: bold;
      }
      .info-id {
        color: #333333;
        font-size: 24rpx;
      }
    }
    .header-contact {
      width: 120rpx;
      position: relative;
      right: -24rpx;

      :deep(button) {
        height: 100rpx;
        line-height: 50rpx;
        outline: none;
        background: transparent;
        margin: 0;
        padding: 0;
        padding-left: 14rpx;
        box-sizing: border-box;
        font-size: 24rpx;
        display: flex;
        flex-direction: column;
        align-items: center;
        color: #666666;
        border-radius: 48rpx 0rpx 0rpx 48rpx;
        &::after {
          border: none;
        }
      }
      image {
        width: 48rpx;
        height: 48rpx;
      }
    }
  }
  .commissionAmount {
    background: linear-gradient(120deg, #fc6d5a, #fea045);
    border-radius: 20rpx;
    padding: 32rpx 48rpx;
    margin-top: 20rpx;
    color: #ffffff;
    border: 2rpx solid;
    .commissionAmount-title {
      font-size: 32rpx;
    }
    .commissionAmount-amount {
      display: flex;
      justify-content: space-around;
      margin-top: 20rpx;
      .amount-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10rpx;

        .amount-icon {
          font-size: 28rpx;
        }
        .amount-number {
          font-size: 40rpx;
          font-family: "DINPro";
        }
        .amount-type {
          font-size: 24rpx;
          display: flex;
          align-items: center;
          .tooltip{
            position: relative;
            .tooltip-content{
              padding: 16rpx;
              box-sizing: border-box;
              box-shadow: 0rpx 4rpx 8rpx 0rpx rgba(0, 0, 0, 0.1);
              position: absolute;
              width: 332rpx;
              height: 96rpx;
              background: #FFFFFF;
              border-radius: 8rpx;
              color: #666666;
              line-height: 32rpx;
              font-size: 20rpx;
              top: 40rpx;
              left: -25rpx;
              .tooltip-triangle {
                position: absolute;
                border-width: 17rpx;
                border-color:  transparent transparent #FFFFFF transparent;
                border-style: solid;
                width: 0px;
                height: 0px;
                top: -30rpx;
                left: 25rpx;
              }
            }
          }
        }
      }
    }
  }

  .handler-card {
    background: linear-gradient(
      180deg,
      #ffd9ca 0%,
      #fff5f0 20%,
      #ffffff 30%,
      #ffffff 100%
    );
    border: 1px solid #ffffff;
    border-radius: 20rpx;
    padding: 20rpx;
    margin-top: 20rpx;
    .card-title {
      font-size: 32rpx;
      font-weight: bold;
      color: #333333;
    }
    .card-container {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      padding: 20rpx;
      box-sizing: border-box;
      .card-item {
        width: 80%;
        display: flex;
        flex-direction: column;
        align-items: center;
        margin-top: 20rpx;
        .card-item-img {
          width: 64rpx;
          height: 64rpx;
        }
        .card-item-name {
          font-size: 28rpx;
          margin-top: 10rpx;
          color: #666666;
        }
      }
    }
  }
}
</style>
<style>
page {
  background-color: #f3f3f3;
}
</style>
