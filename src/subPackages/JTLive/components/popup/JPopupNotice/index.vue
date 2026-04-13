<!--
 * @module components/popup/JPopupNotice
 * @description 通用通知弹窗组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 直播间通用通知弹窗组件，支持多种通知类型的统一展示：
 * 1. 权限通知：无权访问、小黑屋、审核状态等
 * 2. 答题结果：答题正确/错误、红包领取状态
 * 3. 课程状态：未开始、已结束、已下架等
 *
 * @features
 * - 双模式展示：普通通知模式（图标+标题+内容+用户卡片）和答题结果模式（标题+内容+子标题）
 * - 类型映射：Notice_Map 定义各类型的默认文案
 * - 动态图标：根据通知类型自动切换图标
 * - 动态背景：答题正确/错误/已领取使用不同背景图
 * - 用户信息：普通模式显示用户头像、名称、ID、时间
 * - 答题信息：答题模式显示答题时间、用户信息
 * - 关闭按钮：可选显示关闭按钮
 * - 插槽支持：默认插槽、extra-content插槽、btn插槽
 *
 * @props
 * - show: 是否显示弹窗
 * - type: 通知类型（JPopupNoticeTypeEnum）
 * - isCanClose: 是否显示关闭按钮
 * - title: 自定义标题（覆盖默认）
 * - content: 自定义内容（覆盖默认）
 * - subContent: 自定义子标题
 * - timestamp: 答题时间戳（答题模式）
 *
 * @types
 * - rejected: 申请被拒绝
 * - confirming: 正在审核
 * - confirmed: 申请已通过
 * - block: 关进小黑屋
 * - noAuth: 无权访问
 * - notConfirm: 未确认
 * - notMember: 不是会员
 * - expired: 已结束
 * - answerSuccess: 答题正确（有红包）
 * - answerSuccessNoHB: 答题正确（无红包）
 * - answerError: 答题错误
 * - courseNotStreaming: 课程未开始
 * - groupMgrDeleted: 已下架
 * - alreadyGetHBToday: 今日已领取红包
 * - primary: 默认类型
 -->
<template>
  <view>
    <van-popup
      :show="props.show"
      round
      :close-on-click-overlay="false"
      :root-portal="true"
      custom-style="background-color: transparent; max-height: 90vh;"
    >
      <view class="notice-container">
        <view
          :class="[
            'notice-bg',
            {'normalBg': isNoramlNoticeMode},
            {'answerSuccessBg': props.type === JPopupNoticeTypeEnum.answerSuccess},
            {'answerErrorBg': props.type === JPopupNoticeTypeEnum.answerError},
            {'hbAlreadyGetBg': props.type === JPopupNoticeTypeEnum.alreadyGetHBToday || props.type === JPopupNoticeTypeEnum.answerSuccessNoHB},
          ]"
        >
          <!-- 普通通知模式 -->
          <view v-if="isNoramlNoticeMode" class="normal-notice">
            <view class="normal-notice__icon">
              <image class="icon-img" :src="iconSrc" mode="aspectFit" />
            </view>
            <view class="normal-notice__body">
              <p class="normal-notice__title">{{ props.title || Notice_Map[props.type].title }}</p>
              <text class="normal-notice__content">{{ props.content || Notice_Map[props.type].content }}</text>
              <slot></slot>
            </view>
            <view class="normal-notice__card">
              <image class="card-avatar" :src="userStore.userInfo.avatarImg" mode="aspectFill" />
              <view class="card-info">
                <van-text-ellipsis class="card-name" :content="userStore.userInfo.name" />
                <view class="card-desc">
                  <text>ID:{{ userStore.userInfo.number || userStore.userInfo.id }}</text>
                  <text class="card-time">{{ dayjs().format('YYYY-MM-DD HH:mm') }}</text>
                </view>
              </view>
            </view>
          </view>

          <!-- 答题结果模式 -->
          <view v-else class="answer-notice">
            <view v-if="showAnswerUserInfo" class="answer-notice__userinfo">
              <text>{{ dayjs(props.timestamp).format('YYYY-MM-DD HH:mm') }} {{ userStore.userInfo.name }}</text>
              <text>{{ userStore.userInfo.id }}</text>
            </view>
            <p
              :class="[
                'answer-notice__title',
                {'answer-notice__title--success': isAnswerSuccess},
                {'answer-notice__title--error': props.type === JPopupNoticeTypeEnum.answerError}
              ]"
            >
              {{ Notice_Map[props.type].title }}
            </p>
            <p
              :class="[
                'answer-notice__content',
                {'answer-notice__content--success': isAnswerSuccess}
              ]"
            >
              {{ props.content || Notice_Map[props.type].content }}
            </p>
            <p class="answer-notice__sub">{{ props.subContent || Notice_Map[props.type].subContent }}</p>
            <slot name="extra-content"></slot>
          </view>

          <!-- 底部按钮 -->
          <view class="notice-footer">
            <slot name="btn"></slot>
          </view>
        </view>

        <!-- 关闭按钮 -->
        <view v-if="props.isCanClose" class="notice-close" @click="closePopup">
          <image class="notice-close__icon" :src="CloseIconSrc" mode="aspectFit" />
        </view>
      </view>
    </van-popup>
  </view>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import BlockIconSrc from "@/static/images/popup/block.png"
