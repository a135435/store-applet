<template>
    <view class="stepsWrapper">
        <view class="stepsText" >购买处方药，提交订单后补充处方信息</view>
        <view class="stepsBox">
            <view class="stepsItem">
                <view class="stepsItem-icon">
                    1
                </view>
                <view class="stepsItem-title">填写信息</view>
            </view>
            <view class="stepsLineWrapper">
                <view class="stepsLine"></view>
            </view>
            <view class="stepsItem">
                <view class="stepsItem-icon">
                    2
                </view>
                <view class="stepsItem-title">提交处方</view>
            </view>
            <view class="stepsLineWrapper">
                <view class="stepsLine"></view>
            </view>
            <view class="stepsItem">
                <view class="stepsItem-icon">
                    3
                </view>
                <view class="stepsItem-title">完成支付</view>
            </view>
        </view>
    </view>
</template>
<script setup lang="ts">

</script>
<style scoped lang="scss">
$stepsColor: #999999;
@mixin radiusWrapper($background: #fff){
    border-radius: 8px;
    box-sizing: border-box;
    padding: 14rpx 14rpx 0rpx 14rpx;
    background: $background;
}
.stepsWrapper{
    @include radiusWrapper( linear-gradient( 180deg, #FFE2E2 0%, #FFFFFF 100%) );
    margin-bottom: 10px;
    .stepsText{
        font-size: 28rpx;
        color: #FF6864;
        text-align: center;
        margin-bottom: 20rpx;
    }
    .stepsBox{
        display: flex;
        justify-content: center;
        gap: 10rpx;
        @include radiusWrapper();
        padding: 32rpx;
        .stepsItem,.stepsLineWrapper{
            flex: 1;
        }
        .stepsItem{
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 10rpx;
            .stepsItem-icon{
                width: 40rpx;
                height: 40rpx;
                font-size: 28rpx;
                background: $stepsColor;
                border-radius: 50%;
                color: #fff;
                text-align: center;
            }
            .stepsItem-title{
                font-size: 24rpx;
                color: #666666;
            }
        }
        .stepsLineWrapper{
            width: 100rpx;
            height: 40rpx;
            display: flex;
            align-items: center;
            justify-content: center;
            .stepsLine{
                width: 100%;
                height: 6rpx;
                background: #EEEEEE;
            }
        }
        
    }
}
</style>

