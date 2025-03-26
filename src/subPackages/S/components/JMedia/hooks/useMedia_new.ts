import { RoleTypeEnum } from "@/enum/role"
import { isAndroidEnv, isFunction } from "@/utils/isUtils"
import type { ExamRoomConfig } from "@/pages/S/Demo/hooks/useExamDeatil"
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch, type Ref } from "vue"
import  VODVeplayer,{Events as PlayerEvents} from 'veplayer-VOD';
import 'veplayer-VOD/index.min.css';
import { useUserStore } from "@/stores/modules/user";


export const enum MediaEventEnum{
    ready="ready",
    play='play',
    pause='pause',
    stop='stop',
    sendOngoingHook='sendOngoingHook',
    waiting='waiting',
    playing='playing',
    fullScreen='fullScreen',
    truthlyStop='truthlyStop'
}


export const enum MediaPlayerType{
    /**点播 */
    VOD=0,
    /**直播 */
    Stream=1
}

export type MediaProps = {
    type:MediaPlayerType
    eventCallBack:(type:MediaEventEnum)=>void,
    examRoomConfig:ExamRoomConfig,
}
export type PlayStatus={
    status:'play' | 'pause' | 'stop',
    nowTime:number,
    totalTime:number,
    isFullScreen:boolean,
    speed:number,
}

let last_second = 0
let isChangePlayStatusByControl = false


const playerInstanceRef = ref()
const rawVideoInstanceRef = ref()




const playStatusReactive:PlayStatus = reactive({
    status:'stop',
    nowTime:0,
    totalTime:1,
    isFullScreen:false,
    speed:1,
})

