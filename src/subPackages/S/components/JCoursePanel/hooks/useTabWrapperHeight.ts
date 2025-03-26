import { nextTick, onMounted, ref, type Ref } from "vue";

interface useTabWrapperHeightParams{
    courseInfoDomRef:Ref<HTMLElement> | null
}

const DEFAULT_HEIGHT = 350

export function useTabWrapperHeight(params:useTabWrapperHeightParams){
    const tabContentWrapperHeightRef = ref(DEFAULT_HEIGHT)
    const {courseInfoDomRef} = params
    let innerPageHeight = 0
    function calcTabWrapperHeight(){
        try{
            const courseInfoDomHeight = courseInfoDomRef.value.offsetHeight;
            const _calc = innerPageHeight - courseInfoDomHeight - 44 - 8
            tabContentWrapperHeightRef.value = _calc>DEFAULT_HEIGHT?_calc:DEFAULT_HEIGHT
        }
        catch(e){
            tabContentWrapperHeightRef.value = DEFAULT_HEIGHT
        }
       
    }
    onMounted(()=>{
        nextTick(()=>{
            const _dom =  document.getElementsByClassName('main-layout-wrapper')[0] ||  document.getElementsByClassName('exam-layout-wrapper')[0]
            innerPageHeight = _dom?.offsetHeight
        })
    })
    return {
        calcTabWrapperHeight,
        tabContentWrapperHeightRef
    }
}