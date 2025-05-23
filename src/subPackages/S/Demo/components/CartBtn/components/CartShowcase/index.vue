<template>
    <div v-if='recommendProductInfoRef.id' class="recommendProductWrapper" @click.stop="clickRecommendProductHandler">
        <img :src="recommendProductInfoRef.imgSrc" alt="">
        <p class="product-title">{{ recommendProductInfoRef.title }}</p>
        <div class="amount-wrapper">
            <div v-if="recommendProductInfoRef.productType == 1">
                <span>￥</span>
                <span class="amount">{{ recommendProductInfoRef.price/100 }}</span>
            </div>
            <div v-else>
                <span class="amount">积分兑换</span>
            </div>
            <p v-if="recommendProductInfoRef.isActvity" class='actvity'>抢</p>
        </div>
    </div>
</template>
<script setup lang="ts">
import { watch } from 'vue';
import { useRecommendProduct } from './hooks/useRecommendProduct';
import { useComment } from '../../../CourseCommentWrapper/hooks/useComment';
import { isArray } from '@/utils/isUtils';
import { CommentTypeEnum } from '@/services/api/comments';
import { useStorePopup } from '@/views/Exam/hooks/useStorePopup';
import { convertIntegralType } from '@/utils/storeUtils';

const { storePopupRef} = useStorePopup()
const { recommendProductInfoRef,checkRecommendProduct } = useRecommendProduct()
const {eventsPoolListRef} = useComment()
// let checkRecommendProductTimer  = null

// watch(eventsPoolListRef,(newVal)=>{
//     if(isArray(newVal) && newVal.length){
//         newVal.forEach((item)=>{
//             if(item.type == CommentTypeEnum.recommendProductChange && item.isUsed !== true){
//                 try{
//                     if(checkRecommendProductTimer){
//                         clearTimeout(checkRecommendProductTimer)
//                         checkRecommendProductTimer= null
//                     }
//                     checkRecommendProductTimer = setTimeout(async()=>{
//                         checkRecommendProduct()
//                     },200)
//                     item.isUsed = true
//                 }
//                 catch(e){}
//             }
//         })
//     }
// },{deep:true})


function clickRecommendProductHandler(){
    storePopupRef.value.jumpPage("GoodsDetail",{
        id: recommendProductInfoRef.value.id,
        isIntegral: convertIntegralType(recommendProductInfoRef.value.productType),
    })
}
</script>
<style lang="less" scoped>
    .recommendProductWrapper{
        @wrapper-width : 100px;
        cursor: pointer;
        border-radius: 8px;
        background: #FFFFFF;
        padding:4px;
        width: @wrapper-width;
        img{
            border-radius: 8px;
            width: @wrapper-width;
            height: 107px;
            object-fit: contain;
        }
        .product-title{
            color: #333333;
            line-height: 12px;
            font-size: 13px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            margin: 4px 0px;
            width: @wrapper-width;
        }
        .amount-wrapper{
            background: url("@/assets/image/course/cartBg.png");
            background-size: 100% 100%;
            color:#fff;
            height: 24px;
            width: @wrapper-width;
            border-radius: 4px;
            line-height: 24px;
            font-size: 10px;
            padding: 0px 8px;
            box-sizing: border-box;
            display: flex;
            justify-content: space-between;
            .amount{
                font-size: 13px;
                flex:1
            }
            .actvity{
                font-size: 14px;
            }
        }
    }
</style>