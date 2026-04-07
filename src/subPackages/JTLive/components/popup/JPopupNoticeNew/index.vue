<!--
 * @module components/popup/JPopupNoticeNew
 * @description JPopupNoticeNew 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * JPopupNoticeNew 功能组件
 -->
<template>
  <view>
    <van-popup
      :show="props.show"
      round
      :close-on-click-overlay="false"
      teleport="body"
      custom-style="background-color: transparent; max-height: 90vh;"
    >
      <view class="notice-container">
        <view
          :class="[
            'notice-bg',
            {'notice-bg--primary': isPrimaryType},
            {'notice-bg--warming': isWarmingType},
          ]"
        >
          <!-- 头部 -->
          <view class="notice-header">
            <image
              class="notice-header__bg"
              :src="isPrimaryType ? PrimaryHeaderBgSrc : WarmingHeaderBgSrc"
              mode="widthFix"
            />
            <view class="notice-header__title">{{ props.mainHeader }}</view>
          </view>

          <!-- 内容区 -->
          <view
            :class="[
              'notice-body',
              {'notice-body--primary': isPrimaryType},
              {'notice-body--warming': isWarmingType},
            ]"
            :style="{
              backgroundImage: `url(${isPrimaryType ? PrimaryMiddleBgSrc : WarmingMiddleBgSrc})`,
            }"
          >
            <view class="notice-body__title">
              {{ props.title || Notice_Map[props.type]?.title }}
            </view>

            <view class="notice-body__user">
              <view class="notice-avatar">
                <image class="notice-avatar__img" :src="userStore.userInfo.avatarImg" mode="aspectFill" />
              </view>
              <view class="notice-avatar__name">{{ userStore.userInfo.name }}</view>
              <view class="notice-avatar__id">
                <image
                  class="notice-avatar__icon"
                  :src="isPrimaryType ? PrimaryIdIconSrc : WarmingIdIconSrc"
                  mode="widthFix"
                />
                <text>ID: {{ userStore.userInfo.number || userStore.userInfo.id }}</text>
              </view>
            </view>
          </view>

          <!-- 底部信息 -->
          <view
            :class="[
              'notice-footer',
              {'notice-footer--primary': isPrimaryType},
              {'notice-footer--warming': isWarmingType},
            ]"
            :style="{
              backgroundImage: `url(${isPrimaryType ? PrimaryFooterBgSrc : WarmingFooterBgSrc})`,
            }"
          >
            <view class="notice-footer__item">
              <text class="notice-footer__label">当前时间</text>
              <text class="notice-footer__value">{{ dayjs().format('YYYY-MM-DD HH:mm:ss') }}</text>
            </view>

            <view v-if="props.isShowMgrInfo" class="notice-footer__item">
              <text class="notice-footer__label">会员归属客服</text>
              <text class="notice-footer__value">{{ userBelongMgrText }}</text>
              <text
                v-if="props.linkInfo?.userBelondMgrQRCode"
                class="notice-footer__btn"
                @click="openQRCodeModal(props.linkInfo?.userBelondMgrQRCode)"
              >
                二维码
              </text>
            </view>

            <view
              v-if="props.isShowMgrInfo && props.linkInfo?.linkBelongMgrName"
              class="notice-footer__item"
            >
              <text class="notice-footer__label">链接所属客服</text>
              <text class="notice-footer__value">{{ props.linkInfo?.linkBelongMgrName }}</text>
              <text
                v-if="props.linkInfo?.linkBelongMgrQRCode"
                class="notice-footer__btn"
                @click="openQRCodeModal(props.linkInfo?.linkBelongMgrQRCode)"
              >
                二维码
              </text>
            </view>

            <view class="notice-footer__item">
              <text class="notice-footer__label">识别码</text>
              <text class="notice-footer__value">{{ hideString(userStore.courseState || '', 8) }}</text>
            </view>
          </view>
        </view>
      </view>
    </van-popup>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import PrimaryIdIconSrc from '@/static/images/popup/newPopup/primary-id.png'
import PrimaryHeaderBgSrc from '@/static/images/popup/newPopup/primary-top.png'
import WarmingIdIconSrc from '@/static/images/popup/newPopup/warming-id.png'
import WarmingHeaderBgSrc from '@/static/images/popup/newPopup/warming-top.png'
import PrimaryFooterBgSrc from '@/static/images/popup/newPopup/primary-bottom.png'
import WarmingFooterBgSrc from '@/static/images/popup/newPopup/warming-bottom.png'
import PrimaryMiddleBgSrc from '@/static/images/popup/newPopup/primary-middle.png'
import WarmingMiddleBgSrc from '@/static/images/popup/newPopup/warming-middle.png'
import { JPopupNoticeTypeEnum } from '../JPopupNotice/type'
import dayjs from 'dayjs'
import { useUserStore } from '@/stores/S/user'
import { isEmpty, isNullOrUnDef } from '@/utils/isUtils'

const userStore = useUserStore()

type JPopupNoticeProps = {
  show: boolean
  type: JPopupNoticeTypeEnum
  isCanClose: boolean
  title: string
  content: string
  subContent: string
  isShowMgrInfo?: boolean
  mainHeader?: string
  linkInfo?: {
    userBelondMgrQRCode?: string
    linkBelongMgrQRCode?: string
    linkBelongMgrName: string
  }
}

const props = withDefaults(defineProps<JPopupNoticeProps>(), {
  show: false,
  type: JPopupNoticeTypeEnum.block,
  isCanClose: false,
  title: '',
  content: '',
  subContent: '',
  isShowMgrInfo: true,
})

