<template>
  <view class="doctor-home-page" :style="customStyle">
    <Navigation
      navBackgroundColor="transparent"
      :useLeft="true"
      :showLeft="true"
      @arrowLeftHander="arrowLeftHander"
    >
      <template #center>繁华医生</template>
      <template #left>
        <view class="right-icon">
          <!-- <van-icon name="arrow-left" size="40rpx" custom-style="color: #000000"/> -->
          <van-icon
            name="wap-home-o"
            size="40rpx"
            custom-style="color: #000000"
          />
        </view>
      </template>
    </Navigation>
    <view class="doctor-home-page-content">
      <view class="doctor-content-header">
        <view class="doctor-content-header-status"> 已实名认证</view>
        <view class="doctor-content-header-certificate">
          资格证书编号：{{ "1234567890" }}
        </view>
      </view>
      <view class="doctor-card-content">
        <view class="doctor-card-content-header">
          <view class="doctor-card-content-header-left">
            <view class="doctor-card-info-user">
              <view class="doctor-card-info-user-name">{{ item.name }}</view>
              <view class="doctor-card-info-user-title">{{ item.title }}</view>
              <view class="doctor-card-info-user-department">{{
                item.department
              }}</view>
            </view>
            <view class="doctor-card-hospital">{{ item.hospital }}</view>
          </view>

          <view class="doctor-card-avatar doctor-card-avatar-online-border">
            <image
              :src="item.avatar"
              class="doctor-card-avatar-image"
              mode="scaleToFill"
            />
            <view class="doctor-card-avatar-online">在线</view>
          </view>
        </view>

        <view class="doctor-card-info">
          <view class="doctor-card-specialize" @click="showPopup = true">
            <view class="doctor-card-specialize-title">擅长：</view>
            <view class="doctor-card-specialize-content">{{
              item.specialize
            }}</view>
          </view>
          <van-divider custom-style="margin:10rpx 0rpx" />
          <view class="doctor-card-specialize" @click="showPopup = true">
            <view class="doctor-card-specialize-title">擅长：</view>
            <view class="doctor-card-specialize-content">{{
              item.specialize
            }}</view>
          </view>
        </view>
        <view class="doctor-card-share">
          <van-button
            :icon="shareIcon"
            color="#F3F3F3"
            round
            type="info"
            open-type="share"
            customStyle="color:#1677ff;font-weight:bold;"
          >
            推荐给朋友
          </van-button>
        </view>
      </view>
      <view class="doctor-card-footer">
        <view class="doctor-card-footer-title"> 服务 </view>
        <view class="doctor-card-footer-inquiry">
          <view class="doctor-card-footer-left">
            <image
              :src="imgText"
              mode="scaleToFill"
              class="doctor-card-footer-left-image"
            />
          </view>
          <view class="doctor-card-footer-right">
            <view class="doctor-card-footer-right-handle" >
                <view class="doctor-card-footer-right-introduce">
                    <view class="doctor-card-footer-right-title"> 图文问诊 </view>
                    <view class="doctor-card-footer-right-price">
                        <span class="price-number">￥100</span> /48小时
                    </view>
                </view>
                <van-button size="small" color="#1677FF" round type="info" @click="handleConsultation" >
                去咨询
                </van-button>
            </view>
            <view class="doctor-card-footer-right-describe" > · 通过图文方式与医生沟通，不限次数 </view>
            <view class="doctor-card-footer-right-describe" > · 若在规定时间段内未接诊，自动退款 </view>
          </view>
        </view>
      </view>
    </view>
  </view>
  <DescriptionPopup v-model:show="showPopup" :speciality="item.specialize" :description="item.specialize" />
</template>

<script lang="ts" setup>
import { computed, reactive, ref } from "vue";
import Navigation from "@/components/Navigation/index.vue";
import DescriptionPopup from "./components/descriptionPopup.vue";
import doctorDetailBg from "@/static/images/inquiry/doctorDetailBg.png";
import imgText from "@/static/images/inquiry/imgText.png";
import { useRectInfo } from "@/hooks";
import shareIcon from "@/static/images/inquiry/shareIcon.png";

