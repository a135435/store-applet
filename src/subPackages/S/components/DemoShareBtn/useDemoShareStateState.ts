import { getActivityId } from "@/services/api/S"
import { useUserStore } from "@/stores/S/user"
import { computed, ref } from "vue"

const userStore = useUserStore()
const isQWCodeAuthRef = ref<-1 | 0 | 1>(-1)
const isSetActiveIdRef = ref(false)
const isQWCourseComputed = computed(()=>{
    try{
      return userStore.officialState.createType == 'qw' ? true : false
    }
    catch(e){
      return false
    }
  })

 let isLoading = false 
export function useDemoShareStateState(){
    function setIsQWCodeAuthRef(value:-1 | 0 | 1){
        isQWCodeAuthRef.value  = value
    }
    function initIsQWCodeAuthRef(){
        isQWCodeAuthRef.value = -1
    }
    function setisSetActiveIdRef(value:boolean){
        isSetActiveIdRef.value  = value
    }

    async function updateShareActivityId(){
        if(isLoading || isSetActiveIdRef.value){
            return
        }
        try{
            isLoading = true
            const activityId = await getActivityId()
            wx.updateShareMenu({
              activityId,
              isPrivateMessage:true,
              success:()=>{
                setisSetActiveIdRef(true)
              },
              fail:(err)=>{
                // uni.showToast({
                //   title:'【5002】- 该次分享非私密消息',
                //   icon:'none'
                // })
                setisSetActiveIdRef(true)
              }
            })
          }
          catch(e){
            // uni.showToast({
            //   title:'【5001】- 该次分享非私密消息',
            //   icon:'none'
            // })
            setisSetActiveIdRef(true)
          }
          finally{
            isLoading = false
          }
         
    }


    return {
        isQWCourseComputed,
        isQWCodeAuthRef,
        initIsQWCodeAuthRef,
        setIsQWCodeAuthRef,
        isSetActiveIdRef,
        setisSetActiveIdRef,
        updateShareActivityId
    }

}