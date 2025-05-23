import { ref } from "vue";

const storePopupShowRef = ref<boolean>(false)
const storePopupRef = ref()
export function useStorePopup(){

    function setStorePopupShowStatus(status:boolean){
        storePopupShowRef.value = status
    }

    return {
        storePopupShowRef,
        setStorePopupShowStatus,
        storePopupRef
    }
}