import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
const { rectInfo } = useRectInfo();
const arrowLeftHander = () => {
  uni.navigateBack();
};
const customStyle = computed(() => {
  const { mBSize, rectbtnHeight, mTSize } = rectInfo.value;

  return {
    paddingTop: `${mBSize + rectbtnHeight + mTSize}px`,
    backgroundImage: `url(${doctorDetailBg})`,
  };
});

const handleConsultation = () => {
    navigateTo({
        url: RouteName.InquiryPending,
    });
}

const showPopup = ref(false);

const item = reactive({
  avatar:
    "https://sg-test-oss.jiuwei.cloud/store/image/20240719/68bd35be328ef07ab69b58e7b1bb1df0.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250512%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250512T014801Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6174b1ec29e9faa757eb69136bf550fa6c2959b2344fa886a053293e70c12964",
  name: "张三",
  department: "皮肤科",
  id: 1,
  score: 4.8,
  title: "主任医师",
  hospital: "北京协和医院",
  specialize:
    "擅长治疗皮肤过敏、湿疹、荨麻疹痤疮、银屑病、白癜风等皮肤疾病长治疗皮肤过敏、湿疹、荨麻疹、痤疮、银屑病、白癜风等皮肤疾病",
});
</script>

<style lang="scss" scoped>
@import "../css/doctorStyle.scss";
@import '@/static/css/fonts.scss';

.doctor-home-page {
  height: 100vh;
  background-size: 100% 35%;
  background-repeat: no-repeat;
  box-sizing: border-box;
  .doctor-home-page-content {
    padding: 24rpx;
    box-sizing: border-box;
    .doctor-content-header {
      border-radius: 16rpx 16rpx 16rpx 16rpx;
      background: rgba(255, 255, 255, 0.75);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 16rpx;
      height: 72rpx;
      font-weight: bold;
      font-size: 28rpx;
      .doctor-content-header-status {
        color: #1677ff;
      }
      .doctor-content-header-certificate {
      }
    }
    .doctor-card-content {
        @include doctor-card-content-style;
    }
    .doctor-card-share {
      display: flex;
      justify-content: flex-end;
      margin-top: 24rpx;
    }

    .doctor-card-footer {
        @include doctor-card-content-style;
        .doctor-card-footer-title {
            font-size: 32rpx;
            color: #333333;
            font-weight: bold;
        }
        .doctor-card-footer-inquiry {
            border: 2rpx solid rgba(22, 119, 255, 0.7);
            border-radius: 24rpx 24rpx 24rpx 24rpx;
            background: #eff7ff;
            padding: 24rpx;
            box-sizing: border-box;
            margin-top: 24rpx;
            display: flex;
            gap: 24rpx;
            .doctor-card-footer-left{
                width: 56rpx;
                height: 56rpx;
                flex-shrink: 0;
                .doctor-card-footer-left-image{
                    width: 100%;
                    height: 100%;
                }
            }
            .doctor-card-footer-right{
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                gap: 10rpx;
                width: 100%;
                .doctor-card-footer-right-handle{
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    .doctor-card-footer-right-introduce{
                        display: flex;
                        align-items: flex-end;
                        justify-content: space-between;
                        gap: 24rpx;
                        .doctor-card-footer-right-title{
                            font-size: 32rpx;
                            color: #333333;
                            font-weight: bold;
                        }
                        .doctor-card-footer-right-price{
                            font-size: 24rpx;
                            color: #999999;
                            .price-number{
                                color: #FF4D4D;
                                font-family: "DINPro";
                            }
                        }
                    }
                }
                .doctor-card-footer-right-describe{
                    line-height: 36rpx;
                    color: #666666;
                    font-size: 24rpx;
                }
                
            }
        }
    }
  }
  
}
</style>

<style>
page {
  background: #f3f3f3;
}
</style>
