<!--
 * @module components/answer/AnswerPopupNotice
 * @description AnswerPopupNotice 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * AnswerPopupNotice 功能组件
 -->
<template>
  <view>
    <van-popup
      :show="props.show"
      round
      :close-on-click-overlay="false"
      :root-portal="true"
      style="overflow: visible;"
      custom-style="overflow: visible;"
    >
      <view
        :style="{ padding: '160px', overflow: 'visible' }"
        :class="[
          'bg',
          { normalBg: isNormalNoticeMode },
          { answerSuccessBg: props.type === JPopupNoticeTypeEnum.answerSuccess },
          { answerErrorBg: props.type === JPopupNoticeTypeEnum.answerError },
          {
            hbAlreadyGetBg:
              props.type === JPopupNoticeTypeEnum.alreadyGetHBToday
              || props.type === JPopupNoticeTypeEnum.answerSuccessNoHB,
          },
        ]"
      >
        <view :class="['icon-wrapper', { normalNotice: isNormalNoticeMode }]">
          <image v-if="isNormalNoticeMode" class="img" :src="iconSrc" mode="aspectFit" />

          <view v-if="isNormalNoticeMode" class="normal-notice-wrapper">
            <p class="normal-title">
              {{ props.title || noticeMap[props.type].title }}
            </p>
            <text class="normal-content">
              {{ props.content || noticeMap[props.type].content }}
            </text>
            <slot />

            <view class="userinfo-card">
              <image class="userinfoAvatar" :src="userAvatar" mode="aspectFill" />
              <view class="content-wrapper">
                <van-text-ellipsis class="user-name" :content="userName" />
                <view class="user-desc">
                  <p>ID:{{ userIdText }}</p>
                  <text>{{ currentTimeText }}</text>
                </view>
              </view>
            </view>
          </view>

          <template v-else>
            <p
              :class="[
                'answer-title',
                { success: isAnswerSuccess },
                { error: props.type === JPopupNoticeTypeEnum.answerError },
              ]"
            >
              <view v-if="showAnswerUserInfo" class="userinfo">
                <text>{{ answerTimeText }} {{ userName }}</text>
                <p>{{ userIdText }}</p>
              </view>
              <text>{{ noticeMap[props.type].title }}</text>
            </p>
            <p :class="['answer-content', { success: isAnswerSuccess }]">
              {{ props.content || noticeMap[props.type].content }}
            </p>
            <p class="answer-content">
              {{ props.subContent || noticeMap[props.type].subContent }}
            </p>
            <slot name="extra-content" />
          </template>
        </view>

        <view class="btn-wrapper">
          <slot name="btn" />
        </view>

        <view v-if="props.isCanClose" :class="['close-btn', { 'normal-close-btn': isNormalNoticeMode }]">
          <image :src="CloseIconSrc" class="close-btn-img" mode="aspectFit" @click="closePopup" />
        </view>
      </view>
    </van-popup>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import dayjs from 'dayjs'
import BlockIconSrc from '@/static/images/popup/block.png'
import CloseIconSrc from '@/static/images/popup/closeBtn.png'
import ConfirmIconSrc from '@/static/images/popup/confirm.png'
import ExpireIconSrc from '@/static/images/popup/expire.png'
import LaughIconSrc from '@/static/images/popup/laugh.png'
import NoAuthIconSrc from '@/static/images/popup/noAuth.png'
import SuccessIconSrc from '@/static/images/popup/success.png'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { JPopupNoticeTypeEnum } from '@/subPackages/JTLive/components/popup/JPopupNotice/type'

type PopupNoticeProps = {
  show: boolean
  type: JPopupNoticeTypeEnum
  isCanClose: boolean
  title: string
  content: string
  subContent: string
  timestamp?: number
}

const props = withDefaults(defineProps<PopupNoticeProps>(), {
  show: false,
  type: JPopupNoticeTypeEnum.block,
  isCanClose: false,
  title: '',
  content: '',
  subContent: '',
  timestamp: 0,
})

const emits = defineEmits<{
  (e: 'update:show', value: boolean): void
}>()

const userStore = useUserStoreWithoutSetup()

const noticeMap: Record<
  JPopupNoticeTypeEnum,
  {
    title: string
    content: string
    subContent: string
  }
> = {
  [JPopupNoticeTypeEnum.rejected]: {
    title: '您的申请被拒绝了',
    content: '请您联系管理员询问拒绝理由',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.confirming]: {
    title: '正在查看用户授权信息',
    content: '请您耐心等待',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.confirmed]: {
    title: '您的申请已通过',
    content: '',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.block]: {
    title: '您已被关进小黑屋',
    content: '请联系后台解除限制!',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.noAuth]: {
    title: '您当前无权访问此页面哦',
    content: '请您联系客服解除限制!',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.expired]: {
    title: '已结束',
    content: '请查看客服最新发布!',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.notMember]: {
    title: '您当前无权访问此页面哦',
    content: '请您联系客服申请!',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.courseNotStreaming]: {
    title: '当前还没开始哦',
    content: '请联系客服确认!',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.groupMgrDeleted]: {
    title: '已下架',
    content: '请联系客服!',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.notConfirm]: {
    title: '您当前无权访问此页面哦',
    content: '',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.answerSuccess]: {
    title: '恭喜考核正确',
    content: '',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.answerSuccessNoHB]: {
    title: '恭喜考核正确',
    content: '感谢观看',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.answerError]: {
    title: '差一点就成功了',
    content: '继续加油！',
    subContent: '争取下次成功考核',
  },
  [JPopupNoticeTypeEnum.alreadyGetHBToday]: {
    title: '恭喜考核正确',
    content: '感谢观看',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.laugh]: {
    title: '',
    content: '',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.warming]: {
    title: '',
    content: '',
    subContent: '',
  },
  [JPopupNoticeTypeEnum.primary]: {
    title: '',
    content: '',
    subContent: '',
  },
}

