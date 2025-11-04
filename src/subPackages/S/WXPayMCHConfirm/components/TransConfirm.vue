<template>
    <van-pull-refresh class="trans-confirm-wrapper" v-model="isLoadingRef" @refresh="onRefresh">
        <p class="notice">温馨提示:如果超过24小时没有领取，那奖励将会失效</p>
        <view class="content-wrapper">
            <ul class="transfer-item-wrapper" v-if="dataListRef.length">
                <li 
                    v-for="(data,index) in dataListRef"
                    :key='data.courseId'
                    :class="['transfer-item',{border:index != dataListRef.length - 1}]" 
                >
                    <view class="content">
                        <view class="time">{{ data.createTime }}</view>
                        <p class="title">{{ data.courseName }}</p>
                    </view>
                    <van-button 
                        :style="getButtonStyle(data)"
                        round 
                        size="small"
                        :color='data.status == 11? "#4051FF":"#E5F7E9"'
                        @click="handleConfirmClick(data)"
                    >
                        {{ data.status == 11?'领取奖励':'发送中' }}
                    </van-button>
                </li>
            </ul>
            <van-empty 
                v-else="!dataListRef.length && !isDataLoading" 
                :image="NoCoursePlanSrc" 
                description="奖励发放可能会延迟，请耐心等待" 
                :image-size="[130,105]"
            />
        </view>
    </van-pull-refresh>
    <HBConfirmPopup 
        v-model:show="isShowPopupRef" 
        :isCanClose="true"
        title="恭喜您答题正确"
        :content="popupContentRef"
    >
        <van-button 
            v-if="isCanAutoConfirmComputed(courseId)"
            custom-style="width: 60%" 
            round 
            color="#4051FF" 
            @click="handleAutoConfirmClick(courseId)"
        >
            点击领取
        </van-button>
    </HBConfirmPopup>
   
</template>
<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import NoCoursePlanSrc from "@/subPackages/S/assets/image/empty/no_course_plan.png"
import {useMessages} from "@/hooks/S/useMessage"
import HBConfirmPopup from "./HBConfirmPopup.vue"
import { isArray } from "@/utils/isUtils";
import { useHbCenter } from "@/subPackages/S/Demo/hooks/useHbCenter";
import { onLoad } from "@dcloudio/uni-app";

const courseId = ref('')

const { dataListRef,isShowPopupRef, isDataLoading ,loadHbData, handleAutoConfirmClick, isCanAutoConfirmComputed, handleConfirmClick } = useHbCenter()
// const dataListRef = ref<Array<FindMemberHbItem>>([])
// const isDataLoading = ref(false)
const messages = useMessages()
const isLoadingRef = ref(false)
const isAutoPullingTimeoutRef = ref(false)
const _transformResultData = ref(null)
let autoPullTimer = null


// async function loadHbData(){
//     try{ 
//         isDataLoading.value = true
//         dataListRef.value = await findMemberHb()
//     }
//     catch(e){}
//     finally{
//         isDataLoading.value = false
//     }
// }

onLoad((options) => {
    courseId.value = options.courseId
})

onMounted(async()=>{
    try{
        isDataLoading.value = true
        await loadHbData()
        // 触发弹框
        if(courseId.value && isArray(dataListRef.value) && dataListRef.value.length) {
            const hasMatchingCourse = dataListRef.value.some(item => 
                item.courseId === courseId.value
            )
            if(hasMatchingCourse) {
                isShowPopupRef.value = true;
            }
        }
        startAutoPullTimer()
        // if(!isNullStringOrNullOrUnDef(_pageInfo)){
        //     isShowPopupRef.value = true
        //     startAutoPullTimer()    
        //     _transformResultData.value = _pageInfo

        //     // if(!result){
        //     //     isShowPopupRef.value = true
        //     //     startAutoPullTimer()
        //     //     _transformResultKeyStorage.set(true,_pageInfo)
        //     // }
        // }
    }
    catch(e){
        messages.createMessageError(e)
    }
    finally{
        isDataLoading.value = false
    }
})


