import { nextTick, onMounted, ref, watch } from "vue";
const btnWrapperDomRef = ref<HTMLElement>();
const btnWrapperHeightRef = ref(82); 
export function useBtnWrapperHeight(){
    // watch(btnWrapperDomRef,(newVal)=>{
    //     if(newVal){
    //         nextTick(()=>{
    //             btnWrapperHeightRef.value = btnWrapperDomRef.value?.offsetHeight || 0;
    //         })
    //     }
    // })
    return {
        btnWrapperDomRef,
        btnWrapperHeightRef
    }
}