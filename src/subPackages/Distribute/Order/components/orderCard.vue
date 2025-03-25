<template>
  <view class="orderCard" @click="emits('click')" >
    <view class="card_header">
      <view class="order_userInfo">
        <view class="info_item">
          <view class="gray">用户昵称：</view>
          <view class="black userName">{{ orderInfo.customerNickname }}</view>
        </view>
        <view class="info_item">
          <view class="gray">订单编号：</view>
          <view class="black">{{ orderInfo.code }}</view>
          <van-image
            fit="fill"
            width="28rpx"
            height="28rpx"
            :src="copyIcon"
            @tap.stop="copy(orderInfo.code)"
          />
        </view>
      </view>
      <view class="blue order_type">{{getDistributeOrderStatus}}</view>
    </view>
    <view class="order_goods">
      <view class="order_goods_list">
        <view class="goods_item">
          <view class="goods_desc">
            <view class="goods_img">
              <van-image :src="orderInfo.orderItemDTOList[0].productImgPath" width="100%" height="100%" />
            </view>
            <view class="goods_info">
              <view class="goods_name black"
                >{{ productStr(orderInfo.orderItemDTOList[0]) }}</view
              >
              <view class="goods_spec gray">{{ orderInfo.orderItemDTOList[0].specName }}</view>
            </view>
          </view>
          <view class="goods_price_number">
              <price :price="orderInfo.orderItemDTOList[0].price" color="#333333" smallSize="20rpx" largeSize="24rpx" />
            <view class="goods_num">
              <van-icon
                name="cross"
                size="24rpx"
                custom-style="color: #666666"
              />
              {{ orderInfo.orderItemDTOList[0].count }}
            </view>
          </view>
        </view>
      </view>
      <view class="gray" v-if="orderInfo.orderItemDTOList.length > 1" >等{{ orderInfo.orderItemDTOList.length-1 }}种商品</view>
    </view>
    <van-divider />
    <view class="distribution_info">
      <view class="info_item">
        <van-image
          fit="fill"
          width="28rpx"
          height="28rpx"
          :src="brokerageIcon"
        />
        <view class="gray label">佣金：</view>
        <view class="red">￥{{ (orderInfo.allocationTotalAmount / 100)?.toFixed(2) }}</view>
      </view>
      <view class="info_item">
        <van-image
          fit="fill"
          width="28rpx"
          height="28rpx"
          :src="orderPriceIcon"
        />
        <view class="gray label">订单金额：</view>
        <view class="red">￥{{ (orderInfo.money / 100).toFixed(2) }}</view>
      </view>
      <view class="info_item">
        <van-image
          fit="fill"
          width="28rpx"
          height="28rpx"
          :src="orderTimeIcon"
        />
        <view class="gray label">订单时间：</view>
        <view >{{ orderInfo.createTime }}</view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import { ref , computed } from "vue";
import copyIcon from "@/static/images/order/copy.png";
import orderTimeIcon from "@/static/images/distribution/orderTime.png";
import brokerageIcon from "@/static/images/distribution/brokerage.png";
import orderPriceIcon from "@/static/images/distribution/orderPrice.png";
import price from "@/components/PriceModal/price.vue";
import { DistributeOrderStatusEnum } from "../../types";
import { GoodsType } from "@/enum/goodsTypeEnum";

const emits = defineEmits(["click"]);

const props = defineProps<{
  orderInfo: any;
}>();

const getDistributeOrderStatus = computed(()=>{
  switch (props.orderInfo.allocationStatus) {
    case DistributeOrderStatusEnum.WAITING_SETTLEMENT:
      return "待结算";
    case DistributeOrderStatusEnum.SETTLED:
      return "已结算";
    case DistributeOrderStatusEnum.CANCELED:
      return "已取消";
    default:
      return "--";
  }
})

// 复制订单号
const copy = (e: string) => {
  uni.setClipboardData({
    data: e,
    success: function (res) {
      wx.showToast({
        title: "复制成功",
        icon: "success",
        duration: 2000,
      });
    },
  });
};

// 商品名称拼接
const productStr = (item) => {
	let ansName = ''
	if (!item.productFrontName) {
		ansName = item.productName
	} else {
		if (item.type == GoodsType.OTC_DRUG) {
			ansName = `[${item.productFrontName}]${item.productName}${item.specName}`
		} else {
			ansName = item.productFrontName
		}
	}
	return ansName
}
</script>
<style lang="scss" scoped>
@import "@/static/css/fonts.scss";
.orderCard {
  padding: 24rpx;
  box-sizing: border-box;
//   height: 382rpx;
  background: #ffffff;
  border-radius: 16rpx;
  margin-bottom: 20rpx;
  //   卡片头部
  .card_header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 18rpx;
    .order_userInfo {
      display: flex;
      gap: 10px;
      .info_item {
        display: flex;
        .userName {
          // 单行溢出隐藏显示省略号
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          width: 100rpx !important;
        }
        font-size: 20rpx;
      }
    }
    .order_type {
      font-size: 24rpx;
    }
  }
  // 订单商品
  .order_goods {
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
  }
  .distribution_info {
    display: flex;
    flex-wrap: wrap;
    gap: 10rpx 40rpx;
    font-size: 24rpx;
    .info_item {
      display: flex;
      align-items: center;
      .label{
        margin-left: 10rpx;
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
  color: #ff6864;
  font-family: "DINPro";
}
// 蓝色字体
.blue {
  color: #4da4ff;
}
</style>
