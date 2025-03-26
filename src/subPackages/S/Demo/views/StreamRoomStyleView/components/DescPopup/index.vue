<template>
    <view>
        <van-popup
            :show="props.show"
            round
            position="bottom"
            custom-style="height:90%;width:100%"
            @close="(val)=>emits('update:show',false)"
        >
        <view class="exam-title-wrapper">
            <view class="boder long left"></view>
            <view class="boder short left"></view>
            <p>{{props.courseDetail.questionList.length?'课程介绍':props.courseDetail.shareName}}</p>
            <view class="boder short right"></view>
            <view class="boder long right"></view>
            </view>
            <view style="padding:12px;">
                <CourseDescWrapper
                    style="height: auto;"
                    :desc='props.courseDetail.shareDesc'
                />
            </view>
            
        </van-popup>
    </view>
</template>
<script setup lang="ts">
import type { CourseDetail } from "@/hooks/S/useExamDeatil";
import CourseDescWrapper from "@/subPackages/S/Demo/components/CourseDescWrapper/index.vue"

 interface DescPopupProps{
    show:boolean,
    courseDetail:CourseDetail,
 }

 interface DescPopupEmits{
   (e:'update:show',val:boolean):void,
 }
 const props = defineProps<DescPopupProps>()
 const emits = defineEmits<DescPopupEmits>()

</script>
<style scoped lang="less">



.exam-title-wrapper{
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px 0px;
    .boder{
        &.long{
            height: 14px;
        }
        &.short{
            height:12px
        }
        &.left{
            margin-right: 5px;
        }
        &.right{
            margin-left: 5px;
        }
        width: 4px;
        background: #FF4D00;
        border-radius: 2px 2px 2px 2px;
    }
    p{
        font-size: 18px;
        color: #333333;
        line-height: 19px;
        font-weight: 600;
    }
}

</style>