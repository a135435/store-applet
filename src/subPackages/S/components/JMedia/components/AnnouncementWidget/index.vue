<template>
    <view v-if="isShowAnnouncement" class="announcement-wrapper">
        <img class='icon' :src="AnnouncementSrc" alt="">
        <p class="content">{{ announcementRef }}</p>
        <p class="close" @click="closeAnnouncement">x</p>
    </view>
</template>
<script setup lang="ts">
import AnnouncementSrc from "@/subPackages/S/assets/image/player/announcement.png"
import { useAnnouncement } from "./hooks/useAnnouncement";
import { onMounted } from "vue";
const { announcementRef, isShowAnnouncement, getAnnouncement,closeAnnouncement } = useAnnouncement()

onMounted(()=>{
    getAnnouncement()
})
</script>
<style scoped lang='less'>

.announcement-wrapper{
    background: #E7F1FF;
    color: #1677FF;
    font-size: 12px;
    line-height: 16px;
    position: absolute;
    width: 100%;
    top: 0px;
    left: 0px;
    z-index: 25;
    display: flex;
    align-items: center;
    padding: 7px 13px;
    box-sizing: border-box;
    z-index: 1000;
    .icon{
        width: 14px;
        height: 14px;
    }
    .content{
        padding: 0px 3px;
        flex:1;
        word-break: break-all;
    }
    .close{
        cursor: pointer;    
        font-size: 14px;
        color: #999;
    }
}

</style>
