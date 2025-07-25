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
    const isCanAutoConfirmComputed = computed(() => {
        return (courseId) => { 
            if (!isArray(dataListRef.value) || !dataListRef.value.length) {
                return false;
            }
            
            return dataListRef.value.some(item => 
                (!courseId || item.courseId == courseId) && item.status == 11
            )
        };
    }); 
    /** 点击自动领取 */
    async function handleAutoConfirmClick(courseId?: string){
        if (!isArray(dataListRef.value) || !dataListRef.value.length) {
            // messages.createMessageError('暂无奖励可领取');
            return;
        }
        
        // 循环查找匹配的课程ID
        const targetItem = dataListRef.value.find(item => 
            (!courseId || item.courseId === courseId) && item.status == 11
        );
        
        if (targetItem) {
            await handleConfirmClick(targetItem);
        } else {
            // messages.createMessageError('暂无奖励可领取');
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

