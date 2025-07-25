import {getRewardInfo,findMemberHb, type FindMemberHbItem} from "@/services/api/S/memberHB"
import { ref,computed } from "vue"
import { useUserStoreWithoutSetup } from "@/stores/S/user"
import { useWXPayMCHConfirm } from "@/pages/S/Demo/hooks/useWXPayMCHConfirm"
import { useMessages } from "@/hooks/S/useMessage"
import { isArray } from "@/utils/isUtils"

const userStore = useUserStoreWithoutSetup()
const dataListRef = ref<Array<FindMemberHbItem>>([])
const isDataLoading = ref(false)
const { confirmTransfer, isNotSupportRef } = useWXPayMCHConfirm()
const messages = useMessages()

export function useHbCenter(){
    /** 加载数据 */
    async function loadHbData(){
        try{ 
            isDataLoading.value = true
            dataListRef.value = await findMemberHb()
        }
        catch(e){}
        finally{
            isDataLoading.value = false
        }
    }
    const isCanAutoConfirmComputed = computed(()=>{
        return isArray(dataListRef.value) && dataListRef.value.length && dataListRef.value[0].status == 11
    })
    /** 点击自动领取 */
    async function handleAutoConfirmClick(courseId?: string){
        if(isCanAutoConfirmComputed.value){
            // 如果传入了课程ID，需要匹配才触发
            if(courseId && dataListRef.value[0].courseId !== courseId){
                return
            }
            await handleConfirmClick(dataListRef.value[0])
        }
        else{
            messages.createMessageError('暂无奖励可领取')
        }
    }   
    /** 点击领取 */
    async function handleConfirmClick(data: FindMemberHbItem) {
        if (data.status == 11) {
            try {
                try {
                    await confirmTransfer({
                        mchId: data.mchId,
                        packageStr: data.pageInfo,
                        appId: userStore.officialState.appId
                    })
                }
                catch (e) {
                    messages.createMessageError(e)
                    return
                }
                console.log('领取成功')
                await getRewardInfo(data.hbRecordId)
                messages.createMessageSuccess('领取成功')
                // 刷新数据
                await loadHbData()
            }
            catch (e) {
                messages.createMessageError(e)
                return
            }
        }
    }
    return {
        loadHbData,
        handleAutoConfirmClick,
        isCanAutoConfirmComputed
    }
}

