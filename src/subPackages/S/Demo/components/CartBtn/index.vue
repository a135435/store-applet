<template>
    <template v-if='courseDetailReactive.exclusiveLinkUrl && examSystemVarReactive.isOpenExclusive'>
        <div 
            :class="examRoomConfigReactive.roomStyle === RoomStyleEnum.course?'cartIcon':'cartIcon-stream'"
            @click="jumpToExclusiveUrl"
        >
            <img style='width:100%;height:100%;' :src="examRoomConfigReactive.roomStyle === RoomStyleEnum.course?CourseCartIconSrc:StreamCartIconSrc" alt="">
        </div>
    </template>
    <template v-else-if="isShowCartRef">
        <template v-if="props.cartShowcase">
            <van-popover 
                :show="showRecommendProductPopoverRef"
                :placement="examRoomConfigReactive.roomStyle === RoomStyleEnum.course?'left':'top-end'"
                :close-on-click-outside="false"
                :close-on-click-overlay="false"
                :show-arrow="false"
                class="recommendProductPopup"
            >
                <CartShowcase />
                <template #reference>
                    <div  
                        :class="examRoomConfigReactive.roomStyle === RoomStyleEnum.course?'cartIcon':'cartIcon-stream'"
                        @click.stop="openGoodsPopup"
                    >
                        <img style='width:100%;height:100%;' :src="examRoomConfigReactive.roomStyle === RoomStyleEnum.course?CourseCartIconSrc:StreamCartIconSrc" alt="" >
                    </div>
                </template>
            </van-popover>
        </template>
      
        <div  
            v-else
            :class="examRoomConfigReactive.roomStyle === RoomStyleEnum.course?'cartIcon':'cartIcon-stream'"
            @click.stop="openGoodsPopup"
        >
            <img style='width:100%;height:100%;' :src="examRoomConfigReactive.roomStyle === RoomStyleEnum.course?CourseCartIconSrc:StreamCartIconSrc" alt="" >
        </div>
    </template>
</template>
<script lang="ts" setup>
import { showConfirmDialog } from 'vant';
import { useExamDetail } from '../../hooks/useExamDeatil';
import { useExamSystemVar } from '../../hooks/useExamSystemVar';
import CourseCartIconSrc from "@/assets/image/course/cartNew.png"
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { queryGoodslist } from '@/services/api/product';
import { CommentTypeEnum } from '@/services/api/comments';
import { isArray, isNullStringOrNullOrUnDef } from '@/utils/isUtils';
import { useComment } from '../CourseCommentWrapper/hooks/useComment';
import StreamCartIconSrc from "@/assets/image/stream/cart.png"
import { RoomStyleEnum } from '../../type';
import { useStorePopup } from '../../hooks/useStorePopup';
import CartShowcase from "./components/CartShowcase/index.vue"
import { useRecommendProduct } from './components/CartShowcase/hooks/useRecommendProduct';
import { isQWEnv } from '@/utils/envUtils';

interface CartShowcaseProps{
    /**是否显示推荐商品popup */
    cartShowcase:boolean
}

const props = withDefaults(defineProps<CartShowcaseProps>(),{
    cartShowcase:true
})


const { recommendProductInfoRef,checkRecommendProduct } = useRecommendProduct()

const { storePopupShowRef,setStorePopupShowStatus } = useStorePopup()
const {eventsPoolListRef} = useComment()
const {courseDetailReactive,examRoomConfigReactive} = useExamDetail()
const {examSystemVarReactive} = useExamSystemVar()
const isShowCartRef = ref(false)
const showRecommendProductPopoverRef = computed(()=>{
    return !isNullStringOrNullOrUnDef(recommendProductInfoRef.value.id )  
})
let checkCartDisplayTimer  = null
let checkRecommendProductTimer  = null

async function checkCartDisplay() {
    if ((!courseDetailReactive.exclusiveLinkUrl || (courseDetailReactive.exclusiveLinkUrl && !examSystemVarReactive.isOpenExclusive)) && examSystemVarReactive.isOpenMall) {
        if(isQWEnv()){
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



function jumpToExclusiveUrl(){
    showConfirmDialog({
        message:'是否跳转到专属链接？',
    })
    .then(() => {
        location.href = courseDetailReactive.exclusiveLinkUrl
    })
    .catch(() => {
    });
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
            else if(item.type == CommentTypeEnum.recommendProductChange && item.isUsed !== true){
                try{
                    if(checkRecommendProductTimer){
                        clearTimeout(checkRecommendProductTimer)
                        checkRecommendProductTimer= null
                    }
                    checkRecommendProductTimer = setTimeout(async()=>{
                        checkRecommendProduct()
                    },200)
                    item.isUsed = true
                }
                catch(e){}
            }
        })
    }
},{deep:true})
function openGoodsPopup(){
    setStorePopupShowStatus(true)
}
onMounted(()=>{
    nextTick(()=>{
        checkCartDisplay()
        checkRecommendProduct()
    })
})


</script>
<style lang="less" scoped>
    .cartIcon{
        cursor:pointer;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        margin: 0px 3px;
    }
    .cartIcon-stream{
        width: 52px;
        margin: 0px 3px;
        cursor:pointer;
    }
</style>