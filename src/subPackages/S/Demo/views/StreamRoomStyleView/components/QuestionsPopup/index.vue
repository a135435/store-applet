<template>
    <view>
        <van-popup
            :show="props.show"
            round
            position="bottom"
            custom-style="height:90%;width:100%"
            @close="()=>emits('update:show',false)"
        >
        <view class="exam-title-wrapper">
            <view class="boder long left"></view><view class="boder short left"></view><p></p><view class="boder short right"></view><view class="boder long right"></view>
        </view>
        <view class="question-wrapper">
            <view 
                id="exam-question-wrapper"
                class="question-list"
                :style="{
                    height:`calc(100% - ${footerHeightRef}px)`
                }"
            >
                <CourseQuestionsWrapper
                    :questionList='props.courseDetail.questionList'
                    :value="props.value"
                    :examMode="props.examMode"
                    :disabled="props.disabled"
                    @update:value="(value)=>emits('update:value',value)"
                />
            </view>
           
            <view class='footer' ref="btnSlotDomRef">
                <slot></slot>
            </view>
            
        </view>
        </van-popup>
    </view>
</template>
<script setup lang="ts">
import type { CourseDetail } from "@/hooks/S/useExamDeatil";
import CourseQuestionsWrapper from "@/subPackages/S/Demo/components/CourseQuestionsWrapper/index.vue"
import { ref } from "vue";
import { nextTick } from "vue";
import { watch } from "vue";

 interface QuestionsPopupProps{
    show:boolean,
    value:Record<string,string>,
    courseDetail:CourseDetail,
    examMode?:boolean,
    disabled?:boolean,
 }

 interface QuestionsPopupEmits{
   (e:'update:show',val:boolean):void,
   (e:'update:value',val:Record<string,string>):void
 }
 const props = defineProps<QuestionsPopupProps>()
 const emits = defineEmits<QuestionsPopupEmits>()
 const footerHeightRef = ref(60)
const btnSlotDomRef = ref(null)
// watch(()=>props.show,(newVal)=>{
//     if(newVal){
//         nextTick(()=>{
//             footerHeightRef.value = btnSlotDomRef.value.offsetHeight;
//         })
//     }
// })
// const questionWrapperInnerHeightRef = `600px`
// nextTick(()=>{
//     if(btnSlotDomRef.value){
//         questionWrapperInnerHeightRef = `calc(100% - ${btnSlotDomRef.value.offsetHeight})`
//     }
    
// })

</script>
<style scoped lang="less">



.exam-title-wrapper{
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px 0px;
    height: 43px;
    box-sizing: border-box;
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
.question-wrapper{
    height:calc(100% - 43px);
    width: 100%;
    // padding:0px 12px 12px 12px;
    box-sizing: border-box;
    // overflow: auto;
    .question-list{
        width: 100%;
        overflow: auto;
    }
    .footer{
        width: 100%;
    }
}
</style>