let time = 0
function startAutoPullTimer(){
    stopAutoPullTimer()
    autoPullTimer = setInterval(async ()=>{
        try{
            time++
            if(time > 15){
                isAutoPullingTimeoutRef.value = true
                stopAutoPullTimer()
                return
            }
            await loadHbData()
            if(dataListRef.value.length){
                stopAutoPullTimer()
            }
        }
        catch(e){}
        finally{}
    },2000)
}





function stopAutoPullTimer(){
    if(autoPullTimer){
        clearInterval(autoPullTimer)
    }

}
watch(isShowPopupRef,(newVal)=>{
    if(!newVal){
        stopAutoPullTimer()
    }
})

async function onRefresh(){
    try{
        isLoadingRef.value = true
        await loadHbData()
    }
    catch(e){

    }
    finally{
        isLoadingRef.value = false
    }
}




// const isNewCanAutoConfirmComputed = computed(()=>{
//     return isArray(dataListRef.value) && dataListRef.value.length && dataListRef.value[0].status == 11
// })


const popupContentRef = computed(()=>{
    if(isCanAutoConfirmComputed.value(courseId.value)){
        return '答题正确！请点击下方领取奖励'
    }
    else if(isAutoPullingTimeoutRef.value){
        return '当前奖励正在发送中，请稍候刷新'
    }
    else{
        return '正在查询结果中，请耐心等待'
    }
})

// async function handleAutoConfirmClick(){
//     if(isCanAutoConfirmComputed.value){
//         await handleConfirmClick(dataListRef.value[0])
//     }
//     else{
//         messages.createMessageError('暂无奖励可领取')
//     }
// }


// async function handleConfirmClick(data:FindMemberHbItem){
//     if(data.status == 11){
//         try{
//             if(wx.canIUse('requestMerchantTransfer')){
//                 try{
//                     await confirmTransfer({
//                         mchId:data.mchId,
//                         packageStr:data.pageInfo,
//                         appId:userStore.officialState.appId
//                     })
//                 }
//                 catch(e){
//                     stopAutoPullTimer()
//                     isShowPopupRef.value = false
//                     messages.createMessageError(e)
//                     return
//                 }
//                 await getRewardInfo(data.hbRecordId)
//                 messages.createMessageSuccess('领取成功')
//                 stopAutoPullTimer()
//                 isShowPopupRef.value = false
//                 loadHbData()
//             }
//             else{
//                 messages.createMessageError('您的微信版本过低，请更新至最新版本')
//                 return
//             }
//         }
//         catch(e){
//             messages.createMessageError(e)
//             return
//         }
//     }
// }
function getButtonStyle(data) {
    return {
        width: "70px",
        color: data.status == 11 ? "#fff" : "#00B42A"
    }
}

defineExpose({
    loadHbData
})

</script>
<style scoped lang="less">
.trans-confirm-wrapper{
    width: 100%;
    height: 100%;
    .notice{
        background: #FFF3E5;
        height: 33px;
        font-size: 12px;
        color: #FF7D00;
        line-height: 33px;
        text-align: center;
    }
    .content-wrapper{
        padding: 12px;
        box-sizing: border-box;
        width: 100%;
        height: calc(100% - 33px);
        overflow: auto;
    }
    .transfer-item-wrapper{
        width: 100%;
        min-height: 100%;
        .transfer-item{
            padding: 12px 0px;
            width: 100%;
            display: flex;
            align-items: center;
            justify-content: space-between;
            .content{
                width: calc(100% - 70px);
                .time{
                    color: #666666;
                    font-size: 14px;
                    margin-bottom: 8px;
                    padding: 0px 8px;
                    border-left: 4px solid #4051FF;
                }
                .title {
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    font-size: 14px;font-weight: 600;
                    color: #333333;
                    line-height: 18px;
                    padding: 0px 12px;
                }
            }
            &.border{
                border-bottom: 1px solid #EEEEEE;
            }
        }
    }
}

</style>
