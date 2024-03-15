<template>
  <view class="item-background">
    <view class="item" v-for="(item,index) in props.card_list" :key="index">
      <view class="item-top">
        <view style="display: flex;justify-content: space-between;  ">
          <view class="item-num" style="margin-right: auto">
            <text>订单编号:{{item.id}}</text>
            <van-image style="margin-left:10rpx;" width="28rpx" fit="contain" height="28rpx" src="../../../static/images/复制.png" @click="copy(item.id)"/>
          </view>
          <view class="item-num" style="color:#FF7C42">
            <text>{{ card_static[item.status].value }}</text>
          </view>
        </view>
      </view>
      <view v-if="item.cartItemDTOList.length<=3">
        <view class="card"
              v-for="(card,card_index) in item.cartItemDTOList"
              :key="card_index">
          <view class="card-left">
            <van-image width="120rpx" fit="contain" height="120rpx" :src="card.path" />
          </view>
          <view class="card-right">
            <view class="card-text">
              <view class="item-title" style="margin-right: auto">
                <text v-show="card.isprec" class="ethicals">处方药</text>
                <text style="padding:6rpx 10rpx">{{card.productName}}</text>
              </view>
              <view class="item-title">
                <text>￥{{card.price}}</text>
              </view>
            </view>
            <view class="card-text">
              <view class="item-desc" style="margin-right: auto">
                <text>商品描述:{{card.specName}}</text>
              </view>
              <view class="item-desc">
                <text>X{{ card.count }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
      <view v-else>
        <van-cell border=false custom-style="padding: 10rpx 0">
          <template slot="title" class="card-list-image">
            <van-image v-if="item.cartItemDTOList[0]" style="margin: 0 16rpx" width="112rpx" height="112rpx" :src="item.cartItemDTOList[0].path" />
            <van-image v-if="item.cartItemDTOList[1]" style="margin: 0 16rpx" width="112rpx" height="112rpx" :src="item.cartItemDTOList[1].path" />
            <van-image v-if="item.cartItemDTOList[2]" style="margin: 0 16rpx" width="112rpx" height="112rpx" :src="item.cartItemDTOList[2].path" />
            <van-image v-if="item.cartItemDTOList[3]" style="margin: 0 16rpx" width="112rpx" height="112rpx" :src="item.cartItemDTOList[3].path" />
          </template>
          <template slot="right-icon" @click="jumpToDetails(item.id)">
            <view class="card-list-right">
              <view>
                {{ '共' + item.cartItemDTOList.length + '件' }}
              </view>
              <van-icon name="arrow" />
            </view>
          </template>
        </van-cell>
      </view>
      <view class="item-bottom">
        <view style="display: flex;flex-direction: column;">
          <view class="item-price" >
            <view style="float: right">
              <text>实付款￥{{item.money}}</text>
            </view>
          </view>
          <view class="item-price">
            <view style="float: right;margin-top: 20rpx">
              <van-button
                  v-show="card_static[item.status].operation_left"
                  size="small"
                  @click="item.status == '2' ? showModelClick():''"
                  custom-style="padding: 4rpx 24rpx;
                          background-color: #F8F8F8;
                          height:48rpx;
                          font-size:24rpx;
                          line-height:40rpx;
                          color: #333333 ;
                          border: none;
                          font-weight:500;
                          border-radius: 1998rpx;"
              >{{ card_static[item.status].operation_left}}</van-button>
              <van-button
                  v-show="card_static[item.status].operation_right"
                  size="small"
                  custom-style="margin-left: 16rpx;padding: 4rpx 24rpx;
                          background-color: #FFEDE5;
                          height:48rpx;
                          font-size:24rpx;
                          line-height:40rpx;
                          color: #FF4D00;
                          border: none;
                          font-weight:500;
                          border-radius: 1998rpx;"
              >{{ card_static[item.status].operation_right }}</van-button>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>
<script setup lang="ts">
type AdverProps={
  card_list:Object,
  showModelClick?: () => void,
}
const props = withDefaults(defineProps<AdverProps>(),{
  card_list:[],
  showModelClick: function (){}
})
console.log(props.card_list)
const card_static=[
  {
    key: 0,
    value: "待付款",
    operation_left: "取消交易",
    operation_right: "付款",
  },
  {
    key:2,
    value:"待发货",
    operation_left:"",
    operation_right:""
  },
  {
    key:3,
    value:"待收货",
    operation_left:"查看物流",
    operation_right:"确认收货"
  }
]
console.log(props.card_list)
// 前往订单详情
const jumpToDetails = (item) => {
  uni.navigateTo({
    url:`../Order/Details/OrderDetails?id=${item}`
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
const showModelClick = () =>{
  props.showModelClick()
}
</script>
<style scoped>
.item-background{
  width: 100%;
  height: 100%;
  padding: 1% 0 1% 0;
}
.item{
  width: 92%;
  padding: 2%;
  margin: 2%;
  border-radius: 15rpx;
  background-color: #FFFFFF;
}
.item-top{
  font-size: 26rpx;
  font-weight: 600;
}
.item-title{
  font-size: 26rpx;
  font-weight: 600;
}
.item-desc{
  font-size: 22rpx;
  font-weight: 600;
  color: #C4C4C4;
}
.item-price{
  font-size: 32rpx;
  font-weight: 600;
}
.card{
  display: flex;
  justify-content: space-between;
  margin: 10rpx 12rpx;
}
.card-right{
  display: flex;
  width: 80%;
  flex-direction: column;
}
.card-text{
  width:100%;
  margin-bottom: 10rpx;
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
  background-color: #1677FF;
  color: #FFFFFF;
  font-size: 16rpx;
  padding: 6rpx 10rpx;
  border-radius:4rpx
}
</style>