const userName = computed(() => userStore.userInfo?.name || '')
const userAvatar = computed(() => userStore.userInfo?.avatarImg || '')
const userIdText = computed(() => String(userStore.userInfo?.number || userStore.userInfo?.id || ''))
const currentTimeText = computed(() => dayjs().format('YYYY-MM-DD HH:mm'))
const answerTimeText = computed(() => dayjs(props.timestamp || undefined).format('YYYY-MM-DD HH:mm'))

const iconSrc = computed(() => {
  switch (props.type) {
    case JPopupNoticeTypeEnum.block:
    case JPopupNoticeTypeEnum.rejected:
    case JPopupNoticeTypeEnum.groupMgrDeleted:
      return BlockIconSrc
    case JPopupNoticeTypeEnum.confirmed:
      return SuccessIconSrc
    case JPopupNoticeTypeEnum.laugh:
      return LaughIconSrc
    case JPopupNoticeTypeEnum.confirming:
      return ConfirmIconSrc
    case JPopupNoticeTypeEnum.noAuth:
    case JPopupNoticeTypeEnum.notMember:
    case JPopupNoticeTypeEnum.courseNotStreaming:
    case JPopupNoticeTypeEnum.notConfirm:
      return NoAuthIconSrc
    case JPopupNoticeTypeEnum.expired:
      return ExpireIconSrc
    default:
      return ''
  }
})

const isNormalNoticeMode = computed(() => {
  return ![
    JPopupNoticeTypeEnum.answerSuccessNoHB,
    JPopupNoticeTypeEnum.answerSuccess,
    JPopupNoticeTypeEnum.answerError,
    JPopupNoticeTypeEnum.alreadyGetHBToday,
  ].includes(props.type)
})

const isAnswerSuccess = computed(() => {
  return [
    JPopupNoticeTypeEnum.answerSuccess,
    JPopupNoticeTypeEnum.answerSuccessNoHB,
    JPopupNoticeTypeEnum.alreadyGetHBToday,
  ].includes(props.type)
})

const showAnswerUserInfo = computed(() => {
  return isAnswerSuccess.value
})

function closePopup() {
  emits('update:show', false)
}
</script>

<style scoped lang="less">
.bg {
  background-size: 100% 100%;
}

.normalBg {
  background-image: url("@/static/images/popup/normalBg.png") !important;
}

.answerSuccessBg {
  background-image: url("@/static/images/popup/answerCorrectBg.png") !important;
}

.hbAlreadyGetBg {
  background-image: url("@/static/images/popup/hbAlreadyGetBg.png") !important;
}

.answerErrorBg {
  background-image: url("@/static/images/popup/answerErrorBg.png") !important;
}

.icon-wrapper {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  box-sizing: border-box;
  padding: 16px;
  height: 100%;

  &.normalNotice {
    top: -60px;
    left: 50%;
    height: calc(100% + 60px);
    transform: translateX(-50%);
    text-align: center;

    .img {
      width: 300rpx;
      height: 380rpx;
    }
  }

  .normal-title {
    color: #333333;
    font-size: 22px;
    font-weight: 600;
    line-height: 26px;
    margin-bottom: 12px;
  }

  .normal-content {
    color: #666666;
    font-size: 16px;
    line-height: 24px;
    white-space: pre-wrap;
  }

  .userinfo {
    color: #666;
    font-size: 14px;
    font-weight: 400;
    margin-bottom: 5px;
    line-height: 18px;
  }

  .answer-title {
    margin: 10px 0 15px;
    font-size: 26px;
    font-weight: 600;

    &.success {
      color: #003887;
    }

    &.error {
      color: #FF4747;
    }
  }

  .answer-content {
    color: #666666;
    margin-bottom: 10px;
    font-size: 17px;

    &.success {
      color: #1677FF;
    }
  }
}

.normal-notice-wrapper {
  .userinfo-card {
    position: absolute;
    background-color: #fff;
    border-radius: 40px;
    display: flex;
    align-items: center;
    padding: 12px;
    width: calc(100% - 32px);
    left: 0;
    bottom: calc(-40px - 24px - 24px);

    &::before {
      content: '';
      position: absolute;
      width: 0;
      height: 0;
      border-left: 15px solid transparent;
      border-right: 15px solid transparent;
      border-bottom: 8px solid #fff;
      top: -8px;
      left: 50%;
      transform: translateX(-50%);
    }

    .userinfoAvatar {
      border-radius: 50%;
      height: 45px;
      width: 45px;
      margin-right: 8px;
    }

    .content-wrapper {
      text-align: left;
      display: flex;
      flex-wrap: wrap;
      flex-direction: column;
      height: 100%;
      justify-content: space-between;

      .user-name {
        font-size: 15px;
        color: #333333;
        line-height: 20px;
        width: 100%;
      }

      .user-desc {
        color: #666666;
        font-size: 12px;
        line-height: 14px;
        width: 100%;
      }
    }
  }
}

.close-btn {
  width: 40px;
  height: 40px;
  position: absolute;
  bottom: -60px;
  left: 50%;
  transform: translateX(-50%);

  .close-btn-img {
    width: 100%;
    height: 100%;
  }
}

.close-btn.normal-close-btn {
  bottom: -140px;
}

.btn-wrapper {
  position: absolute;
  width: 100%;
  bottom: 16px;
  left: 0;
  padding: 0 16px;
  box-sizing: border-box;
}
</style>
