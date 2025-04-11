<template>
  <view>
    <van-popup
      :show="props.show"
      round
      :close-on-click-overlay="false"
      teleport="body"
      custom-style="background-color: transparent"
    >
      <view
        :style="{
          padding: '0px',
          overflow: 'hidden',
          width: '80vw',
          margin: '0 auto',
        }"
        :class="['bg']"
      >
        <view class="notice-popup-wrapper">
          <view :class="['popup-header']">
            <image
              class="header-bg"
              v-if="PrimaryBgTypeList.includes(props.type)"
              :src="PrimaryHeaderBgSrc"
              alt=""
              mode="widthFix"
            ></image>
            <image
              class="header-bg"
              v-else-if="WarmingBgTypeList.includes(props.type)"
              :src="WarmingHeaderBgSrc"
              alt=""
              mode="widthFix"
            ></image>
            <view class="header-title">
              {{ props.mainHeader }}
            </view>
          </view>
          <view
            :class="[
              'bg',
              'popup-content',
              {
                'primary-middle-bg': PrimaryBgTypeList.includes(props.type),
                'warming-middle-bg': WarmingBgTypeList.includes(props.type),
              },
              {
                primary: PrimaryBgTypeList.includes(props.type),
                warming: WarmingBgTypeList.includes(props.type),
              },
            ]"
            :style="{
              backgroundImage: `url(${PrimaryBgTypeList.includes(props.type) ? PrimaryMiddleBgSrc : WarmingMiddleBgSrc})`,
            }"
          >
            <view class="title">{{
              props.title || Notice_Map[props.type]?.title
            }}</view>
            <!-- <view class="content">>{{ props.content }}</view> -->
            <view class="userinfo">
              <view class="bg avatar-wrapper avatar-crown-bg">
                <image class="avatar" :src="userStore.userInfo.avatarImg" alt=""></image>
              </view>
              <view class="userName">{{ userStore.userInfo.name }}</view>
              <view class="user-id">
                <image
                  class="id-icon"
                  v-if="PrimaryBgTypeList.includes(props.type)"
                  :src="PrimaryIdIconSrc"
                  mode="widthFix"
                  alt=""
                ></image>
                <image
                  class="id-icon"
                  v-else-if="WarmingBgTypeList.includes(props.type)"
                  :src="WarmingIdIconSrc"
                  mode="widthFix"
                  alt=""
                ></image>
                <!-- id:{{ hideString(userStore.userInfo.id,4) }} -->
                id:{{ userStore.userInfo.number || userStore.userInfo.id }}
              </view>
            </view>
          </view>
          <view
            :class="[
              'bg',
              'popup-footer',
              {
                'primary-footer-bg': PrimaryBgTypeList.includes(props.type),
                'warming-footer-bg': WarmingBgTypeList.includes(props.type),
              },
              {
                primary: PrimaryBgTypeList.includes(props.type),
                warming: WarmingBgTypeList.includes(props.type),
              },
            ]"
            :style="{
              backgroundImage: `url(${PrimaryBgTypeList.includes(props.type) ? PrimaryFooterBgSrc : WarmingFooterBgSrc})`,
            }"
          >
            <view class="footer-info-item">
              <p class="label">当前时间</p>
              <p class="content">{{ dayjs().format("YYYY-MM-DD HH:mm:ss") }}</p>
            </view>
            <view v-if="props.isShowMgrInfo" class="footer-info-item">
              <p class="label">会员归属客服</p>
              <p class="content">
                {{
                  isNullOrUnDef(userStore.userInfo.gmName) ||
                  isEmpty(userStore.userInfo.gmName) ||
                  userStore.userInfo.groupMgrId == "1000" ||
                  userStore.userInfo.groupMgrId == 1000 ||
                  !userStore.userInfo.groupMgrId
                    ? `暂无归属，请联系链接所属客服`
                    : `${
                        userStore.userInfo.gmName
                      }[${userStore.userInfo.groupMgrId.substring(
                        userStore.userInfo.groupMgrId.length - 4
                      )}]`
                }}
              </p>
              <p
                v-if="props.linkInfo?.userBelondMgrQRCode"
                :class="['qrcode-btn']"
                @click="openQRCodeModal(props.linkInfo?.userBelondMgrQRCode)"
              >
                二维码
              </p>
            </view>
            <view
              v-if="props.isShowMgrInfo && props.linkInfo?.linkBelongMgrName"
              class="footer-info-item"
            >
              <p class="label">链接所属客服</p>
              <p class="content">{{ props.linkInfo?.linkBelongMgrName }}</p>
              <p
                v-if="props.linkInfo?.linkBelongMgrQRCode"
                :class="['qrcode-btn']"
                @click="openQRCodeModal(props.linkInfo?.linkBelongMgrQRCode)"
              >
                二维码
              </p>
            </view>
            <view class="footer-info-item">
              <p class="label">识别码</p>
              <p class="content">
                {{ hideString(userStore.courseState || '', 8) }}
              </p>
            </view>
          </view>
        </view>
      </view>

      <!-- <view v-if='props.isCanClose' :class="['close-btn']">
            <image :src="CloseIconSrc" @click="closePopup">
        </view> -->
    </van-popup>
  </view>
