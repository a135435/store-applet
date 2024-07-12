import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
const userStore = useUserInfoStoreWithoutSetup();
import { findRemindExpirePoints, getAvailPoints , getPointChannel } from "@/services/api/integralStore"

import { ref } from "vue"
import { onLoad, onShow } from "@dcloudio/uni-app";


/**获取积分余额 渠道 过期提醒  */
export default function useIntegralInfo(isShow) {
    const hintText = ref('')
    // 获取积分过期提醒
    const getRemindExpirePoints = () => {
        if (!userStore.token) return
        findRemindExpirePoints().then(res => {
            hintText.value = res
        }).catch(err => {
            console.log(err, '获取积分提醒错误');
        })
    }
    onShow(() => {
        if (!isShow.value) return
        getRemindExpirePoints()
        getPointChannelFn()
    })

    const integralBalance = ref<number>(0)
    const getBalance = (id?:string)=>{
        if (!userStore.token) return

        getAvailPoints(id).then(res=>{
            console.log(res,'积分余额');
            integralBalance.value = res.points
        }).catch(err=>{

        })
    }
    // 获取积分渠道
    const  pointChannelData = ref([])
    const getPointChannelFn = ()=>{
        if (!userStore.token) return
        getPointChannel().then(res=>{
            console.log(res,'积分渠道');
            pointChannelData.value = res;
            getBalance( res.length > 0 ? '0' : '' )
        }).catch(err=>{
            uni.showToast({
                title: '获取积分渠道失败',
                icon: 'none',
                mask: true
            })
        })
    }
    
    return {
        hintText,
        pointChannelData,
        getBalance,
        integralBalance
    }

}