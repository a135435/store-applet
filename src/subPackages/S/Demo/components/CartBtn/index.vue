<template>
    <view class="cart-btn" :style="{
      top: csNo == 'Q25178' || examRoomConfigReactive.roomStyle == RoomStyleEnum.stream ? '0':'52px'
    }" v-if="isShowCartRef">
        <view class="case-box" v-if="showRecommendProductPopoverRef" :style="cashCustomStyle">
            <CartShowcase :recommendProductInfo="recommendProductInfo" />
        </view>
        <view
            class="cartIcon-stream"
            @click.stop="openGoodsPopup">
            <image style='width:100%;height:100%;'
                :src="StreamCartIconSrc"
                mode="aspectFill"></image>
        </view>
    </view>
</template>
<script lang="ts" setup>
import { useExamDetail } from '@/hooks/S/useExamDeatil';
import { useExamSystemVar } from '../../hooks/useExamSystemVar';
import CourseCartIconSrc from "@/static/images/cart/courseCart.png"
import { computed, nextTick, onMounted, ref, watch,type StyleValue } from 'vue';
import { queryGoodslist } from '@/services/api/S/product';
import { isArray, isNullStringOrNullOrUnDef } from '@/utils/isUtils';
import CartShowcase from "./components/CartShowcase.vue";
import StreamCartIconSrc from "@/static/images/cart/streamCart.png"
import { RoomStyleEnum } from '../../type';
import { useStorePopup } from '../../hooks/useStorePopup';
import { CommentTypeEnum } from '@/services/api/S/comments';
import { useComment } from '@/subPackages/S/Demo/components/CourseCommentWrapper/hooks/useComment';
import {createCacheStorage} from "@/utils/cache/storage";
import {CacheConfig} from "@/utils/cache/config";
const props = withDefaults(defineProps<{
    recommendProductInfo: any,
}>(), {
    recommendProductInfo: () => ({}),
})
const { storePopupShowRef, setStorePopupShowStatus } = useStorePopup()
const { courseDetailReactive, examRoomConfigReactive } = useExamDetail()
const { examSystemVarReactive } = useExamSystemVar()
const {eventsPoolListRef} = useComment()
const isShowCartRef = ref(false)
let checkCartDisplayTimer  = null
// 将缓存存储改为计算属性
const dpStorage = computed(() => {
  try {
    return createCacheStorage(CacheConfig.DPConfig);
  } catch (error) {
    console.error('缓存初始化失败:', error);
    return null; // 或返回默认存储实例
  }
});

// 使用缓存值的地方也需要用计算属性包装
const csNo = computed(() => {
  try {
    return dpStorage.value?.get('csNo') || null;
  } catch (error) {
    console.error('获取缓存值失败:', error);
    return null;
  }
});

let checkRecommendProductTimer  = null
const showRecommendProductPopoverRef = computed(()=>{
    return !isNullStringOrNullOrUnDef(props.recommendProductInfo.id)
})
const cashCustomStyle = computed<StyleValue>(() => {
    const result:StyleValue = {
        position: 'absolute',
        zIndex: 1,
    }
    if(examRoomConfigReactive.roomStyle === RoomStyleEnum.course){
        //左边居中定位
        // result['left'] = '-125%'
        // result['top'] = '50%'
        // result['transform'] = 'translate(-50%,-50%)'
        result['right'] = '0'
        result['bottom'] = '105%'
    }else{
        //上边靠右定位
        result['right'] = '50%'
        result['bottom'] = '105%'
        result['transform'] = 'translateX(70%)'
    }
    return result
})
async function checkCartDisplay() {
    if ((!courseDetailReactive.exclusiveLinkUrl || (courseDetailReactive.exclusiveLinkUrl && !examSystemVarReactive.isOpenExclusive)) && examSystemVarReactive.isOpenMall) {
        if (courseDetailReactive.isShowProduct === 0) {
            isShowCartRef.value = false;
            return
        }
        if (courseDetailReactive.playType == 1) {
            isShowCartRef.value = courseDetailReactive.productSwitch == 1 ? true : false
        }
        else {
            const params: any = {
                data: {
                    courseId: courseDetailReactive.courseTplId,
                },
                pageVO: {
                    current: 1,
                    size: 200,
                },
            };
            try {
                const { total } = await queryGoodslist(params);
                isShowCartRef.value = total > 0 ? true : false
            }
            catch (e) {
                isShowCartRef.value = false
            }
        }
    }
}

function openGoodsPopup() {
    setStorePopupShowStatus(true)
}
watch(eventsPoolListRef,(newVal)=>{
    if(isArray(newVal) && newVal.length){
        newVal.forEach((item)=>{
            if(item.type == CommentTypeEnum.productSortChange && item.isUsed !== true){
                try{
                    if(checkCartDisplayTimer){
                        clearTimeout(checkCartDisplayTimer)
                        checkCartDisplayTimer= null
                    }
                    checkCartDisplayTimer = setTimeout(async()=>{
                        try{
                            checkCartDisplay()
                        }
                        catch(e){

                        }
                    },200)
                    item.isUsed = true
                }
                catch(e){}
            }
            // else if(item.type == CommentTypeEnum.recommendProductChange && item.isUsed !== true){
            //     try{
            //         if(checkRecommendProductTimer){
            //             clearTimeout(checkRecommendProductTimer)
            //             checkRecommendProductTimer= null
            //         }
            //         checkRecommendProductTimer = setTimeout(async()=>{
            //             checkRecommendProduct()
            //         },200)
            //         item.isUsed = true
            //     }
            //     catch(e){}
            // }
        })
    }
},{deep:true})
onMounted(() => {
    nextTick(() => {
        checkCartDisplay()
    })
})


</script>
<style lang="scss" scoped>
.cart-btn{
    position: relative;
    .case-box{

    }
    .cartIcon {
        width: 72rpx;
        height: 72rpx;
        border-radius: 50%;
        margin: 0px 6rpx;
    }

    .cartIcon-stream {
        width: 104rpx;
        height: 100rpx;
        margin: 0px 6rpx;
    }
}
</style>