</template>
<script setup lang="ts">
import { computed, ref } from "vue";
import CloseIconSrc from "@/subPackages/S/assets/image/popup/closeBtn.png";
import PrimaryIdIconSrc from "@/subPackages/S/assets/image/popup/newPopup/primary-id.png";
import PrimaryHeaderBgSrc from "@/subPackages/S/assets/image/popup/newPopup/primary-top.png";
import WarmingIdIconSrc from "@/subPackages/S/assets/image/popup/newPopup/warming-id.png";
import WarmingHeaderBgSrc from "@/subPackages/S/assets/image/popup/newPopup/warming-top.png";
import PrimaryFooterBgSrc from "@/subPackages/S/assets/image/popup/newPopup/primary-bottom.png";
import WarmingFooterBgSrc from "@/subPackages/S/assets/image/popup/newPopup/warming-bottom.png";
import PrimaryMiddleBgSrc from "@/subPackages/S/assets/image/popup/newPopup/primary-middle.png";
import WarmingMiddleBgSrc from "@/subPackages/S/assets/image/popup/newPopup/warming-middle.png";
import { JPopupNoticeTypeEnum } from "./type";
import dayjs from "dayjs";
import { useUserStore } from "@/stores/S/user";
import { parseUrlParams } from "@/utils/S/http/urlUtils";
import { isEmpty, isNullOrUnDef } from "@/utils/isUtils";
const userStore = useUserStore();
const params = parseUrlParams();
type JPopupNoticeProps = {
  show: boolean;
  type: JPopupNoticeTypeEnum;
  isCanClose: boolean;
  title: string;
  content: string;
  subContent: string;
  isShowMgrInfo?: boolean;
  mainHeader?: string;
  linkInfo?: {
    userBelondMgrQRCode?: string;
    linkBelongMgrQRCode?: string;
    linkBelongMgrName: string;
  };
};

const props = withDefaults(defineProps<JPopupNoticeProps>(), {
  show: false,
  type: JPopupNoticeTypeEnum.block,
  isCanClose: false,
  title: "",
  content: "",
  subContent: "",
  isShowMgrInfo: true,
});
const PrimaryBgTypeList = [
  JPopupNoticeTypeEnum.noAuth,
  JPopupNoticeTypeEnum.notMember,
  JPopupNoticeTypeEnum.courseNotStreaming,
  JPopupNoticeTypeEnum.notConfirm,
  JPopupNoticeTypeEnum.primary,
  JPopupNoticeTypeEnum.block,
];
const WarmingBgTypeList = [
  JPopupNoticeTypeEnum.confirmed,
  JPopupNoticeTypeEnum.warming,
];

const isShowPosterModalRef = ref(false);
const posterModalSrcRef = ref("");

const emits = defineEmits<{
  (e: "update:show", value: boolean): void;
}>();

const Notice_Map: Record<
  JPopupNoticeTypeEnum,
  {
    title: string;
    content: string;
    subContent: string;
  }
> = {
  [JPopupNoticeTypeEnum.confirming]: {
    title: "正在查看用户授权信息",
    content: `请您耐心等待，也可联系平台管理员`,
    subContent: "",
  },
  [JPopupNoticeTypeEnum.noAuth]: {
    title: "您当前无权访问此页面",
    content: ``,
    subContent: "",
  },
  [JPopupNoticeTypeEnum.notConfirm]: {
    title: "您当前无权访问此页面哦",
    content: ``,
    subContent: "",
  },
  [JPopupNoticeTypeEnum.notMember]: {
    title: "您当前无权访问此页面哦",
    content: `请您联系客服申请!`,
    subContent: "",
  },
};

function closePopup() {
  emits("update:show", false);
}

function hideString(str: string, count: number) {
  try{
    if (str.length <= count * 2) {
    return str;
    } else {
      return `${str.substring(0, count)}****${str.substring(str.length - count)}`;
    }
  }
  catch(e){
    return '暂无'
  }
}

function openQRCodeModal(src: string) {
  posterModalSrcRef.value = src;
  isShowPosterModalRef.value = true;
}
</script>
<style scoped lang="less">
:deep(.bg) {
  background-size: 100% 100%;
}

:deep(.avatar-bg) {
  background-image: url("@/subPackages/S/assets/image/popup/newPopup/avatar-bg.png") !important;
}

:deep(.avatar-crown-bg) {
  background-image: url("@/subPackages/S/assets/image/popup/newPopup/avatar-crown-bg.png") !important;
}
:deep(.crown) {
  background-image: url("@/subPackages/S/assets/image/popup/newPopup/crown.png") !important;
}

