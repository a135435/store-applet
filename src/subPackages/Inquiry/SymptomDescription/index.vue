<template>
  <view class="symptom-description-page" :style="pageFooterStyle">
    <view class="symptom-description-announcement">
      <image
        :src="announcementIcon"
        mode="widthFix"
        class="announcement-image"
      ></image>
      <view class="symptom-description-announcement-text">
        请认真填写以下内容，以便为您提供更完善的咨询
      </view>
    </view>

    <!-- 就诊人 -->
    <view class="symptom-description-card patient-card" @click="toPatientList">
      <view class="patient-card-content">
        <view class="title"> 就诊人 </view>
        <view class="patient-card-content-item">
          <view class="patient-card-content-item-label"> 选择或新增 </view>
          <van-icon name="arrow" />
        </view>
      </view>
      <view v-if="!isEmpty(customerUserDate)" class="patient-card-content-user"> {{ customerUserDate.name }} {{ customerUserDate.gender }} {{ customerUserDate.age }}岁</view>
    </view>
    <!-- 本次病情描述 -->
    <view class="symptom-description-card symptom-description-card-textarea">
      <view class="title"> 本次病情描述 </view>
      <view class="symptom-description-card-content">
        <van-field
          value=""
          type="textarea"
          placeholder="请输入内容，譬如哪里不舒服，有什么症状"
          :maxlength="100"
          :autosize="{ minHeight: 100 }"
          custom-style="background:#F8F8F8;border-radius:16rpx;"
        />
      </view>
    </view>
    <!-- 本次患病多久了 -->
    <view class="symptom-description-card time-card">
      <view class="title"> 本次患病多久了 </view>
      <view class="time-card-content">
        <van-radio-group
          v-model:value="form.time"
          @change="onTimeChange"
          direction="horizontal"
        >
          <van-radio
            use-icon-slot
            v-for="item in timeOptions"
            :key="item.value"
            :value="item.value"
            :name="item.value"
          >
            {{ item.label }}
            <image
              class="radio-icon"
              slot="icon"
              :src="form.time === item.value ? radioActive : radioNormal"
            />
          </van-radio>
        </van-radio-group>
      </view>
    </view>
    <!-- 是否就诊过 -->
    <view class="symptom-description-card time-card">
      <view class="title"> 本次病情是否去医院就诊过? </view>
      <view class="time-card-content">
        <van-radio-group
          v-model:value="form.isOffline"
          @change="onIsOfflineChange"
          direction="horizontal"
        >
          <van-radio
            use-icon-slot
            v-for="item in isOfflineOptions"
            :key="item.value"
            :value="item.value"
            :name="item.value"
          >
            {{ item.label }}
            <image
              class="radio-icon"
              slot="icon"
              :src="form.isOffline === item.value ? radioActive : radioNormal"
            />
          </van-radio>
        </van-radio-group>
      </view>
    </view>
    <!-- 病情图片 -->
    <view class="symptom-description-card image-card">
      <view class="title"> 如有就诊病历或检查报告可拍照上传 </view>
      <view class="image-card-content">
        <van-uploader
          accept="image"
          ref="img"
          max-count="9"
          :multiple="true"
          v-model:file-list="form.afterSaleImgVOList"
          @after-read="afterRead"
          @delete="delImg"
        >
          <view class="upload-custom-icon" v-if="!isExceedLimit">
            <van-icon name="plus" color="#666666" size="32rpx" />
          </view>
        </van-uploader>
      </view>
    </view>

    <view class="symptom-description-footer">
      <view class="prescription-bottom-msg">
        <van-checkbox
          v-bind:value="form.msg_active"
          @change="form.msg_active = !form.msg_active"
          icon-size="28rpx"
        >
          我确认并同意
          <text style="color: #1677ff" @click="toAgreement"
            >《互联网诊疗风险告知及知情同意书》</text
          >
        </van-checkbox>
      </view>
      <view class="symptom-description-footer-button" :style="customStyle">
        <van-button
          type="primary"
          size="large"
          class="symptom-description-footer-btn"
          round
          color="#1677FF"
        >
          提交
        </van-button>
      </view>
    </view>
  </view>
</template>

<script lang="ts" setup>
import { ref, computed } from "vue";
import announcementIcon from "@/static/images/inquiry/announcementIcon.png";
import radioNormal from "@/static/images/user/orderAgent/radioNormal.png";
import radioActive from "@/static/images/user/orderAgent/radioActive.png";

import { uploadImg } from "@/services/api/upload";
import { previewDocumentByUrl } from "@/utils/fileUtils";
import { getAgreementByKey } from "@/services/api/system";
import { SystemPDFKeyEnum } from "@/enum/systemConfigEnum";
import {userCustomerListData} from '@/hooks/userCustomerListData'
const {customerList, getCustomerDrugList, getCustomerDrugDetails, customerUserDate,customerType} =  userCustomerListData()
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import userRectInfo from "@/hooks/useRectInfo";
import { onShow, onLoad } from "@dcloudio/uni-app";
import { isEmpty } from "@/utils/isUtils";
const { getRectSizeInfo, rectInfo } = userRectInfo();
getRectSizeInfo();

onShow(() => {
  getCustomerDrugList();
})

const doctorId = ref('')
onLoad((options) => {
  doctorId.value = options.doctorId
  
})

/** 跳转就诊人列表 */
const toPatientList = () => {
  navigateTo({
    url: RouteName.UserBuyerList,
    props:{
      type:'SymptomDescription'
    }
  });
}

