<template>
     <view id="course-wrapper" :style="{
        height:isFullScreenRef?'100%':'100%',
        width:isFullScreenRef?'100%':'100%',
        overflow:isFullScreenRef?'hidden':'auto',
     }">
        <JCoursePanel 
            ref="JCoursePanelRef"
            v-model:value="answerValueRef"
            @playEventChange="handlePlayStatusChange"
            @toShowPopupFeedback="emits('toShowPopupFeedback')"
            :disabled="props.isNoAuthComputed || props.isCommitLoadingRef"
            :useVideoProcessCache="true"
            :examMode="examRoomConfigReactive.roleType == RoleTypeEnum.Member ?true :false"
        >
            <template v-slot:courseExtra="{slotStyle}" v-if='examRoomConfigReactive.roleType == RoleTypeEnum.Member' >
                <view  class="btn-wrapper" ref="btnWrapperDomRef" :style="slotStyle">
                    <p 
                        class="btn-notice" 
                        v-if="!props.examAnswerStatus.isAlreadyAnswer && !props.examAnswerStatus.isCanAnswer && !isNoAuthComputed"
                    >
                        <!-- 需完整观看视频才可答题 -->
                    </p>
                    <view class="footer-btn-wrapper">
                        <!-- <view class="opt-icon" @click="refreshPageDialog">
                            <img :src="RefreshIconSrc" alt="">
                        </view> -->
                       
                            <van-button 
                                block
                                style="width:100%"
                                round 
                                color="#4051FF" 
                                :disabled="!(examAnswerStatus.isCanAnswer && !examAnswerStatus.isAlreadyAnswer) || isNoAuthComputed || courseDetailReactive.isCourseEnd" 
                                @click="answerSubmit" 
                                :loading="isCommitLoadingRef"
                            >
                                <view class="footer-btn">
                                    <span>{{props.answerBtnTextComputed}}</span>
                                </view>
                            </van-button>
                       
                    </view>
                </view>
            </template>
        </JCoursePanel>
    </view>
    <!-- <teleport to="body">
    <view @click="goToBottom" class="goToBottomBtn">
        <van-icon name="arrow-down" />
    </view>
</teleport> -->

</template>
<script setup lang="ts">
import {  onBeforeMount, onMounted, ref } from "vue";
import { useExamDetail } from "@/hooks/S/useExamDeatil"
import type { ExamAnswerStatus } from "../../hooks/useExamAnswerStatus";
import { MediaEventEnum } from "@/subPackages/S/components/JMedia/hooks/useMedia";
import { useBtnWrapperHeight } from "../../hooks/useBtnWrapperHeight";
import { watch } from "vue";
const { btnWrapperDomRef , btnWrapperHeightRef} = useBtnWrapperHeight()
import{ RoleTypeEnum } from "@/enum/S/role";
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { useExamSystemVar } from "../../hooks/useExamSystemVar";
import JCoursePanel from "@/subPackages/S/components/JCoursePanel/index.vue"

const JMediaRef = ref()
const answerValueRef = ref({})
const {courseDetailReactive,examRoomConfigReactive} = useExamDetail()
const userStore = useUserStoreWithoutSetup()
const {examSystemVarReactive} = useExamSystemVar()

interface CourseExamStyleViewProps{
    examAnswerStatus:ExamAnswerStatus,
    isNoAuthComputed:boolean,
    isCommitLoadingRef:boolean,
    answerBtnTextComputed:string,
}
interface CourseExamStyleViewEmits{
    (e:'onPlayStatusChange',type:MediaEventEnum,value?:string):void
    (e:'answerSubmit',value:{}):void
    (e:'toShowPopupFeedback'): void
}



const props = defineProps<CourseExamStyleViewProps>()
const emits = defineEmits<CourseExamStyleViewEmits>()
const isFullScreenRef = ref(false)
const initialTimestamp = ref(new Date().valueOf())
function handlePlayStatusChange(type:MediaEventEnum,value?:string){
    if(type == MediaEventEnum.fullScreen ){
        isFullScreenRef.value = value
    }
    emits('onPlayStatusChange',type,value)
}

function answerSubmit(){
    if(!(props.examAnswerStatus.isCanAnswer && !props.examAnswerStatus.isAlreadyAnswer) || props.isNoAuthComputed || courseDetailReactive.isCourseEnd){
        return
    }
    emits('answerSubmit',answerValueRef.value)
}

function goToBottom(){
    try{
        const _dom = document.getElementById('course-wrapper')
        if(_dom){
            _dom.scrollTop= _dom.scrollHeight;
        }
    }
    catch(e){

    }
}

watch(()=>courseDetailReactive.correctAnswerMap,(newVal)=>{
    if(examRoomConfigReactive.roleType != RoleTypeEnum.Member && Object.keys(newVal).length){
        answerValueRef.value = {...newVal}
    }
},{immediate:true,deep:true})

watch(()=>courseDetailReactive.questionList,(newVal)=>{
    if(examRoomConfigReactive.roleType == RoleTypeEnum.Member){
        answerValueRef.value =  newVal.reduce((prev,cur)=>{
            prev[cur.questionList[0].questionId] = [];
            return prev;
        },{})
    }
},{deep:true,immediate:true})

function clearUserInfo(){
    userStore.setUserInfo(null)
}
// onMounted(()=>{
//     // getExamShopKey()
//     if(examRoomConfigReactive.roleType == RoleTypeEnum.Member){
//         window.addEventListener('beforeunload',clearUserInfo)
//     }
// })
// onBeforeMount(()=>{
//     if(examRoomConfigReactive.roleType == RoleTypeEnum.Member){
//         window.removeEventListener('beforeunload',clearUserInfo)
//     }
// })



</script>
<style scoped lang="less">
@import "@/styles/defaultVar.less";

.btn-wrapper{
    width: 100vw;
    // position: fixed;
    display: flex;
    flex:1;
    align-items: center;
    justify-content: space-between;
    padding: 12px 12px;
    box-sizing: border-box;
    flex-wrap:wrap;
    background: #fff;
    bottom: calc(0px);
    .btn-notice{
        width:100%;
        color:#999999;
        margin-bottom:10px;
        text-align: center;
}
    .footer-btn{
        display: flex;
        align-items: center;
        .footer-icon{
            width: 20px;
            margin-right: 5px;
        }
    }
}
.footer-btn-wrapper{
    display: flex;
    align-items: center;
    justify-content: space-around;
    width: 100%;
    .opt-icon{
        width: 30px;
        height: 30px;
        border-radius: 50%;
        margin-right: 10px;
        img{
            width:100%;
            height:100%;
        }
    }
}
.goToBottomBtn{
    background: #eee;
    opacity: 0.9;
    cursor:pointer;
    position: absolute;
    right:12px;
    bottom:110px;
    border-radius: 50%;
    padding: 10px;
}
</style>