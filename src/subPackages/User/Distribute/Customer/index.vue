<template>
    <view class="customer_list"  >
        <view class="customer_card" v-for="(item,index) in customerList" :key="index" >
            <view class="customer_img">
              <van-image :src="item.img || defaultAvatar" round width="100%" height="100%" />
            </view>
            <view class="customer_info">
              <view class="customer_name">{{ item.nickname }}</view>
              <view class="customer_phone">{{ item.createTime }} 加入</view>
            </view>
        </view>
        <view style="margin-top: 10rpx;" class="flex-center" v-if="loading" >
			<van-loading size="18px">加载中...</van-loading>
		</view>
    </view>
    <view class="emptyBox" v-if="customerList.length === 0 && !loading " >
        <image :src="customerEmpty" alt=""/>
        <view class="emptyNotice" >暂无客户</view>
    </view>
</template>
<script setup lang="ts" >
import { onReachBottom, onShow , onPullDownRefresh } from "@dcloudio/uni-app";
import customerEmpty from "@/static/images/distribution/customerEmpty.png";
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import { reactive, ref } from "vue";
import { getCustomer , PageVO } from "@/services/api/distribute";
const pageVO = reactive<PageVO>({
    current: 1,
    size: 10,
});
const total = ref(0);
const loading = ref(false);
const customerList = ref([]);
const getCustomerList = () => {
    loading.value = true;
    getCustomer({pageVO}).then((res) => {
        customerList.value.push(...res.records);
        total.value = res.total;
    }).catch((err) => {
        uni.showToast({
            title: `获取客户列表失败${err}`,
            icon: 'none'
        })
    }).finally(() => {
        loading.value = false;
        uni.stopPullDownRefresh();
    })
};
onReachBottom(() => {
    if (customerList.value.length >= total.value) return;
    pageVO.current++;
    getCustomerList();
});
onShow(() => {
    refresh();
});
onPullDownRefresh(() => {
    refresh();
});
const refresh = () => {
    pageVO.current = 1;
    customerList.value = [];
    getCustomerList();
}
</script>
<style scoped lang="scss" >
.customer_list{
    padding: 24rpx;
    box-sizing: border-box;
    .customer_card{
        background: #FFFFFF;
        border-radius: 16rpx;
        display: flex;
        gap: 20rpx;
        padding: 20rpx 36rpx 36rpx 36rpx;
        box-sizing: border-box;
        margin-bottom: 20rpx;
        .customer_img{
            width: 72rpx;
            height: 72rpx;
            flex-shrink: 0;
        }
        .customer_name{
            // 文本两行溢出隐藏
            overflow: hidden;
            text-overflow: ellipsis;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            font-size: 28rpx;
            color: #333333;
            font-weight: bold;
        }
        .customer_phone{
            font-size: 24rpx;
            color: #999999;
            margin-top: 4rpx;
        }
    }
}
.emptyBox{
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    margin-top: 200rpx;
    image{
        width: 400rpx;
        height: 400rpx;
    }
    .emptyNotice{
        font-size: 28rpx;
        color: #666666;
    }
}
</style>
<style>
page {
  background-color: #f5f5f5;
}
</style>