<template>
    <view class="doctor-card">
        <view class="doctor-card-avatar">
            <image :src="item.avatar" class="doctor-card-avatar-image" mode="scaleToFill" />
            <view class="doctor-card-avatar-online">在线</view>
        </view>
        <view class="doctor-card-info">
            <view class="doctor-card-info-user">
                <view class="doctor-card-info-user-name">{{ item.name }}</view>
                <view class="doctor-card-info-user-title">{{ item.title }}</view>
                <view class="doctor-card-info-user-department">{{ item.department }}</view>
            </view>
            <view class="doctor-card-hospital" >{{ item.hospital }}</view>
            <view class="doctor-card-specialize" >
                <view class="doctor-card-specialize-title">擅长：</view>
                <view class="doctor-card-specialize-content">{{ item.specialize }}</view>
            </view>
            <van-divider custom-style="margin:10rpx 0rpx" />
            <!-- 图文咨询 -->
            <view class="doctor-card-consult">
                <view class="doctor-card-consult-price">
                    <span class="doctor-card-consult-price-title">图文咨询：</span>
                    <span class="doctor-card-consult-price-number">￥{{ item.price }}30.00</span>
                </view>
                <view class="doctor-card-consult-button doctor-card-consult-button-disabled" >咨询医生</view>
            </view>
        </view>
    </view>
</template>

<script setup lang="ts">
 
 interface doctorCardProps {
    avatar: string;
    name: string;
    department: string;
    title: string;
    hospital: string;
    specialize: string;
    price: number;
 }
 const props = defineProps<{
    item: doctorCardProps
 }>()
</script>

<style lang="scss" scoped>
@import '../doctorStyle.scss';
.doctor-card{
    display: flex;
    padding: 24rpx;
    border-radius: 16rpx;
    background-color: #fff;
    gap: 32rpx;
    margin-bottom: 16rpx;
    
}

</style>