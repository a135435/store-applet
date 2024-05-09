import { ref,computed } from "vue";
import { useRectInfo } from "@/hooks"
import { navigateTo } from '@/routes/utils/navigateUtils';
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
        console.log(1111)
        navigateTo({
            url:RouteName.Search
        })
    }
    return {
        customStyle,
        rectInfo,
        jumpSearch,
    }
}