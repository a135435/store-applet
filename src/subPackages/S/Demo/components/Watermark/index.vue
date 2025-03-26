<template>
    <view 
        v-if="examSystemVarReactive.isShowWatermark"
        id="user-watermark"
        ref="watermarkRef"
        :class="{
            show:examSystemVarReactive.isShowWatermark
        }"
        :style="{
            left:positionReactive.left,
            top:positionReactive.top
        }"
    >
        {{  userIdComputed }}
    </view>
</template>
<script setup lang="ts">
import { RoleTypeEnum } from '@/enum/S/role';
import { useUserStoreWithoutSetup } from '@/stores/S/user';
import { getRandomValByRange } from '@/utils/S/commonUtils';
import { useExamSystemVar } from '@/pages/S/Demo/hooks/useExamSystemVar';
import { computed, reactive, ref, watch } from 'vue';

const userStore = useUserStoreWithoutSetup()
const {examSystemVarReactive} = useExamSystemVar()
const watermarkRef = ref(null)
const userIdComputed = computed(()=>{
    if(userStore.userInfo.type == RoleTypeEnum.Member){
        return userStore.userInfo.number || userStore.userInfo.id
    }
    else if(userStore.userInfo.type == RoleTypeEnum.Dealer){
        return userStore.userInfo.dealerId
    }
    else {
        return userStore.userInfo.id
    }
})

const positionReactive = reactive({
    left:'calc(0%)',
    top:'calc(0%)',
})


let randomTimer = null
const Default_Sec = 5000
function startTimer(){
    stopTimer()
    randomTimer = setInterval(()=>{
        let idWidth = 0
        let idHeight = 0
        try{
            idWidth = watermarkRef.value.offsetWidth
            idHeight = watermarkRef.value.offsetHeight
        }
        catch(e){
            idWidth = 0
            idHeight = 0
        }
        positionReactive.left = `calc(${getRandomValByRange(0,100)}% - ${idWidth}px)`
        positionReactive.top = `calc(${getRandomValByRange(0,100)}% - ${idHeight}px)`
    },Default_Sec)
}
function stopTimer(){
    if(randomTimer){
        clearInterval(randomTimer)
        randomTimer = null
    }
}

watch(()=>examSystemVarReactive.isShowWatermark,(newVal)=>{
    if(newVal){
        startTimer()
    }
},{immediate:true})

</script>
<style lang="less" scope>
    #user-watermark{
        position: absolute;
        z-index: 100;
        color:#999;
        font-size: 13px;
        opacity: 0.4;
        display:none;
        &.show{
            display: block;
        }
    }
</style>