export const useMedia = (props: MediaProps) => {

    const userStore = useUserStore()
    const {type} = props
    /**创建播放器实例
     * 
     * el:挂载组件的id
     * 
     * videoSrc：媒体/拉流链接
     */
    function createPlayerInstance(el:string,videoSrc:string){
        if(!playerInstanceRef.value){
            if(type == MediaPlayerType.VOD){
                createVODplayerInstance(el,videoSrc)
            }
            else{
                createStreamplayerInstance(el,videoSrc)
            }
        }
    }


    function createVODplayerInstance(el:string,videoSrc:string){
        playerInstanceRef.value = new VODVeplayer({
            id:el,
            url:videoSrc,
            'x5-video-player-fullscreen':true,
            ignores:[
                'playbackRate',
                'PlaybackRateMobilePlugin',
                'definitionMobilePlugin',
                'poster',
                'sdkToastPlugin',
                'volume',
                'fullscreen',
                'start',
                'replay'
            ],
            controls:false,
            progress: false,
            time: false,
            pip: false,
            miniprogress: false, 
            screenShot: false,
            rotate: false, 
            download: false,
            vodLogOpts:{
                line_app_id:649699,
                line_user_id:userStore.userInfo.id
            }
        })
        playerInstanceRef.value.on(PlayerEvents.COMPLETE,()=>{
            rawVideoInstanceRef.value = playerInstanceRef.value.player
            bindPlayerEvent()
        })
    }
    function createStreamplayerInstance(el:string,videoSrc:string){

    }



    function bindPlayerEvent(){

    }

    function unmountPlayerEvent(){

    }


    function changeMediaTime(){

    }















    const {mediaDomRef} = props;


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
        // const readyState = mediaDomRef.value?.readyState
        // return readyState != 0
        return true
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
        if(!isMediaCanPlay()) return
        if(playStatusReactive.isFullScreen){
            document.exitFullscreen()
        }
        else{
            mediaDomRef.value?.requestFullscreen()
        }
    }

    function changeMediaSpeed(speed:number){
        if(!isMediaCanPlay()) return
        mediaDomRef.value.playbackRate = speed;
        playStatusReactive.speed = speed
    }

    function changeTime(time:number,isInit?:boolean){
        if(!isMediaCanPlay()) return
        if(isInit){
            last_second = time
        }
        mediaDomRef.value.currentTime = time
    }

    function updateNowTime(){
        playStatusReactive.nowTime = mediaDomRef.value?.currentTime
        if(!props.examRoomConfig.isCanSeek && props.examRoomConfig.roleType == RoleTypeEnum.Member && mediaDomRef.value.currentTime != 0){
            if(Math.abs(last_second - mediaDomRef.value?.currentTime)>0.5){
                mediaDomRef.value.currentTime = last_second
            }
            else{
                last_second = mediaDomRef.value?.currentTime
            }
        }
        else{
            last_second = mediaDomRef.value?.currentTime
        }
    }
    
    function updateTotalTime(){
        playStatusReactive.totalTime = mediaDomRef.value?.duration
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
        // isFunction(props.eventCallBack) && props.eventCallBack(MediaEventEnum.waiting)
    }
    function videoPlaying(){
        playStatusReactive.status = 'play'
        isFunction(props.eventCallBack) && props.eventCallBack(MediaEventEnum.playing)
    }
    function videoSeeking(){
        if(mediaDomRef.value.currentTime == 0) return
        if(!props.examRoomConfig.isCanSeek && props.examRoomConfig.roleType == RoleTypeEnum.Member){
            if(Math.abs(last_second - mediaDomRef.value?.currentTime)>0.1){
                mediaDomRef.value.currentTime = last_second
            }
        }
    }

    function videoPlay(){
        if(!props.examRoomConfig.enablePause && props.examRoomConfig.roleType == RoleTypeEnum.Member && !isChangePlayStatusByControl){
            mediaDomRef.value?.pause();
            isChangePlayStatusByControl = true
        }
        else{
            isChangePlayStatusByControl = false
        }
       
    }
    function videoPause(){
        if(!props.examRoomConfig.enablePause && props.examRoomConfig.roleType == RoleTypeEnum.Member && !isChangePlayStatusByControl && Math.floor(playStatusReactive.nowTime) != Math.floor(playStatusReactive.totalTime)){
            mediaDomRef.value?.play();
            isChangePlayStatusByControl = true
        }
        else{
            isChangePlayStatusByControl = false
        }
       
    }
    function videoCanPlay(){
        isFunction(props.eventCallBack) && props.eventCallBack(MediaEventEnum.ready)
    }

    function onError(){
        console.log('on Error');
        debugger
    }

    nextTick(()=>{
        mediaDomRef.value?.addEventListener('timeupdate',updateNowTime)
        mediaDomRef.value?.addEventListener('durationchange',updateTotalTime)
        mediaDomRef.value?.addEventListener('ended',onEnd)
        mediaDomRef.value?.addEventListener('playing',videoPlaying)
        mediaDomRef.value?.addEventListener('waiting',videoWaiting)
        mediaDomRef.value?.addEventListener('seeking',videoSeeking)
        mediaDomRef.value?.addEventListener('play',videoPlay)
        mediaDomRef.value?.addEventListener('pause',videoPause)
        mediaDomRef.value?.addEventListener('canplay',videoCanPlay)
        mediaDomRef.value?.addEventListener('error',onError)
    })
    onBeforeUnmount(()=>{
        mediaDomRef.value?.removeEventListener('timeupdate',updateNowTime)
        mediaDomRef.value?.removeEventListener('durationchange',updateTotalTime)
        mediaDomRef.value?.removeEventListener('ended',onEnd)
        mediaDomRef.value?.removeEventListener('playing',videoPlaying)
        mediaDomRef.value?.removeEventListener('waiting',videoWaiting)
        mediaDomRef.value?.removeEventListener('seeking',videoSeeking)
        mediaDomRef.value?.removeEventListener('play',videoPlay)
        mediaDomRef.value?.removeEventListener('pause',videoPause)
        mediaDomRef.value?.removeEventListener('canplay',videoCanPlay)
    })

    return {
        
        totalTimeFormatRef,
        nowTimeFormatRef,
        changePlayStatus,
        stopMedia,
        changeMediaFullScreen,
        changeTime,
        changeTotalTime,
        pauseMedia,
        playMedia,

































        createPlayerInstance,
        playerInstanceRef,
        rawVideoInstanceRef,
        playStatusReactive,
    }
}