// 距离底部距离
const customStyle = computed(() => {
  return {
    paddingBottom: `${rectInfo.value.safeAreaBottom}rpx`,
  };
});

// 距离底部距离
const pageFooterStyle = computed(() => {
  return {
    paddingBottom: `calc(24rpx + 80rpx + 100rpx + ${rectInfo.value.safeAreaBottom}rpx)`,
  };
});

const img = ref(null);
const isExceedLimit = computed(() => {
  return form.value.afterSaleImgVOList.length >= 9;
});
/** 上传图片 */
const afterRead = async (event) => {
  console.log(event,'event');
  
  const { file } = event.detail;
  for (const e of file) {
    const src = (await uploadImg({
      filePath: e.url,
    })) as string;
    form.value.afterSaleImgVOList.push({
      img: "",
      path: src,
    });
    img.value.data.lists.push({
      url: e.url,
      isImage: true,
      isVideo: false,
      deletable: true,
    });
    img.value.setData({ lists: img.value.data.lists });
  }
  if (img.value.data.lists.length >= 9) {
    img.value.setData({ showUpload: false });
  }
};

/** 删除图片 */
const delImg = (event: any) => {
  const { index } = event.detail;
  form.value.afterSaleImgVOList.splice(index, 1);
  img.value.data.lists.splice(index, 1);
  img.value.setData({ lists: img.value.data.lists });
};
/** 查看告知书 */
const toAgreement = async () => {
  getAgreementByKey(SystemPDFKeyEnum.Consent)
    .then(async (res) => {
      const srcEndWith = res.value;
      if (!srcEndWith) throw "暂无内容";
      try {
        await previewDocumentByUrl(JSON.parse(srcEndWith).url);
      } catch (e) {
        throw e;
      }
    })
    .catch((e) => {
      uni.showToast({
        title: `获取告知书失败${e}`,
        icon: "none",
      });
    });
};

const form = ref({
  description: "",
  time: "1",
  isOffline: "1",
  afterSaleImgVOList: [],
  msg_active: false,
});

const timeOptions = ref([
  {
    label: "一周内",
    value: "1",
  },
  {
    label: "一个月内",
    value: "2",
  },
  {
    label: "半年内",
    value: "3",
  },
  {
    label: "半年以上",
    value: "4",
  },
]);

const onTimeChange = (e: any) => {
  form.value.time = e.detail;
};

const isOfflineOptions = ref([
  {
    label: "就诊过",
    value: "1",
  },
  {
    label: "未就诊",
    value: "2",
  },
]);

const onIsOfflineChange = (e: any) => {
  form.value.isOffline = e.detail;
};
</script>

<style lang="scss" scoped>
@import "../css/doctorStyle.scss";
@mixin symptom-public-style {
  @include doctor-card-content-style;
  .title {
    color: #333333;
    font-size: 32rpx;
    font-weight: 600;
    &::before {
      content: "";
      display: inline-block;
      width: 6rpx;
      height: 24rpx;
      background: #1677ff;
      border-radius: 3rpx;
    }
  }
}
.symptom-description-page {
  padding: 24rpx;
  box-sizing: border-box;
  .symptom-description-announcement {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16rpx;
    border-radius: 16rpx;
    background: #ecf5ff;
    height: 72rpx;

    .announcement-image {
      width: 24rpx;
      height: 24rpx;
    }
    .symptom-description-announcement-text {
      color: #1677ff;
      font-size: 28rpx;
    }
  }
  .symptom-description-card {
    @include symptom-public-style;
  }
  .patient-card {
    .patient-card-content {
      display: flex;
      align-items: center;
      justify-content: space-between;
      .patient-card-content-item {
        display: flex;
        align-items: center;
        color: #666666;
      }
    }
    .patient-card-content-user {
        display: inline-block;
        background: #ECF5FF;
        color: #1677FF;
        height: 44rpx;
        padding: 6rpx 22rpx;
        border-radius: 8rpx;
        margin-top: 22rpx;
    }
  }
  .symptom-description-card-textarea {
    .symptom-description-card-content {
      padding-top: 32rpx;
    }
  }
  .time-card {
    .time-card-content {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 32rpx;
      :deep(.van-radio__label--right) {
        padding-left: 10rpx;
      }
      .radio-icon {
        width: 28rpx;
        height: 28rpx;
      }
    }
  }
  .image-card {
    .image-card-content {
      margin-top: 32rpx;
      .upload-custom-icon {
        width: 150rpx;
        height: 150rpx;
        border: 4rpx dashed #e5e6eb;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 8rpx;
        font-size: 32rpx;
        font-weight: bold;
      }
      :deep(.van-uploader__preview-delete) {
        .van-uploader__preview-delete-icon {
          font-size: 30rpx;
        }
        &::after {
          content: "";
          height: 27rpx !important;
          width: 27rpx !important;
          border-radius: 50% !important;
          background: #666666 !important;
        }
      }
    }
  }

  .symptom-description-footer {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    box-sizing: border-box;
    width: 100%;
    .prescription-bottom-msg {
      font-size: 24rpx;
      display: flex;
      align-items: center;
      justify-content: center;
      height: 80rpx;
      background: #f3f3f3;
    }
    .symptom-description-footer-button {
      background: #fff;
      padding: 24rpx;
      box-sizing: border-box;
    }
  }
}
</style>
<style>
page {
  background: #f3f3f3;
}
</style>
