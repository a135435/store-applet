import { RoleTypeEnum } from "@/enum/S/role"
import { isAndroidEnv, isFunction } from "@/utils/S/isUtils"
import type { ExamRoomConfig } from "@/pages/S/Demo/hooks/useExamDeatil"
import { computed, nextTick, onBeforeUnmount, reactive, watch,ref, type Ref } from "vue"
// import {Events as VodPlayerEvents} from "veplayer-VOD"
export const enum MediaEventEnum{
    ready="ready",
    play='play',
    pause='pause',
    stop='stop',
    sendOngoingHook='sendOngoingHook',
    waiting='waiting',
    playing='playing',
    fullScreen='fullScreen',
    truthlyStop='truthlyStop',
    streamInit='streamInit',
    receiveRedPacket='receiveRedPacket', // 领取红包事件
}

export type MediaProps = {
    mediaDomRef:Ref<HTMLVideoElement|HTMLAudioElement|null>,
    eventCallBack:(type:MediaEventEnum)=>void,
    examRoomConfig:ExamRoomConfig,
    playerRef:Ref,
}
export type PlayStatus={
    status:'play' | 'pause' | 'stop' | 'streamError' | 'streamNetworkError',
    nowTime:number,
    totalTime:number,
    isFullScreen:boolean,
    speed:number,
}

let last_second = 0
let isChangePlayStatusByControl = false
/** play/pause 防抖锁：防止 enablePause=false 时 videoPlay/videoPause 死循环互相触发 */
let _lastToggleTimestamp = 0
const TOGGLE_DEBOUNCE_MS = 500
/** seek 操作锁：防止 seek 本身触发的 timeupdate/seeking 导致二次回跳 */
let _isSeekingBack = false
/** 视频资源就绪标志（canplay/loadedmetadata 已触发），防止未加载完就播放导致黑屏 */
let _isMediaReady = false

