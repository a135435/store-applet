import { ref } from "vue";
import { swiperList } from "@/services/api/home";
import { useCommon } from "@/hooks";
export default function () {
    const { jumpToUrl } = useCommon()
    const swiperData = ref<any[]>([])
    const getSwiperData = async () => {
        try {
            const params = {
                CurrentPosition: 0
            }
            const res = await swiperList(params)
            swiperData.value = res
        } catch (error) {
            // uni.showToast({
            //     title: `获取失败：${error}`,
            //     icon: "none",
            //     mask:true
            // })
            console.log(`获取失败：${error}`)
        }
    }
    const handleSwiperClick = (item: any) => {
        if (item.redirect == 0) {
            return
        }
        jumpToUrl('GoodsDetail',{
            id: item.productId 
        })
    }
    return {
        swiperData,
        getSwiperData,
        handleSwiperClick,
    }
}