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
    <!-- 防挂机弹窗：hangUpTips 随弹窗展示，确定后恢复视频 -->
    <HangUpDialog
        v-model:show="hangUpPopupShowRef"
        :tips="hangUpTipsRef"
        @confirm="handleHangUpConfirm"
    />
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
import { useHangUpCheck } from "@/hooks/S/useHangUpCheck";
import HangUpDialog from "@/components/HangUpDialog/index.vue";

const JMediaRef = ref()
const JCoursePanelRef = ref()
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
}



const props = defineProps<CourseExamStyleViewProps>()
const emits = defineEmits<CourseExamStyleViewEmits>()
const isFullScreenRef = ref(false)
const initialTimestamp = ref(new Date().valueOf())
// 防挂机检测：播放期间按随机间隔暂停视频并弹窗确认（配置来自详情接口 hangUp* 字段）
const { hangUpPopupShowRef, hangUpTipsRef, startHangUpCheck, stopHangUpCheck, handleHangUpConfirm, resetHangUpCheck } = useHangUpCheck({
    getConfig: () => examRoomConfigReactive,
    onTrigger: () => {
        // 暂停视频 + 红包倒计时（红包按钮在 JCoursePanel 内部，经其转发的暂停/恢复方法）
        pauseMediaForHangUp();
        JCoursePanelRef.value?.pauseHbCountDown?.();
    },
    onResume: () => {
        hangUpPauseSeq++; // 作废挂起的校验重试，防止恢复后又被暂停
        JCoursePanelRef.value?.JMediaRef?.playMedia();
        JCoursePanelRef.value?.resumeHbCountDown?.();
    },
})

/** 防挂机暂停视频：延迟校验播放状态，仍在播则重试。
 *  seq 作废机制：确认恢复播放后，挂起的校验重试必须失效——
 *  否则重试会把刚恢复的视频再次暂停（pause 事件 → stopHangUpCheck），防挂机从此停摆 */
let hangUpPauseSeq = 0
function pauseMediaForHangUp() {
    const seq = ++hangUpPauseSeq
    JCoursePanelRef.value?.JMediaRef?.pauseMedia();
    setTimeout(() => {
        if (seq !== hangUpPauseSeq) return; // 已恢复播放/重新触发，废弃本次校验
        const mediaRef = JCoursePanelRef.value?.JMediaRef;
        if (!mediaRef) return; // 组件已卸载（页面销毁），终止重试链，避免空转泄漏
        const status = mediaRef.getPlayStatusReactive?.()?.status;
        if (status !== 'pause') {
            pauseMediaForHangUp()
        }
    }, 300)
}
function handlePlayStatusChange(type:MediaEventEnum,value?:string){
    if(type == MediaEventEnum.fullScreen ){
        isFullScreenRef.value = value
    }
    // 防挂机：播放期间计时，暂停/停止时停表（弹窗确认后由 handleHangUpConfirm 重新随机计时）
    if(type == MediaEventEnum.play || type == MediaEventEnum.playing){
        // 防挂机弹窗展示中：播放被外部恢复（切后台回前台播放器自动续播），
        // 重新压停视频（锚点由播放驱动，压停后自然停止投递），且不重启防挂机计时
        if (hangUpPopupShowRef.value) {
            pauseMediaForHangUp()
        } else {
            startHangUpCheck()
        }
    }
    else if(type == MediaEventEnum.pause || type == MediaEventEnum.stop){
        stopHangUpCheck()
    }
    emits('onPlayStatusChange',type,value)
}

function answerSubmit(){
    if(!(props.examAnswerStatus.isCanAnswer && !props.examAnswerStatus.isAlreadyAnswer) || props.isNoAuthComputed || courseDetailReactive.isCourseEnd){
        return
    }
    // 用户主动答题视为活跃交互，重置防挂机计时（弹窗展示中由 hook 内部忽略）
    resetHangUpCheck()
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
        .share-img{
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