export const useMedia = (props: MediaProps) => {
    const {mediaDomRef,playerRef} = props;
    //横批 竖屏
    const videoMode = ref<'horizontal' |"vertical">('horizontal')
    const playStatusReactive:PlayStatus = reactive({
        status:'stop',
        nowTime:0,
        totalTime:1,
        isFullScreen:false,
        speed:1,
    })

    const totalTimeFormatRef = computed(()=>{
        const totalSeconds = playStatusReactive.totalTime
        const minutes = `${Math.floor(totalSeconds / 60).toFixed(0)}`.padStart(2,`0`)
        const seconds = `${(totalSeconds % 60).toFixed(0)}`.padStart(2,`0`)
        return `${minutes}:${seconds}`
    })
    const nowTimeFormatRef = computed(()=>{
        const nowSeconds = playStatusReactive.nowTime
        const minutes = `${Math.floor(nowSeconds / 60).toFixed(0)}`.padStart(2,`0`)
        const seconds = `${(nowSeconds % 60).toFixed(0)}`.padStart(2,`0`)
        return `${minutes}:${seconds}`
    })

    watch(()=>playStatusReactive.speed,(newVal)=>{
        changeMediaSpeed(newVal)
    })

    function isMediaCanPlay(){
        // 检查视频资源是否已就绪 + mediaDomRef 实例是否可用
        // 防止用户在视频未加载完成时点击播放按钮导致黑屏
        return _isMediaReady && !!mediaDomRef.value
    }

    function changePlayStatus(){       
        if(!isMediaCanPlay()) return
        isChangePlayStatusByControl = true
        if(playStatusReactive.status === 'play'){
            mediaDomRef.value?.pause();
            
            playStatusReactive.status = 'pause'
            isFunction(props.eventCallBack) && props.eventCallBack(MediaEventEnum.pause)
        }
        else if(playStatusReactive.status === 'pause' || playStatusReactive.status === 'stop'){
            mediaDomRef.value?.play();
            playStatusReactive.status = 'play'
            isFunction(props.eventCallBack) && props.eventCallBack(MediaEventEnum.play)
        }
        
    }

    function stopMedia(){
        if(!isMediaCanPlay()) return
        isChangePlayStatusByControl = true
        // mediaDomRef.value?.load();
        changeTime(0)
        mediaDomRef.value?.pause();
        playStatusReactive.status = 'stop'
        
    }

    function pauseMedia(){
        if(!isMediaCanPlay()) return
        isChangePlayStatusByControl = true
        mediaDomRef.value?.pause();
        playStatusReactive.status = 'pause'
        
    }

    function playMedia(){
        if(!isMediaCanPlay()) return
        isChangePlayStatusByControl = true
        mediaDomRef.value?.play();
        playStatusReactive.status = 'play'
        
    }


    function changeMediaFullScreen(){
        // if(!isMediaCanPlay()) return
        // if(playStatusReactive.isFullScreen){
        //     document.exitFullscreen()
        // }
        // else{
        //     mediaDomRef.value?.requestFullscreen()
        // }
    }

    function changeMediaSpeed(speed:number){
        if(!isMediaCanPlay()) return
        mediaDomRef.value.playbackRate(speed);
        playStatusReactive.speed = speed
    }

    function changeTime(time:number,isInit?:boolean){
        if(!isMediaCanPlay()) return
        if(isInit){
            last_second = time
        }
        mediaDomRef.value.seek(time)
    }

    function updateNowTime(e){
        const {currentTime} = e.detail
        updateTotalTime(e)
        playStatusReactive.nowTime = currentTime
        // seek 回跳期间跳过检测，避免 seek 操作本身触发的 timeupdate 导致二次回跳
        if (_isSeekingBack) {
            _isSeekingBack = false  // 首次 timeupdate 到来说明 seek 已完成，解锁
            last_second = currentTime
            return
        }
        if(!props.examRoomConfig.isCanSeek && props.examRoomConfig.roleType == RoleTypeEnum.Member && currentTime != 0){
            // 允许正常播放的时间递增（正向容差），只在倒退或大幅前跳时回跳
            // 容差从 1s 提高到 3s，适应网络不稳定场景下 timeupdate 的间隔波动
            const diff = currentTime - last_second
            if(diff < -2 || diff > 3){
                console.log(`[防拖拽] changeTime ${currentTime} last_second ${last_second} diff=${diff}`)
                _isSeekingBack = true
                mediaDomRef.value.seek(last_second)
            }
            else{
                last_second = currentTime
            }
        }
        else{
            last_second = currentTime
        }
    }
    
    function updateTotalTime(e){
        const {duration} = e.detail
        playStatusReactive.totalTime = duration
    }

    function onEnd(){
        console.log('useMedia onEnd');
        isFunction(props.eventCallBack) && props.eventCallBack(MediaEventEnum.truthlyStop)
        playStatusReactive.status = 'stop'
        last_second = 0
    }

    function changeTotalTime(totalTime:number){
        playStatusReactive.totalTime = totalTime;
    }
    function videoWaiting(){
        isFunction(props.eventCallBack) && props.eventCallBack(MediaEventEnum.waiting)
    }
    function videoPlaying(){
        playStatusReactive.status = 'play'
        isFunction(props.eventCallBack) && props.eventCallBack(MediaEventEnum.playing)
    }
    function videoSeeking(e){
        const {currentTime} = e.detail
        if(currentTime == 0) return
        // seek 回跳期间跳过检测，避免二次回跳
        if (_isSeekingBack) return
        if(!props.examRoomConfig.isCanSeek && props.examRoomConfig.roleType == RoleTypeEnum.Member){
            // 容差从 0.1s 放宽到 0.5s，避免正常播放微小抖动被误判为拖拽
            if(Math.abs(last_second - currentTime)>0.5){
                console.log(`[防拖拽] seeking ${currentTime} last_second ${last_second}`)
                _isSeekingBack = true
                mediaDomRef.value.seek(last_second)
            }
        }
    }

    function videoPlay(){
        // 防抖检查：如果距离上次切换太短，忽略本次事件（打破死循环）
        const now = Date.now()
        if (now - _lastToggleTimestamp < TOGGLE_DEBOUNCE_MS) return
        if(!props.examRoomConfig.enablePause && props.examRoomConfig.roleType == RoleTypeEnum.Member && !isChangePlayStatusByControl){
            _lastToggleTimestamp = now
            mediaDomRef.value?.pause();
            isChangePlayStatusByControl = true
        }
        else{
            isChangePlayStatusByControl = false
        }
       
    }
    function videoPause(){
        // 防抖检查：如果距离上次切换太短，忽略本次事件（打破死循环）
        const now = Date.now()
        if (now - _lastToggleTimestamp < TOGGLE_DEBOUNCE_MS) return
        if(!props.examRoomConfig.enablePause && props.examRoomConfig.roleType == RoleTypeEnum.Member && !isChangePlayStatusByControl && Math.floor(playStatusReactive.nowTime) != Math.floor(playStatusReactive.totalTime)){
            _lastToggleTimestamp = now
            mediaDomRef.value?.play();
            isChangePlayStatusByControl = true
        }
        else{
            isChangePlayStatusByControl = false
        }
       
    }

    /** 重置视频就绪状态（src 变化或 error 时调用） */
    function resetMediaReady() {
        _isMediaReady = false
    }

    function videoLoadedmetadata(e) {
        // 视频元数据加载完成，标记为已就绪（允许播放操作）
        _isMediaReady = true
        isFunction(props.eventCallBack) && props.eventCallBack(MediaEventEnum.ready)
        const { width, height } = e.detail
        console.log(e)
        if(width<height){
            videoMode.value = 'vertical'
        }else{
            videoMode.value = 'horizontal'
        }
        console.log(videoMode.value,'videoMode')
    }
    watch(playerRef,(newVal)=>{
        if(newVal){
            // newVal.on(VodPlayerEvents.TIME_UPDATE,updateNowTime)
            // newVal.on(VodPlayerEvents.DURATION_CHANGE,updateTotalTime)
            // newVal.on(VodPlayerEvents.ENDED,onEnd)
            // newVal.on(VodPlayerEvents.PLAYING,videoPlaying)
            // newVal.on(VodPlayerEvents.WAITING,videoWaiting)
            // newVal.on(VodPlayerEvents.SEEKING,videoSeeking)
            // newVal.on(VodPlayerEvents.PLAY,videoPlay)
            // newVal.on(VodPlayerEvents.PAUSE,videoPause)
            // newVal.on(VodPlayerEvents.CANPLAY,videoCanPlay)
        }
    })
    onBeforeUnmount(()=>{
        // playerRef.value?.off(VodPlayerEvents.TIME_UPDATE,updateNowTime)
        // playerRef.value?.off(VodPlayerEvents.DURATION_CHANGE,updateTotalTime)
        // playerRef.value?.off(VodPlayerEvents.ENDED,onEnd)
        // playerRef.value?.off(VodPlayerEvents.PLAYING,videoPlaying)
        // playerRef.value?.off(VodPlayerEvents.WAITING,videoWaiting)
        // playerRef.value?.off(VodPlayerEvents.SEEKING,videoSeeking)
        // playerRef.value?.off(VodPlayerEvents.PLAY,videoPlay)
        // playerRef.value?.off(VodPlayerEvents.PAUSE,videoPause)
        // playerRef.value?.off(VodPlayerEvents.CANPLAY,videoCanPlay)
    })

    return {
        playStatusReactive,
        totalTimeFormatRef,
        nowTimeFormatRef,
        videoMode,
        changePlayStatus,
        stopMedia,
        changeMediaFullScreen,
        changeTime,
        changeTotalTime,
        pauseMedia,
        playMedia,
        updateNowTime,
        updateTotalTime,
        onEnd,
        videoPlaying,
        videoWaiting,
        videoSeeking,
        videoPlay,
        videoPause,
        videoLoadedmetadata,
        resetMediaReady
    }
}
