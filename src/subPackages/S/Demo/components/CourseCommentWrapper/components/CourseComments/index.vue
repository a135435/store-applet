<template>
  <view class="course-comments-wrapper" id="course-style-comments">
    <scroll-view v-if="props.commentList.length" class="comment-list-scroll" enhanced :show-scrollbar="false" scroll-y
      :style="{ height: scrollHeightComputed }" :scroll-top="scrollTop" @scroll="onScroll">
      <view class="comment-list-inner" ref="commentListDomRef">
        <view v-for="comment, index in props.commentList" :key="comment.id" :class="[
          'new-comment-item',
          { 'mine': comment.memberId == userStore.userInfo.id }
        ]">
          <view class="comment-wrapper">

            <image class='avatar'
              :src="comment.img && comment.img != '0' ? changeWXAvatarUrl(comment.img) : AvatarImgSrc" alt="" />
            <view class="content-wrapper">
              <view class="userInfo">
                <span
                  v-if="comment.groupMgrId == CommentUserEnum.Streamer || comment.groupMgrId == CommentUserEnum.StreamMgr"
                  :class="[
                    'label',
                    { 'streamer': comment.groupMgrId == CommentUserEnum.Streamer },
                    { 'streamMgr': comment.groupMgrId == CommentUserEnum.StreamMgr }
                  ]">
                  {{ comment.groupMgrId == CommentUserEnum.Streamer ? '主播' : '管理员' }}
                </span>
                <span :class="[
                  'nick-name',
                ]">
                  {{ comment.nickName }}
                </span>
              </view>
              <view class="comment-content-wrapper"
                :class="[{ 'mine-comment': comment.memberId == userStore.userInfo.id }]">
                <view class="content"> {{ comment.comment }}</view>

                <view v-if='
                  (courseDetailReactive.playType == 0) &&
                  ((userStore.userInfo.type == RoleTypeEnum.Dealer && comment.memberId !== userStore.userInfo.id && comment.groupMgrId != CommentUserEnum.Streamer && comment.groupMgrId != CommentUserEnum.StreamMgr) ||
                    (userStore.userInfo.type == RoleTypeEnum.Admin && comment.memberId != userStore.userInfo.id && comment.groupMgrId == userStore.userInfo.id))
                ' class="opt">
                  <image style='width:20px;height:20px;' :src="DeleteIconSrc" alt=""
                    @click="() => optHandler(comment)" />
                </view>
              </view>
              <view class="atInfo" v-if="comment.atReceiver && comment.atContent">
                <span>{{ comment.atReceiver + "：" }}</span>{{ comment.atContent || '测试测试测试测试测试测试测试测试测试测试' }}
              </view>
            </view>
          </view>

        </view>
      </view>
    </scroll-view>
    <view v-else class="comment-list-empty" :style="{ height: scrollHeightComputed }">
      <van-empty style='width:100%;height:100%' :image-size="['109px', '105px']" description="暂无精选评论，快来发表吧"
        :image="EmptyCourse" />
    </view>
    <view class="comment-input-area" id="comment-input-area">
      <CourseCommentInput :disabled='props.disabled' :max-length="props.maxLength"
        @sendCourseComment="(value) => emits('sendCourseComment', { type: CommentTypeEnum.comment, comment: value })"
        :disabledPlaceholder="props.disabledPlaceholder" />
    </view>
    <van-action-sheet teleport="#course-wrapper" v-model:show="actionSheetShowRef" :actions="actions" @select="onSelect"
      cancel-text="取消" @cancel="cancelHandler" />
  </view>
</template>
<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import type { CommentProps, CommentEmits } from "../../index.vue"
import { CommentTypeEnum, CommentUserEnum, type GetCommentResponseItem } from "@/services/api/S/comments";
import CourseCommentInput from "../CourseCommentInput/index.vue"
import EmptyCourse from "@/static/images/empty/no_comment.png"
import DeleteIconSrc from "@/static/images/stream/deleted.png"
import { useUserStore } from "@/stores/S/user";
import AvatarImgSrc from "@/static/images/user/defaultAvatar.jpg"
import { changeWXAvatarUrl } from "@/utils/S/http/urlUtils"
import { formatTimeToCommentDisplay } from "@/utils/S/dateUtils";
import { RoleTypeEnum } from "@/enum/S/role";
import { useExamDetail } from "@/hooks/S/useExamDeatil";
import { isArray } from "@/utils/isUtils";
const props = defineProps<{
  commentList: Array<GetCommentResponseItem>
  disabled: boolean
  maxLength: number
  disabledPlaceholder?: string
  contentHeight?: number
}>()
const emits = defineEmits()
const { courseDetailReactive } = useExamDetail()
const userStore = useUserStore()
const actionSheetShowRef = ref(false)
const commentListDomRef = ref(null)
const scrollTop = ref(0)
const oldScrollTop = ref(0)

