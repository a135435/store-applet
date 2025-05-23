import { nextTick, ref } from "vue";
import { type RecommendProductInfo } from "../type";
import { getRecommendProduct } from "@/services/api/product";
import { useExamDetail } from "@/views/Exam/hooks/useExamDeatil";
import { getProductDisplayName } from "@/utils/storeUtils";


const initRecommendProductInfo:RecommendProductInfo = {
    id:'',
    imgSrc:'',
    title:'',
    price:0,
    showTime:5,
    productPosition:1,
    isActvity:false,
    productType:2
}


const recommendProductInfoRef = ref<RecommendProductInfo>({...initRecommendProductInfo})
let showTimer = null
export function useRecommendProduct(){
    const {courseDetailReactive} = useExamDetail()
    async function checkRecommendProduct() {
        if(courseDetailReactive.playType != 1 ){
            return
        }
        try {
            const resp = await getRecommendProduct(courseDetailReactive.courseTplId)
            if(resp.isRecommend == 1){
                recommendProductInfoRef.value = {
                    id:resp.productId,
                    imgSrc:resp.firstImg,
                    title: getProductDisplayName(resp),
                    price:resp.appletProductSpecDTOList[0].activityPrice?resp.appletProductSpecDTOList[0].activityPrice:resp.appletProductSpecDTOList[0].price,
                    showTime:resp.productShowTime,
                    productPosition:resp.productPosition,
                    isActvity:resp.appletProductSpecDTOList[0].activityPrice?true:false,
                    productType:resp.productType
                }
                nextTick(()=>{
                    startShowCountDownTimer()
                })
            }
            else{
                resetRecommendProductInfo()
            }
           
        }
        catch (e) {

        }
    }

    function resetRecommendProductInfo(){
        recommendProductInfoRef.value = {
            ...initRecommendProductInfo
        }
    }

    function startShowCountDownTimer(){
        if (showTimer) {
            clearTimeout(showTimer)
            showTimer = null
        }
        //不为0时开启自动关闭倒计时
        if(recommendProductInfoRef.value.showTime){
            showTimer = setTimeout(() => {
                resetRecommendProductInfo()
            }, recommendProductInfoRef.value.showTime * 1000)
        }
    }
    return {
        recommendProductInfoRef,
        checkRecommendProduct,
        startShowCountDownTimer,
        resetRecommendProductInfo
    }
}


