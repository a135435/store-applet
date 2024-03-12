<template>
  <view class="placeOrder-box">
    <Header title="补充开发信息"></Header>
    <Step static=3></Step>
    <view class="placeOrder-subject">
      <view class="chat-box left">
        <view class="chat">
          已提交处方申请
          <text class="text-src">查看</text>
        </view>
        <view class="head">
          <van-image
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              src="../../../static/images/prescription/defaultAvatar.jpg"
          />
        </view>
      </view>
      <view class="chat-box right">
        <view class="head">
          <van-image
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              src="../../../static/images/prescription/医生.png"
          />
        </view>
        <view class="chat">
          医生确认信息后将为你开处方单，请稍等...
        </view>
      </view>
      <view class="chat-box right">
        <view class="head">
          <van-image
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              src="../../../static/images/prescription/医生.png"
          />
        </view>
        <view class="chat">
          已为你开好处方单，请遵处方用药医嘱使用!
        </view>
      </view>
      <view class="chat-box right">
        <view class="head">
          <van-image
              width="80rpx"
              height="80rpx"
              style="padding: 16rpx"
              fit="contain"
              src="../../../static/images/prescription/医生.png"
          />
        </view>
        <view class="chat-button-box">
          <van-image
              width="528rpx"
              height="236rpx"
              src="../../../static/images/prescription/dialogueBackground.png"
          />
          <view class="chat-button-text">
            <view class="text">已开处方单，请核对信息并下单购买</view>
            <view class="chat-button">
              <view class="left-button">
                <van-button round type="default">查看处方</van-button>
              </view>
              <view class="right-button">
                <van-button color="linear-gradient(90deg,#FF8B03 0%,#FF4E01 100%)" round type="default">下单购买</van-button>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import Header from "@/pages/Prescription/components/Header.vue";
import Step from "@/pages/Prescription/components/Step.vue";
</script>

<style scoped lang="scss">
.placeOrder-box{
  width: 100vw;
  height: 100vh;
  z-index: -999;
  background-image: linear-gradient(to bottom, #FFECD7, #ffffff);;
  .placeOrder-subject{
    position: fixed;
    background: #F8F8F8;
    border-radius: 32rpx 32rpx 0 0;
    width: calc(100vw - 48rpx);
    height: calc(100% - 208rpx - 120rpx);
    padding: 48rpx 24rpx 121rpx 24rpx;
    top: 248rpx;
    overflow: auto;
    z-index: 200;
    .chat-box{
      display: flex;
      justify-content: space-between;
      padding-bottom: 48rpx;
      .head-right{
        width: calc(20% - 48rpx);
      }
      .chat{
        padding: 20rpx 24rpx 18rpx 24rpx;
        font-weight: 400;
        font-size: 28rpx;
        color: #333333;
        line-height: 33rpx;
        text-align: left;
        background: #FFFFFF;
        border-radius: 8rpx 8rpx 8rpx 8rpx;
        .text-src{
          padding-left: 16rpx;
          color: #1677FF;
        }
      }
      .chat-button-box{
        width: 528rpx;
        height: 236rpx;
        position: relative;
        .chat-button-text{
          position: absolute;
          top: 0;
          margin: 52rpx 16rpx 16rpx 16rpx;
          width: 496rpx;
          height: 168rpx;
          background: #FFFFFF;
          box-shadow: 0 0 16rpx 4rpx #EFAB5A;
          border-radius: 8rpx 8rpx 8rpx 8rpx;
          .text{
            padding: 24rpx;
            font-weight: 500;
            font-size: 28rpx;
            color: #FF4D00;
            line-height: 40rpx;
            text-align: left;
            font-style: normal;
            text-transform: none;
          }
          .chat-button{
            display: grid;
            grid-template-columns: 4fr 4fr;
            background: #fff;
            margin-bottom: 28rpx;
            box-sizing: border-box;
            .left-button{
              ::v-deep button{
                width: 94%;
                height: 64rpx;
                font-size: 28rpx;
                background-color: #FFEDE5;
                color: #FF4D00 !important;
                border-width: 0;
              }
            }
            .right-button{
              ::v-deep button{
                width: 94%;
                height: 64rpx;
                font-size: 28rpx;
                color: #fff !important;
              }
            }
          }
        }
      }
    }
    .right{
      float: left;
      .chat{
        margin-right: 70rpx;
      }
    }
    .left{
      float: right;
      .chat{
        margin-left: 70rpx;
      }
    }
  }
}
</style>