// :deep(.primary-footer-bg) {
//   background-image: url("@/assets/image/popup/newPopup/primary-bottom.png") !important;
// }
:deep(.primary-id-bg) {
  background-image: url("@/subPackages/S/assets/image/popup/newPopup/primary-id.png") !important;
}
:deep(.primary-middle-bg) {
  background-image: url("@/subPackages/S/assets/image/popup/newPopup/primary-middle.png") !important;
}
:deep(.primary-top-bg) {
  background-image: url("@/subPackages/S/assets/image/popup/newPopup/primary-top.png") !important;
}

:deep(.warming-footer-bg) {
  background-image: url("@/subPackages/S/assets/image/popup/newPopup/warming-bottom.png") !important;
}
:deep(.warming-id-bg) {
  background-image: url("@/subPackages/S/assets/image/popup/newPopup/warming-id.png") !important;
}
:deep(.warming-middle-bg) {
  background-image: url("@/subPackages/S/assets/image/popup/newPopup/warming-middle.png") !important;
}
:deep(.warming-top-bg) {
  background-image: url("@/subPackages/S/assets/image/popup/newPopup/warming-top.png") !important;
}

:deep(.close-btn) {
  width: 40px;
  height: 40px;
  position: absolute;
  bottom: -60px;
  left: 50%;
  transform: translateX(-50%);
  img {
    width: 100%;
    height: 100%;
  }
}
:deep(.close-btn.normal-close-btn) {
  bottom: -140px;
}
.notice-popup-wrapper {
  width: 100%;
  height: 100%;
}
.popup-header {
  // height: 170px;
  width: 100%;
  border: none;
  box-sizing: border-box;
  position: relative;
  .header-bg {
    width: 100%;
  }
  .header-title {
    position: absolute;
    left: 10px;
    bottom: 10px;
    color: #fff;
    font-size: 18px;
    font-weight: 600;
    width: calc(100% - 20px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
.popup-content {
  width: 100%;
  // height: 250px;
  border: none;
  box-sizing: border-box;
  padding: 20px;
  margin-top: -3px;
  text-align: center;
  background-color: #fff;
  .title {
    font-size: 24px;
    font-weight: 600;
    line-height: 36px;
  }
  .userinfo {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    .avatar-wrapper {
      width: 124px;
      height: 90px;
      position: relative;
      .avatar {
        border-radius: 50%;
        width: 55px;
        height: 55px;
        position: absolute;
        top: 59%;
        left: 50%;
        transform: translate(-50%, -50%);
      }
    }
    .userName {
      margin-top: 5px;
      text-align: center;
      width: 100%;
    }
    .user-id {
      font-size: 14px;
      margin-top: 5px;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      .id-icon {
        width: 40rpx;
        margin-right: 5px;
      }
    }
  }
  &.primary {
    .title {
      color: #5579ac;
    }
    .userinfo {
      .userName {
        color: #5579ac;
      }
      .user-id {
        color: #5579ac;
      }
    }
  }
  &.warming {
    .title {
      color: #fc824d;
    }
    .userinfo {
      .userName {
        color: #fc824d;
      }
      .user-id {
        color: #fc824d;
      }
    }
  }
}
.popup-footer {
  position: relative;
  width: 100%;
  height: auto;
  background-color: #fff;
  border-radius: 0px 0px 20px 20px;
  border-top: 2px dashed;
  padding: 15px;
  box-sizing: border-box;
  margin-top: -3px;
  &::before {
    content: "";
    border-radius: 50%;
    background-color: #fff;
    width: 20px;
    height: 20px;
    position: absolute;
    top: -10px;
    left: -10px;
  }
  &::after {
    content: "";
    border-radius: 50%;
    background-color: #fff;
    width: 20px;
    height: 20px;
    position: absolute;
    top: -10px;
    right: -10px;
  }

  .footer-info-item {
    font-size: 13px;
    display: flex;
    width: 100%;
    margin-bottom: 15px;
    align-items: center;
    .label {
      margin-right: 10px;
      flex-shrink: 0;
    }
    .content {
      word-break: break-all;
    }
    .qrcode-btn {
      border-radius: 6px;
      padding: 4px;
      font-size: 11px;
      margin: 0px 5px;
    }
  }
  &.primary {
    border-color: #a3c8fa;
    .footer-info-item {
      color: #7e96b9;
      .content {
        color: #5579ac;
      }
      .qrcode-btn {
        background-color: #d0e5ff;
        color: #61a0ff;
      }
    }
  }
  &.warming {
    border-color: #fab8a3;
    .footer-info-item {
      color: #cf926f;
      .content {
        color: #e88256;
      }
      .qrcode-btn {
        background-color: #ffe6c8;
        color: #ffad4b;
      }
    }
  }
}
</style>
