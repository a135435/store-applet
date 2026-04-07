<template>
      <view class="WX-offical-status-wrapper">
        <img class="share-img" :src='transformMinioSrc(wxInfo.wxappImg as string)'>
        <span class="status-text">{{ wxInfo.name || '-' }}</span>
        <van-button 
            round 
            size="mini" 
            :color="!popupStatusQRcode.isFollow?'#4051FF':'#FF4D00'" 
            style="margin-left:8px;" 
            @click="followHanlder"
            :plain="popupStatusQRcode.isFollow"
        >
            {{ popupStatusQRcode.isFollow?'已关注':'关注' }}
        </van-button>

      </view>
</template>

<script setup lang="ts">
import { createCacheStorage } from '@/utils/cache/storage';
import { CacheConfig } from '@/utils/cache/config';
import { reactive, ref } from "vue";
import { transformMinioSrc } from "@/utils/S/fileUtils";
import { onMounted } from "vue";
const popupStatusQRcode = reactive({
    show:false,
    isFollow:false,
})
const stateCache = createCacheStorage(CacheConfig.State);
const wxInfo =  stateCache.get();
async function checkWXOfficalFollowStatus(){

}

function followHanlder(){
    if(!popupStatusQRcode.isFollow){
        popupStatusQRcode.show = true
    }
}
onMounted(()=>{
    // checkWXOfficalFollowStatus()
})

</script>
<style scoped lang="less">
    .WX-offical-status-wrapper{
        background: rgba(102, 102, 102, 0.4);
        border-radius: 51px;
        position: absolute;
        top: 15px;
        left: 10px;
        z-index: 20;
        color: #fff;
        display: flex;
        align-items: center;
        padding:5px;
        .share-img{
            width: 30px;
            height: 30px;
            border-radius: 50%;
        }
        .status-text{
            text-align: center;
            padding-left:10px;
        }
    }


</style>