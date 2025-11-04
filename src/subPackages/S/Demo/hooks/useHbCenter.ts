import {getRewardInfo,findMemberHb, type FindMemberHbItem} from "@/services/api/S/memberHB"
import { ref,computed } from "vue"
import { useUserStoreWithoutSetup } from "@/stores/S/user"
import { useWXPayMCHConfirm } from "@/subPackages/S/Demo/hooks/useWXPayMCHConfirm"
import { useMessages } from "@/hooks/S/useMessage"
import { isArray } from "@/utils/isUtils"

const userStore = useUserStoreWithoutSetup()
const dataListRef = ref<Array<FindMemberHbItem>>([])
const isDataLoading = ref(false)
const isShowPopupRef = ref(false)
const { confirmTransfer, isNotSupportRef } = useWXPayMCHConfirm()
const {createMessageError,createMessageSuccess} = useMessages()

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
            createMessageError('暂无奖励可领取')
            return;
        }
        
        // 循环查找匹配的课程ID
        const targetItem = dataListRef.value.find(item => 
            (!courseId || item.courseId === courseId) && item.status == 11
        );
        
        if (targetItem) {
            await handleConfirmClick(targetItem);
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
                    createMessageError(e)
                    return
                }
                console.log('领取成功')
                await getRewardInfo(data.hbRecordId)
                createMessageSuccess('领取成功')
                isShowPopupRef.value = false
                // 刷新数据 防止数据延迟
                setTimeout(async() => {
                    await loadHbData()
                }, 1000);
            }
            catch (e) {
                createMessageError(e)
                return
            }
        }
    }
    return {
        loadHbData,
        handleAutoConfirmClick,
        handleConfirmClick,
        dataListRef,
        isDataLoading,
        isShowPopupRef,
        isCanAutoConfirmComputed
    }
}

