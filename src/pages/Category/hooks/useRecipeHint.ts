import { ref,computed } from "vue";
import { getPres } from "@/services/api/user";
export default function () {
    const recipeHintId = ref<string>(null)
    const handleRecipeHint = ()=>{
        uni.navigateTo({
           url:`/pages/User/prescription/prescrptionDetail?id=${recipeHintId.value}`  
        })
    }
    const getPresUse = async ()=>{
        try {
            const res = await getPres()
            recipeHintId.value = res.id
        } catch (error) {
          uni.showToast({
            title:`获取失败：${error}`,
            icon:'none',
            mask:true
          })
        }
    }
    const sideBarStyle = computed(()=>{
        return {
            // height:!recipeHint.value?'calc(100vh * 0.88)':'calc(100vh * 0.88 - 122rpx)'
            height:!recipeHintId.value?'100vh':'calc(100vh - 122rpx)'
        }
    })
    const goodsBarStyle = computed(()=>{
        return {
            // height:!recipeHint.value?'calc(100vh * 0.81)':'calc(100vh * 0.81 - 122rpx)'
            height:!recipeHintId.value?'calc(100vh * 0.93)':'calc(100vh * 0.93 - 122rpx)'
        }
    })
    return {
        recipeHintId,
        handleRecipeHint,
        sideBarStyle,
        goodsBarStyle,
        getPresUse,
    }
}