import ConfirmIconSrc from "@/static/images/popup/confirm.png"
import NoAuthIconSrc from "@/static/images/popup/noAuth.png"
import ExpireIconSrc from "@/static/images/popup/expire.png"
import CloseIconSrc from "@/static/images/popup/closeBtn.png"
import SuccessIconSrc from "@/static/images/popup/success.png"
import LaughIconSrc from '@/static/images/popup/laugh.png'
import {JPopupNoticeTypeEnum} from "./type"
import dayjs from 'dayjs';
import { useUserStore } from '@/stores/S/user';
const userStore= useUserStore()
type JPopupNoticeProps = {
    show: boolean,
    type:JPopupNoticeTypeEnum,
    isCanClose:boolean,
    title:string,
    content:string,
    subContent:string,
    timestamp?:number
}

const props = withDefaults(
    defineProps<JPopupNoticeProps>(),
    {
        show: false,
        type:JPopupNoticeTypeEnum.block,
        isCanClose:false,
        title:'',
        content:'',
        subContent:'',
    }
)

const emits = defineEmits<{
    (e:'update:show',value:boolean):void
}>()


const Notice_Map:Record<JPopupNoticeTypeEnum,{
    title:string,
    content:string,
    subContent:string,
}> = {
    [JPopupNoticeTypeEnum.rejected]:{
        title:'您的申请被拒绝了',
        content:`请您联系管理员询问拒绝理由`,
        subContent:''
    },
    [JPopupNoticeTypeEnum.confirming]:{
        title:'正在查看用户授权信息',
        content:`请您耐心等待`,
        subContent:''
    },
    [JPopupNoticeTypeEnum.confirmed]:{
        title:`您的申请已通过`,
        content:'',
        subContent:''
    },
    [JPopupNoticeTypeEnum.block]:{
        title:'您已被关进小黑屋',
        content:`请联系后台解除限制!`,
        subContent:''
    },
    [JPopupNoticeTypeEnum.noAuth]:{
        title:'您当前无权访问此页面哦',
        content:`请您联系客服解除限制!`,
        subContent:''
    },
    [JPopupNoticeTypeEnum.notConfirm]:{
        title:'您当前无权访问此页面哦',
        content:``,
        subContent:''
    },
    [JPopupNoticeTypeEnum.notMember]:{
        title:'您当前无权访问此页面哦',
        content:`请您联系客服申请!`,
        subContent:''
    },
    [JPopupNoticeTypeEnum.expired]:{
        title:'已结束',
        content:'请查看客服最新发布!',
        subContent:''
    },
    [JPopupNoticeTypeEnum.answerSuccess]:{
        title:'恭喜考核正确',
        content:'',
        subContent:''
    },
    [JPopupNoticeTypeEnum.answerSuccessNoHB]:{
        title:'恭喜考核正确',
        content:'感谢观看',
        subContent:''
    },
    [JPopupNoticeTypeEnum.answerError]:{
        title:'差一点就成功了',
        content:'继续加油！',
        subContent:'争取下次成功考核'
    },
    [JPopupNoticeTypeEnum.courseNotStreaming]:{
        title:'当前还没开始哦',
        content:'请联系客服确认!',
        subContent:''
    },
    [JPopupNoticeTypeEnum.groupMgrDeleted]:{
        title:'已下架',
        content:'请联系客服!',
        subContent:''
    },
    [JPopupNoticeTypeEnum.alreadyGetHBToday]:{
        title:'恭喜考核正确',
        content:'感谢观看',
        subContent:''
    },
    [JPopupNoticeTypeEnum.primary]:{
        title:'',
        content:'',
        subContent:''
    },
}

