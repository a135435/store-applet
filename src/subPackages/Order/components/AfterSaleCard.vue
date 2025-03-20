<template>
  <view class="item-background">
    <view class="item" v-for="(item,index) in props.afterSale_list" :key="index">
      <view class="item-top">
        <view style="display: flex;justify-content: space-between;  ">
          <view class="item-num" style="margin-right: auto;display: flex;">
            <view style="margin-right: 8rpx;">售后订单:{{item.recordNo}}</view>
            <van-image style="margin: 0; padding: 0;height: auto;" fit="fill" width="28rpx" height="28rpx" src="../../../static/images/order/copy.png" @click="copy(item.recordNo)"/>
          </view>
          <view class="item-num" style="color:#4DA4FF;font-weight: 400">
            <view>{{ afterSaleStatic[item.state].state }}</view>
          </view>
        </view>
      </view>
      <view @click="jumpToDetails(item.recordNo)">
        <view class="card">
          <view class="card-left">
            <van-image width="112rpx" fit="contain" height="112rpx" radius="16rpx" :src="item.orderItemDTOList[0].productImgPath" />
          </view>
          <view class="card-right">
            <view class="card-text">
              <view class="item-title" style="margin-right: auto;display: flex">
                <view class="item-name">
                  {{productStr(item.orderItemDTOList[0])}}
                </view>
              </view>
              <view class="item-title">
                <text>￥{{item.orderItemDTOList[0].price / 100}}</text>
              </view>
            </view>
            <view class="card-text">
              <view v-show="item.orderItemDTOList[0].type == 3" class="item-desc" style="margin-right: auto">
                <text>{{item.orderItemDTOList[0].specName}}</text>
              </view>
              <view class="item-desc" style="margin-left: auto">
                <text>X{{ item.orderItemDTOList[0].count }}</text>
              </view>
            </view>
            <view class="card-text" v-if="item.orderItemDTOList.length>1">
              <view class="item-desc" style="margin-right: auto">
                <text style="color: #FF6864;">等{{ item.orderItemDTOList.length }}种商品</text>
              </view>
            </view>
          </view>
        </view>
      </view>
      <view class="item-bottom">
        <view style="display: flex;flex-direction: column;">
          <view class="item-price" >
            <view style="float: right;">
              <text>{{typeStr[item.type]}}{{item.refundAmount?'￥'+ item.refundAmount / 100:''}}</text>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
import {ref} from "vue";
import type { afterSale_list } from "@/subPackages/Order/hooks/type";
import {navigateTo} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
import {order,detail} from "@/subPackages/Order/hooks";
const {typeStr,afterSaleStatic} = detail()
const {productStr} = order()
type AdverProps={
  afterSale_list:afterSale_list[],
  active:any,
  title:string,
  placeOrder:string,
}
const props = withDefaults(defineProps<AdverProps>(),{
  afterSale_list: () => {
    return []
  },
  placeOrder:'0',
  title:'订单编号',
  active:null,
})

// 前往订单详情
const jumpToDetails = (item:number) => {
  navigateTo({
    url:RouteName.AfterSaleDetail,
    props:{
      orderCode:item,
    }
  })
}
// 复制订单号
const copy = (e) => {
  uni.setClipboardData({
    data: e,
    success: function(res) {
      wx.showToast({
        title: '复制成功',
        icon: 'success',
        duration: 2000
      });
    }
  });
}

</script>
<style scoped lang="scss">
.item-background{
  width: 100%;
  height: 100%;
  padding: 1% 0 1% 0;
}
.item{
  padding: 24rpx;
  margin: 16rpx 24rpx 16rpx 24rpx;
  border-radius: 16rpx;
  background-color: #FFFFFF;
}
.item-top{
  font-size: 26rpx;
  font-weight: 600;
  .name{
    font-weight: 400;
    font-size: 24rpx;
    color: #666666;
    line-height: 28rpx;
  }
}
.item-num{
  font-weight: 500;
  font-size: 24rpx;
  color: #333333;
  line-height: 28rpx;
}
.item-title{
  font-size: 24rpx;
  font-weight: 500;
  line-height: 28rpx;
  color: #333333;
}
.item-name{
  word-break: break-all;
  font-weight: 500;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.item-desc{
  font-size: 24rpx;
  line-height: 28rpx;
  font-weight: 400;
  color: #999999;
}
.item-price{
  font-size: 28rpx;
  font-weight: 500;
  color: #333333;
  line-height: 33rpx;
  .time-item {
    display: inline-flex;
    margin-right: 8rpx;
    line-height: 33rpx;
    float: left;
    text{
      font-weight: 500;
      font-size: 20rpx;
      color: #FF6864;
      line-height: 33rpx;
    }
  }
}
.item-btn{
  font-size: 24rpx;
  font-weight: 400;
  color: #333333;
  line-height: 40rpx;
}
.card{
  display: flex;
  justify-content: space-between;
  margin: 10rpx 0;
}
.card-right{
  display: flex;
  width: 80%;
  flex-direction: column;
}
.card-text{
  width:100%;
  margin-bottom: 8rpx;
  display: flex;
  justify-content: space-between;
}
.card-left{
  display: flex;
  width: 20%;
  flex-direction: column;
}
.card-list-image{
  margin: 0;
}
.card-list-right{
  display: flex;
  align-content: center;
  height: 100%;
  font-size: 22rpx;
  font-weight: 600;
  color: #C4C4C4;
}
.card-list-right view{
  align-items: center;
  display: inline-flex;
  justify-content: center;
  margin-right: 10rpx;
}
.ethicals{
  //background-color: #1677FF;
  background-color: #FFBC47;
  color: #FFFFFF;
  margin: 0 8rpx 6rpx 0;
  font-size: 18rpx;
  padding: 4rpx 10rpx;
  border-radius:4rpx
}
</style>