import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user';
const userStore = useUserInfoStoreWithoutSetup();
import { findRemindExpirePoints, getAvailPoints , getPointChannel } from "@/services/api/integralStore"

import { ref } from "vue"
import { onLoad, onShow } from "@dcloudio/uni-app";


/**获取积分余额 渠道 过期提醒  */
export default function useIntegralInfo() {
    const hintText = ref('')
    // 获取积分过期提醒
    const getRemindExpirePoints = () => {
        findRemindExpirePoints().then(res => {
            hintText.value = res
        }).catch(err => {
            console.log(err, '获取积分提醒错误');
        })
    }
    onShow(() => {
        getRemindExpirePoints()
    })
    onLoad(()=>{
        getPointChannelFn()
    })

    const getBalance = ()=>{

    }
    const getPointChannelFn = ()=>{
        getPointChannel().then(res=>{
            // console.log(res,'积分渠道');
            
        }).catch(err=>{
            console.log(err,'获取积分渠道失败');
            
        })
    }
    
    return {
        hintText
    }

}