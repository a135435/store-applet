<template>
  <view class="order_detail">
    <view class="order_detail_header">
      <van-image fit="fill" width="56rpx" height="56rpx" :src="myBrokerage" />
      <view>佣金：</view>
      <view class="brokerage_number red">￥{{ 29.99 }}</view>
      <view>（待结算）</view>
    </view>
    <view class="card">
      <view class="card_title">订单状态：待发货</view>
    </view>
    <view class="card">
      <view class="card_title">商品信息</view>
      <view class="order_goods">
        <view class="order_goods_list">
          <view class="goods_item" v-for="item in 3">
            <view class="goods_desc">
              <view class="goods_img">
                <van-image :src="myBrokerage" width="100%" height="100%" />
              </view>
              <view class="goods_info">
                <view class="goods_name black"
                  >李红医生藏红花草本沐足李红医生藏红花草本沐足李红医生藏红花草本沐足李红医生藏红花草本沐足李红医生藏红花草本沐足李红医生藏红花草本沐足</view
                >
                <view class="goods_spec gray">1箱12小包</view>
              </view>
            </view>
            <view class="goods_price_number">
                <price :price="11500" color="#333333" smallSize="20rpx" largeSize="24rpx" />
              <view class="goods_num">
                <van-icon
                  name="cross"
                  size="24rpx"
                  custom-style="color: #666666"
                />
                {{ 1 }}
              </view>
            </view>
          </view>
        </view>
        <view class="black payMoney">实付款：<price :price="5030" color="#333333" smallSize="28rpx" largeSize="32rpx" /></view>
      </view>
    </view>
    <view class="card">
      <view class="card_title">订单信息</view>
      <view class="order_info" >
        <view class="info_item">
          <view class="gray label">订单金额：</view>
          <view class="black">￥40.25</view>
        </view>
        <view class="info_item">
          <view class="gray label">客户昵称：</view>
          <view class="black">￥40.25</view>
        </view>
        <view class="info_item">
          <view class="gray label">订单编号：</view>
          <view class="black">￥40.25</view>
        </view>
        <view class="info_item">
          <view class="gray label">创建时间：</view>
          <view class="black">￥40.25</view>
        </view>
        <view class="info_item">
          <view class="gray label">支付时间：</view>
          <view class="black">￥40.25</view>
        </view>
        <view class="info_item">
          <view class="gray label">完成时间：</view>
          <view class="black">￥40.25</view>
        </view>
        <view class="info_item">
          <view class="gray label">佣金结算时间：</view>
          <view class="black">￥40.25</view>
        </view>
        <view class="info_item">
          <view class="gray label">取消时间：</view>
          <view class="black">￥40.25</view>
        </view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import myBrokerage from "@/static/images/distribution/myBrokerage.png";
import price from "@/components/PriceModal/price.vue";

</script>
<style lang="scss" scoped>
@import "@/static/css/fonts.scss";

.order_detail {
  padding: 24rpx;
  .order_detail_header {
    display: flex;
    font-size: 28rpx;
    align-items: center;
    .brokerage_number {
      font-size: 40rpx;
    }
  }
  .card {
    background: #ffffff;
    border-radius: 16rpx;
    padding: 24rpx;
    margin-top: 24rpx;
    .card_title {
      font-weight: bold;
      font-size: 32rpx;
      color: #333333;
    }
    // 订单商品
    .order_goods {
      margin-top: 30rpx;
      .order_goods_list {
        .goods_item {
          display: flex;
          justify-content: space-between;
          margin-bottom: 20rpx;
          .goods_desc {
            display: flex;
            gap: 20px;
            .goods_img {
              flex-shrink: 0;
              width: 108rpx;
              height: 108rpx;
            }
            .goods_info {
              display: flex;
              flex-direction: column;
              gap: 10px;
              font-size: 24rpx;
              .goods_name {
                display: -webkit-box;
                -webkit-box-orient: vertical;
                -webkit-line-clamp: 2;
                overflow: hidden;
                line-height: 34rpx;
                width: 400rpx;
              }
              .goods_spec {
                font-size: 20rpx;
              }
            }
          }
          .goods_price_number {
            flex-shrink: 0;
            display: flex;
            flex-direction: column;
            align-items: flex-end;
            .goods_price {
              .price_icon {
                font-size: 20rpx;
              }
              font-size: 24rpx;
            }
            .goods_num {
              font-size: 24rpx;
              margin-top: 20rpx;
            }
          }
        }
      }
      .payMoney{
        width: 100%;
        text-align: right;
      }
    }
    .order_info{
        margin-top: 30rpx;
        .info_item{
            display: flex;
            justify-content: space-between;
            font-size: 28rpx;
            margin-bottom: 20rpx;
        }
    }
  }
}

// 灰色字体
.gray {
  color: #999999;
}
// 黑色字体
.black {
  color: #333333;
}
// 红色字体
.red {
  color: #FF4D4D;
  font-family: "DINPro";
}
// 蓝色字体
.blue {
  color: #4da4ff;
}
</style>
<style>
page {
  /* 背景上到下渐变 */
  background: linear-gradient(
    180deg,
    #d3e6ff 0%,
    #e5f5ff 25%,
    #eff8fb 50%,
    #f5f5f5 100%
  );
}
</style>
