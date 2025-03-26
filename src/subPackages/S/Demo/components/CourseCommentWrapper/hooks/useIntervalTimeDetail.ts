import { SystemVarEnum } from "@/enum/S/systemVar";
import { getSystemVarValueByList } from "@/services/api/S/system";
import { ref } from "vue";



const frequencyLevelList = [3,5,10]
export function useIntervalTimeDetail(){
    const commentFrequencyInfoRef = ref({
        commentFrequency:10,
        commentPullMin:7000,
        commentPullMax:9000
    })
    function revertCommentFrequency(){
        commentFrequencyInfoRef.value = {
            commentFrequency:10,
            commentPullMin:7000,
            commentPullMax:9000
        }
    }
    function getCommentPullRange(frequency:number){
        let _range = [7000,9000]
        switch(frequency){
            case 3:
                _range = [1000,2000]
                break
            case 5:
                _range = [2000,4000]
                break
            case 10:
            default:
                _range = [7000,9000]
                break
        }
        return _range
    }
    async function getCommentFrequency() {
        try{
            const [ commentFrequencyResp ] = await getSystemVarValueByList([
                SystemVarEnum.commentFrequency,
            ])
            const _commentFrequency = Number(commentFrequencyResp.value)
            if(_commentFrequency && !isNaN(_commentFrequency)){
                if(frequencyLevelList.includes(_commentFrequency)){
                    const _range = getCommentPullRange(_commentFrequency)
                    commentFrequencyInfoRef.value = {
                        commentFrequency:_commentFrequency,
                        commentPullMin:_range[0],
                        commentPullMax:_range[1]
                    }
                }
                else{
                    revertCommentFrequency()
                }
            }
        }
        catch(e){
            revertCommentFrequency()
        }
    }
    return {
        commentFrequencyInfoRef,
        getCommentFrequency
    }
}