const PrimaryBgTypeList = [
  JPopupNoticeTypeEnum.noAuth,
  JPopupNoticeTypeEnum.notMember,
  JPopupNoticeTypeEnum.courseNotStreaming,
  JPopupNoticeTypeEnum.notConfirm,
  JPopupNoticeTypeEnum.primary,
  JPopupNoticeTypeEnum.block,
]

const WarmingBgTypeList = [
  JPopupNoticeTypeEnum.confirmed,
  JPopupNoticeTypeEnum.warming,
]

const isPrimaryType = computed(() => PrimaryBgTypeList.includes(props.type))
const isWarmingType = computed(() => WarmingBgTypeList.includes(props.type))

const userBelongMgrText = computed(() => {
  if (
    isNullOrUnDef(userStore.userInfo.gmName) ||
    isEmpty(userStore.userInfo.gmName) ||
    userStore.userInfo.groupMgrId == '1000' ||
    userStore.userInfo.groupMgrId == 1000 ||
    !userStore.userInfo.groupMgrId
  ) {
    return '暂无归属，请联系链接所属客服'
  }
  return `${userStore.userInfo.gmName}[${userStore.userInfo.groupMgrId.substring(
    userStore.userInfo.groupMgrId.length - 4
  )}]`
})

const Notice_Map: Record<JPopupNoticeTypeEnum, { title: string; content: string; subContent: string }> = {
  [JPopupNoticeTypeEnum.confirming]: {
    title: '正在查看用户授权信息',
    content: '请您耐心等待，也可联系平台管理员',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.noAuth]: {
    title: '您当前无权访问此页面',
    content: '',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.notConfirm]: {
    title: '您当前无权访问此页面哦',
    content: '',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.notMember]: {
    title: '您当前无权访问此页面哦',
    content: '请您联系客服申请!',
    subContent: '',
  },
}

function hideString(str: string, count: number) {
  try {
    if (str.length <= count * 2) {
      return str
    }
    return `${str.substring(0, count)}****${str.substring(str.length - count)}`
  } catch (e) {
    return '暂无'
  }
}

const isShowPosterModalRef = ref(false)
const posterModalSrcRef = ref('')

function openQRCodeModal(src: string) {
  posterModalSrcRef.value = src
  isShowPosterModalRef.value = true
}
</script>

<style scoped lang="scss">
.notice-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32rpx;
  box-sizing: border-box;
}

.notice-bg {
  width: 560rpx;
  max-height: 80vh;
  border-radius: 24rpx;
  overflow: hidden;
  background-color: #fff;

  &--primary {
    .notice-footer {
      border-color: #a3c8fa;
    }
    .notice-footer__item {
      color: #7e96b9;
    }
    .notice-footer__value {
      color: #5579ac;
    }
    .notice-footer__btn {
      background-color: #d0e5ff;
      color: #61a0ff;
    }
    .notice-body__title,
    .notice-avatar__name,
    .notice-avatar__id {
      color: #5579ac;
    }
  }

  &--warming {
    .notice-footer {
      border-color: #fab8a3;
    }
    .notice-footer__item {
      color: #cf926f;
    }
    .notice-footer__value {
      color: #e88256;
    }
    .notice-footer__btn {
      background-color: #ffe6c8;
      color: #ffad4b;
    }
    .notice-body__title,
    .notice-avatar__name,
    .notice-avatar__id {
      color: #fc824d;
    }
  }
}

.notice-header {
  position: relative;
  width: 100%;

  &__bg {
    width: 100%;
    display: block;
  }

  &__title {
    position: absolute;
    left: 20rpx;
    bottom: 20rpx;
    color: #fff;
    font-size: 36rpx;
    font-weight: 600;
    width: calc(100% - 40rpx);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.notice-body {
  width: 100%;
  padding: 40rpx;
  padding-top: 32rpx;
  box-sizing: border-box;
  text-align: center;
  background-color: #fff;
  margin-top: -6rpx;
  background-size: 100% 100%;

  &__title {
    font-size: 48rpx;
    font-weight: 600;
    line-height: 72rpx;
  }

  &__user {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-top: 20rpx;
  }
}

.notice-avatar {
  width: 180rpx;
  height: 140rpx;
  position: relative;
  background-image: url('@/static/images/popup/newPopup/avatar-crown-bg.png');
  background-size: 100% 100%;

  &__img {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 100rpx;
    height: 100rpx;
    border-radius: 50%;
  }

  &__name {
    margin-top: 12rpx;
    font-size: 32rpx;
    text-align: center;
    width: 100%;
  }

  &__id {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28rpx;
    margin-top: 12rpx;
    width: 100%;
  }

  &__icon {
    width: 40rpx;
    margin-right: 8rpx;
  }
}

.notice-footer {
  position: relative;
  width: 100%;
  padding: 32rpx;
  box-sizing: border-box;
  background-color: #fff;
  border-radius: 0 0 24rpx 24rpx;
  border-top: 2rpx dashed;
  margin-top: -6rpx;
  background-size: 100% 100%;

  &::before,
  &::after {
    content: '';
    position: absolute;
    top: -20rpx;
    width: 40rpx;
    height: 40rpx;
    border-radius: 50%;
    background-color: transparent;
  }

  &::before {
    left: -20rpx;
  }

  &::after {
    right: -20rpx;
  }

  &__item {
    display: flex;
    align-items: center;
    font-size: 26rpx;
    margin-bottom: 24rpx;

    &:last-child {
      margin-bottom: 0;
    }
  }

  &__label {
    flex-shrink: 0;
    margin-right: 16rpx;
  }

  &__value {
    flex: 1;
    word-break: break-all;
  }

  &__btn {
    flex-shrink: 0;
    border-radius: 12rpx;
    padding: 8rpx 16rpx;
    font-size: 22rpx;
    margin-left: 16rpx;
  }
}
</style>
