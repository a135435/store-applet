<template>
    <CourseComments
     v-if="props.examRoomConfig.roomStyle == RoomStyleEnum.course"
     :commentList="commentsPoolReactive.list"
        @sendCourseComment="handleCommentSend"
        :disabled="isUserBlockedRef || props.courseDetail.isNotReady"
        :maxLength="props.examRoomConfig.commentMaxLength"
        :disabledPlaceholder="props.courseDetail.isNotReady?'课程尚未开始...':''"
     
     
     ></CourseComments>
    <StreamRoomComments v-else
    
    
    :commentList="commentsPoolReactive.list"
        @sendCourseComment="handleCommentSend"
        :disabled="isUserBlockedRef || props.courseDetail.isNotReady"
        :maxLength="props.examRoomConfig.commentMaxLength"
        :disabledPlaceholder="props.courseDetail.isNotReady?'课程尚未开始...':''"></StreamRoomComments>
   
</template>
<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
import { RoomStyleEnum } from '../../type';
import type { CourseDetail, ExamRoomConfig } from '../../../../../hooks/S/useExamDeatil';
import { CommentTypeEnum, getCourseComment, getCurrentCommentsSize, sendCourseComment,type GetCommentResponseItem, type SendCommentParams } from '@/services/api/S/comments';
import dayjs from 'dayjs';
import StreamRoomComments from "./components/StreamRoomComments/index.vue"
import CourseComments from "./components/CourseComments/index.vue"
import { useUserStore } from '@/stores/S/user';
import { useMessages } from '@/hooks/S/useMessage';
import { reactive } from 'vue';
import {useComment} from "./hooks/useComment"
export type CommentProps={
    commentList:Array<GetCommentResponseItem>
    disabled:boolean,
    maxLength:number,
    disabledPlaceholder?:string
}
export type CommentEmits={
    (e:'sendCourseComment',value:{ type:CommentTypeEnum, id?:string,comment?:string}):void
}
type CourseCommentWrapperProps={
    examRoomConfig:ExamRoomConfig,
    courseDetail:CourseDetail
}
const props = withDefaults(defineProps<CourseCommentWrapperProps>(),{
    roomStyle:RoomStyleEnum.course,
    courseDetail:()=>({})
})


const {isUserBlockedRef,commentsPoolReactive,handleCommentSend} = useComment()


console.log(CommentTypeEnum.block);
</script>