const iconSrc = computed(()=>{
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

const isNoramlNoticeMode = computed(()=>{
    if(props.type === JPopupNoticeTypeEnum.answerSuccessNoHB || props.type === JPopupNoticeTypeEnum.answerSuccess || props.type === JPopupNoticeTypeEnum.error || props.type === JPopupNoticeTypeEnum.alreadyGetHBToday){
        return false
    }
    else return true
})

const isAnswerSuccess = computed(() => {
  return [
    JPopupNoticeTypeEnum.answerSuccess,
    JPopupNoticeTypeEnum.alreadyGetHBToday,
    JPopupNoticeTypeEnum.answerSuccessNoHB,
  ].includes(props.type)
})

const showAnswerUserInfo = computed(() => {
  return [
    JPopupNoticeTypeEnum.answerSuccess,
    JPopupNoticeTypeEnum.alreadyGetHBToday,
    JPopupNoticeTypeEnum.answerSuccessNoHB,
  ].includes(props.type)
})

function closePopup(){
    emits('update:show',false)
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
  min-height: 320rpx;
  max-height: 80vh;
  border-radius: 24rpx;
  background-size: 100% 100%;
  background-color: #fff;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  &.normalBg {
    background-image: url('@/static/images/popup/normalBg.png');
  }

  &.answerSuccessBg {
    background-image: url('@/static/images/popup/answerCorrectBg.png');
  }

  &.answerErrorBg {
    background-image: url('@/static/images/popup/answerErrorBg.png');
  }

  &.hbAlreadyGetBg {
    background-image: url('@/static/images/popup/hbAlreadyGetBg.png');
  }
}

// 普通通知模式
.normal-notice {
  padding: 48rpx 32rpx;
  display: flex;
  flex-direction: column;
  align-items: center;

  &__icon {
    width: 200rpx;
    height: 200rpx;
    margin-bottom: 24rpx;

    .icon-img {
      width: 100%;
      height: 100%;
    }
  }

  &__body {
    text-align: center;
    margin-bottom: 32rpx;
  }

  &__title {
    color: #333;
    font-size: 44rpx;
    font-weight: 600;
    line-height: 52rpx;
    margin-bottom: 16rpx;
  }

  &__content {
    color: #666;
    font-size: 32rpx;
    line-height: 48rpx;
    white-space: pre-wrap;
  }

  &__card {
    width: 100%;
    background: #fff;
    border-radius: 48rpx;
    padding: 24rpx;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.08);

    .card-avatar {
      width: 80rpx;
      height: 80rpx;
      border-radius: 50%;
      margin-right: 16rpx;
    }

    .card-info {
      flex: 1;
      min-width: 0;
    }

    .card-name {
      font-size: 28rpx;
      color: #333;
      line-height: 40rpx;
    }

    .card-desc {
      display: flex;
      align-items: center;
      gap: 16rpx;
      font-size: 24rpx;
      color: #666;
      line-height: 32rpx;
    }

    .card-time {
      color: #999;
    }
  }
}

// 答题结果模式
.answer-notice {
  padding: 48rpx 32rpx;
  text-align: center;

  &__userinfo {
    color: #666;
    font-size: 28rpx;
    line-height: 36rpx;
    margin-bottom: 16rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4rpx;
  }

  &__title {
    font-size: 52rpx;
    font-weight: 600;
    line-height: 64rpx;
    margin-bottom: 24rpx;

    &--success {
      color: #003887;
    }

    &--error {
      color: #ff4747;
    }
  }

  &__content {
    font-size: 34rpx;
    color: #666;
    line-height: 48rpx;
    margin-bottom: 16rpx;

    &--success {
      color: #1677ff;
    }
  }

  &__sub {
    font-size: 28rpx;
    color: #999;
    line-height: 40rpx;
  }
}

// 底部按钮
.notice-footer {
  padding: 24rpx 32rpx;
  padding-bottom: calc(24rpx + env(safe-area-inset-bottom));
}

// 关闭按钮
.notice-close {
  margin-top: 32rpx;
  width: 80rpx;
  height: 80rpx;
  display: flex;
  align-items: center;
  justify-content: center;

  &__icon {
    width: 64rpx;
    height: 64rpx;
  }
}
</style>
