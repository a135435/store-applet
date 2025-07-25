<template>
    <view class="WXPayMCHConfirm-wrapper">
        <img class='icon' @click='redirectToConfirmPage' :src="MchConfirm" alt="">
        <!-- <van-popup
            v-model:show="isShowPopupRef"
            round
            position="bottom"
            :style="{ height: '80%' }"
            :safe-area-inset-bottom="true"
            teleport="body"
            close-on-click-overlay
        >
            <view class="popup-title">
                <p>考核奖励</p>
                <van-icon name="close" @click="isShowPopupRef = false" class="closeBtn" size="20" color="#999"/>
            </view>
            <view class="result-container">
               <TransConfirm ref="TransConfirmRef"></TransConfirm>
            </view>
        </van-popup> -->
    </view>
</template>
<script setup lang="ts">
import MchConfirm from "@/assets/image/MCHConfirm/mchConfirm.png"
import { onMounted, ref, watch } from "vue";
import TransConfirm from "./components/TransConfirm.vue"
// import { useFnDialog } from "@/hooks/useFnDialog";
import { useMCHConfirmLink } from "./hooks/useMCHConfirmLink";


const isShowPopupRef = ref(false)
const TransConfirmRef = ref(null)
// const {redictPageDialog} = useFnDialog()
const {   
    MCHConfirmLinkRef,
    getMCHConfirmLink,
    isConfirmUrlLoadingRef
} = useMCHConfirmLink()


async function redirectToConfirmPage(){
    if(isConfirmUrlLoadingRef.value){
        return
    }
    try{
        if(!MCHConfirmLinkRef.value){
            await getMCHConfirmLink()
        }
        // redictPageDialog(MCHConfirmLinkRef.value,'奖励中心')
    }
    catch(e){}
    finally{
    }
  
}

watch(isShowPopupRef,(newVal)=>{
    if(newVal && TransConfirmRef.value){
        try{
            TransConfirmRef.value.loadHbData()
        }
        catch(e){
            
        }
    }
})




</script>
<style scoped lang="less">
.WXPayMCHConfirm-wrapper{
    .icon{
        width: 65px;
    }
  
}
.popup-title {
    text-align: center;
    font-size: 16px;
    line-height: 40px;
    font-weight: 600;
    color: #333333;
    position: relative;
    .closeBtn{
        position: absolute;
        right: 15px;
        top: 50%;
        transform: translate(0px, -50%);
        cursor: pointer;
    }
}
.result-container{
    width: 100%;
    height: calc(100% - 40px);
}

</style>