import { getAvailPoints } from "@/services/api/integralStore"
import { ref,type Ref } from "vue";
export default function (modal:Ref<any>) {
    const points = ref<number>(0)
    const getPoints = async (callback:()=>void) => {
        try {
          const res = await getAvailPoints(modal.value.channelId)
          points.value = res.points || 0
          callback && callback()
        } catch (error) {
            uni.showToast({
                title: `获取失败${error}`,
                icon: "none",
                mask:true
            })
        }
    }
    return {
        getPoints,
        points,
    }
}