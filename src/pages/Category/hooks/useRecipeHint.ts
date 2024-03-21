import { ref,computed } from "vue";
export default function () {
    const recipeHint = ref<boolean>(true)
    const handleRecipeHint = ()=>{
        console.log('使用处方')
    }
    const sideBarStyle = computed(()=>{
        return {
            // height:!recipeHint.value?'calc(100vh * 0.88)':'calc(100vh * 0.88 - 122rpx)'
            height:!recipeHint.value?'100vh':'calc(100vh - 122rpx)'
        }
    })
    const goodsBarStyle = computed(()=>{
        return {
            // height:!recipeHint.value?'calc(100vh * 0.81)':'calc(100vh * 0.81 - 122rpx)'
            height:!recipeHint.value?'calc(100vh * 0.93)':'calc(100vh * 0.93 - 122rpx)'
        }
    })
    return {
        recipeHint,
        handleRecipeHint,
        sideBarStyle,
        goodsBarStyle
    }
}