<template>
    <van-config-provider :theme-vars="themeVars">
        <view :class="['input-area',
            {'course':examRoomConfigReactive.roomStyle == RoomStyleEnum.course},
            {'stream':examRoomConfigReactive.roomStyle == RoomStyleEnum.stream}
        ]">
         
            <view :class="[
                'course-comment-input-wrapper',
                {'course':examRoomConfigReactive.roomStyle == RoomStyleEnum.course},
                {'stream':examRoomConfigReactive.roomStyle == RoomStyleEnum.stream}
                ]"
            >
                <van-field 
                    ref='inputRef' 
                    :maxlength='props.maxLength' 
                    :value="inputVal" 
                    @change="onChange"
                    custom-style="background: #F8F8F8 !important;border-radius: 81rpx !important;"
                    autosize 
                    :disabled="props.disabled || props.maxLength == 0 || inputConfigReactive.disabled"
                    :placeholder="placeholderComputed" 
                ></van-field>
            </view>
            <image 
                v-if='(!props.disabled || props.maxLength !== 0) && !inputConfigReactive.disabled' 
                :class="[
                    'sendBtn',
                    {'course':examRoomConfigReactive.roomStyle == RoomStyleEnum.course},
                    {'stream':examRoomConfigReactive.roomStyle == RoomStyleEnum.stream}
                ]"
                :src="examRoomConfigReactive.roomStyle == RoomStyleEnum.course?send:StreamCommentSendIconSrc" 
                alt="" 
                @click="commentSendHanlder"
            />
        </view>
    </van-config-provider>
</template>
<script setup lang="ts">
import { SystemVarEnum } from '@/enum/S/systemVar';
import { getSystemVarValueByList } from '@/services/api/S/system';
import { computed } from 'vue';
import { onMounted } from 'vue';
import { ref,reactive,watch,nextTick } from 'vue';
import CommentSendIconSrc from "@/static/images/course/commentSend.png"
import StreamCommentSendIconSrc from "@/static/images/course/streamCommentSend.png"
import send from "@/static/images/opt/send.png"
import { useMessages } from '@/hooks/S/useMessage';
import { useExamDetail} from "@/hooks/S/useExamDeatil"
import { RoomStyleEnum } from '@/subPackages/S/Demo/type';
import { useExamSystemVar } from '@/subPackages/S/Demo/hooks/useExamSystemVar';
import { isNullStringOrNullOrUnDef } from '@/utils/isUtils';
import { useUserStoreWithoutSetup } from '@/stores/S/user';
import { RoleTypeEnum } from '@/enum/S/role';
const {courseDetailReactive,examRoomConfigReactive} = useExamDetail()
const {examSystemVarReactive} = useExamSystemVar()
const {createMessageWarning} = useMessages()
const userStore = useUserStoreWithoutSetup()
const inputVal = ref('')
const inputRef = ref(null)
const isShowPreviewRef = ref(true)

const themeVars = computed(()=>{
    if(examRoomConfigReactive.roomStyle == RoomStyleEnum.course){
        return {
            cellBackground:'#fff',
            cellVerticalPadding:'6px'
        }
    }
    else{
        return {
            // cellBackground:'transparent',
            // cellTextColor:'#fff',
            // fieldInputTextColor:'#fff',
            cellVerticalPadding:'6px'
        }
    }
  
}
   );


   
const props = defineProps<{
    disabled:boolean,
    maxLength:number,
    disabledPlaceholder?:string
}>()
const placeholderComputed = computed(()=>{
    if(props.disabled){
        return props.disabledPlaceholder?props.disabledPlaceholder:'您已被禁言，联系管理员吧...'
    }
    else if(props.maxLength == 0){
        return '当前允许最大输入字数为0'
    }
    else if(inputConfigReactive.disabled){
        return `${inputConfigReactive.countdown}秒可再评论`
    }
    else return '说点什么吧...'
})
const inputConfigReactive = reactive({
    disabled:false,
    sendIntervalTime:10,
    countdown:10,
    btnText:'发送',
    timer:null
})
const emits = defineEmits<{
    (e:'sendCourseComment',value:string),
    (e:'previewStatus',value:boolean)
}>()
watch(isShowPreviewRef,(newVal)=>{
    if(!newVal){
        nextTick(()=>{
            inputRef.value.focus()
        })
    }
    emits('previewStatus',newVal)
})
function inputBlurHanlder(){
    if(!inputVal.value){
        isShowPreviewRef.value = true
    }
}
function commentSendHanlder(){
    if(inputConfigReactive.disabled){
        return 
    }
    if(isNullStringOrNullOrUnDef(inputVal.value)){
        createMessageWarning('评论不能为空')
        return 
    }
    emits('sendCourseComment',inputVal.value)
    inputVal.value = ''
    isShowPreviewRef.value = true
    inputConfigReactive.disabled = true
    inputConfigReactive.countdown = inputConfigReactive.sendIntervalTime
    startIntervalCountdown()
}
async function getSystemVar(){
    try{
        const [
            liveCommentSendIntervalTimeResp,
        ] = await getSystemVarValueByList([
            SystemVarEnum.liveCommentSendIntervalTime,
        ])
        inputConfigReactive.sendIntervalTime = Number(liveCommentSendIntervalTimeResp.value)
    }
    catch(e){
        console.log('获取参数异常',e);
    }
}

function onChange(e){
    inputVal.value =e.detail
}

function startIntervalCountdown(){
    stopIntervalCountdown()
    inputConfigReactive.timer = setInterval(()=>{
        if(inputConfigReactive.countdown != 0){
            inputConfigReactive.countdown--;
            inputConfigReactive.btnText = `发送(${inputConfigReactive.countdown})`
        }
        else{
            stopIntervalCountdown()
            inputConfigReactive.disabled = false
            inputConfigReactive.btnText='发送'
        }
    },1000)
}

function stopIntervalCountdown(){
    if(inputConfigReactive.timer){
        clearInterval(inputConfigReactive.timer)
        inputConfigReactive.timer = null
    }
}

onMounted(()=>{
    inputConfigReactive.sendIntervalTime = courseDetailReactive.isCloudStream ? courseDetailReactive.cloudStreamSendInterval:examSystemVarReactive.liveCommentSendIntervalTime
})
</script>
<style scoped lang="less">

.input-area{
    display:flex;
    align-items:center;
    gap: 28rpx;
    &.course{
        // border-radius: 20px 27px 27px 10px;
        // border: 1px solid #7D88FF;
        padding: 0px 2rpx;
        box-sizing: border-box;
        height: 38px;
    }
    &.stream{
        border-radius:16px;
        overflow:hidden;
        background-color: rgba(0,0,0,0.4);
    }
}
.course-comment-input-wrapper{
    flex:1;
    &.course{
        border-radius:16px;
        overflow:hidden;
    }
}

.sendBtn{
    cursor: pointer;
    &.course{
        height: 32px;
        width: 32px;
        // margin-left:8px;
        // border-radius: 50%;
    }
    &.stream{
        height: 20px;
        width: 20px;
        margin:0px 8px;
    }
}
.joinChatBtn{
    height: 36px;
    width: 36px;
    margin-right:8px;
    cursor: pointer;
}
</style>