const inputAreaHeight = 60 // 输入框区域大约高度(px)

const scrollHeightComputed = computed(() => {
  if (props.contentHeight > 0) {
    return `${props.contentHeight - inputAreaHeight}px`
  }
  return '100%'
})

function onScroll(e) {
  oldScrollTop.value = e.detail.scrollTop
}
const actions = [
  { name: '删除当条评论', value: CommentTypeEnum.delete },
  { name: '禁言该用户', value: CommentTypeEnum.block },
  { name: '删除并禁言', value: CommentTypeEnum.deleteAndBlock },
];
let _tempCommentInfo: GetCommentResponseItem
function onSelect(e) {
  actionSheetShowRef.value = false;
  emits('sendCourseComment', {
    type: e.detail.value,
    id: _tempCommentInfo.id,
  })
}
function optHandler(comment: GetCommentResponseItem) {
  actionSheetShowRef.value = true
  _tempCommentInfo = comment
}
function cancelHandler() {
  actionSheetShowRef.value = false;
  _tempCommentInfo = undefined
}

watch(() => props.commentList, (newVal) => {
  if (isArray(newVal) && newVal.length) {
    nextTick(() => {
      scrollTop.value = oldScrollTop.value + 1
      nextTick(() => {
        scrollTop.value = 99999
      })
    })
  }
}, { immediate: true, deep: true })

</script>
<style scoped lang="less">
&::-webkit-scrollbar {
  height: 0 !important;
  display: none !important;
}

.course-comments-wrapper {
  height: 100%;
  background: #ffffff;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  &::-webkit-scrollbar {
    height: 0 !important;
    display: none !important;
  }
}

.comment-list-scroll {
  height: 100%;
  overflow: hidden;
}

.comment-list-inner {
  padding: 12px 12px 0px;
  box-sizing: border-box;
}

.comment-list-empty {
  width: 100%;
}

.comment-input-area {
  background: #ffffff;
  position: fixed;
  left: 0;
  bottom: env(safe-area-inset-bottom);
  width: 100%;
  box-sizing: border-box;
  padding: 18rpx 30rpx;
  border-top: 1rpx solid #EEEEEE;
}



.label {
  border-radius: 6px;
  color: #fff;
  padding: 2px 4px;
  font-size: 10px;
  line-height: 12px;

  &.streamer {
    background: linear-gradient(106deg, #FFA98A 0%, #FF4747 80%);
  }

  &.streamMgr {
    background-color: #4051FF;
  }
}

.new-comment-item {
  display: flex;
  width: 100%;
  margin-bottom: 24rpx;

  .comment-wrapper {
    color: #666666;
    font-size: 16px;
    line-height: 24px;
    word-break: break-all;
    position: relative;
    display: inline-flex;
    width: 100%;

    .avatar {
      width: 68rpx;
      height: 68rpx;
      overflow: hidden;
      border-radius: 50%;
    }

    .content-wrapper {
      margin-left: 8px;
      max-width: calc(80% - 35px);

      .userInfo {
        display: flex;
        align-items: center;
        margin-bottom: 5px;

        .nick-name {
          padding-right: 0px;
          font-weight: 400;
          font-size: 24rpx;
          color: #999999;
        }
      }

    }

    .comment-content-wrapper {
      position: relative;
      border-radius: 2px;
      background: #F8F8F8;
      padding: 8rpx 16rpx;
      font-weight: 400;
      font-size: 28rpx;
      line-height: 48rpx;
      color: #333333;
      border-radius: 16rpx;
    }

    .mine-comment {
      background: #FFA600;
      color: #FFFFFF;
    }

    .atInfo {
      margin-bottom: 4px;
      margin-top: 4px;
      font-size: 14px;
      background-color: #d4d1d1;
      color: #333;
      display: inline-block;
      padding: 0px 6px;
      border-radius: 6px;
    }

    .opt {
      position: absolute;
      top: -7px;
      right: -7px;
      width: 20px;
      height: 20px;

      img {
        width: 100%;
        height: 100%;
      }
    }
  }

  &.mine {
    flex-direction: row-reverse;

    .comment-wrapper {
      flex-direction: row-reverse;
    }

    .userInfo {
      flex-direction: row-reverse;
    }

    .content-wrapper {
      margin-right: 8px;
    }

    .opt {
      left: -7px;
      right: unset;
    }
  }
}
</style>