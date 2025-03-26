<template>
    <view class="course-desc-wrapper">
        <view class="content">
            <view v-html="props.desc || '暂无介绍'"></view>
            <!-- <p>{{ props.desc || '暂无介绍' }}</p> -->
        </view>
    </view>
    
</template>
<script setup lang="ts">


const props = withDefaults(defineProps<{
    desc:string
}>(),{})



</script>
<style scoped lang="less">
.course-desc-wrapper{
    width: 100%;
    height: 100%;
    box-sizing:border-box;
    padding: 12px;
    .content{
        padding:16px;
        background:#F8F8F8;
        box-sizing:border-box;
        border-radius: 8px;
        overflow: auto;
        max-width: 100%;
        max-height: 100%;
        p{
            word-break: break-all;
            font-size: 15px;
            color: #333333;
            line-height: 18px;
        }
        :deep(img){
            max-width: 100%;
        }

    }
   
}


</style>