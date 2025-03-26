import { getRandomValByRange } from "@/utils/S/commonUtils"
import { useExamDetail } from "@/pages/S/Demo/hooks/useExamDeatil"
import { ref } from "vue"

const randomUserCountRef = ref(0)
export function useCourseVirtualNumber(){
    const {courseDetailReactive} = useExamDetail()
    let timer = null
    function stopTimer(){
        if(timer){
            clearInterval(timer)
        }
    }
    function startTimer(){
        stopTimer()
        timer = setInterval(()=>{
            if(randomUserCountRef.value == 0){
                randomUserCountRef.value = getRandomValByRange(courseDetailReactive.minVirtualNum,courseDetailReactive.maxVirtualNum)
            }
            else{
                const diff = courseDetailReactive.maxVirtualNum - courseDetailReactive.minVirtualNum
                const min = Math.abs(randomUserCountRef.value-getRandomValByRange(0,100))
                randomUserCountRef.value = getRandomValByRange(min>=courseDetailReactive.maxVirtualNum?courseDetailReactive.maxVirtualNum:min,courseDetailReactive.maxVirtualNum)
            }
        },3000)
    }
    return {
        startCalcCourseVirtualNumberTimer:startTimer,
        stopCalcCourseVirtualNumberTimer:stopTimer,
        randomUserCountRef,
        courseMinVirtualNum:courseDetailReactive.minVirtualNum,
        courseMaxVirtualNum:courseDetailReactive.maxVirtualNum
    }
}