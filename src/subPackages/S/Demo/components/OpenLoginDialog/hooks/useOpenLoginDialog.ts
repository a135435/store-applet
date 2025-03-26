import { ref } from "vue";



const openLoginDialogShowRef = ref(false)
export function useOpenLoginDialog(){
    function changeOpenLoginDialogShow(status:boolean){
        openLoginDialogShowRef.value = status
    }
    return {
        changeOpenLoginDialogShow,
        openLoginDialogShowRef
    }
}