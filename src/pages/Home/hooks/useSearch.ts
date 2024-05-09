import { ref,computed } from "vue";
import { useRectInfo } from "@/hooks"
import { navigateBack, navigateTo } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';
export default function () {
    const { rectInfo } = useRectInfo()
    const customStyle = computed(() => {
        return {
            paddingTop: `${rectInfo.value.mTSize}px`,
            paddingBottom: `${rectInfo.value.mBSize}px`,
            paddingLeft: `${rectInfo.value.mLSize}px`,
            paddingRight: `${rectInfo.value.rectbtnWidth + (rectInfo.value.mLSize * 2)}px`,
        }
    })
    const jumpSearch = ()=>{
        navigateTo({
            url:RouteName.Search
        })
    }
    const handleBack = ()=>{
        navigateBack()
    }
    return {
        customStyle,
        rectInfo,
        jumpSearch,
        handleBack,
    }
}