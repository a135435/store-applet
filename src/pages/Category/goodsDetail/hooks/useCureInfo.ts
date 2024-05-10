import { ref ,computed} from "vue";
import type { Ref } from "vue";
export default function (goodsInfo:Ref<any>) {
    const tagList = computed(()=>{
        let list = goodsInfo.value.tag?goodsInfo.value.tag.split(','):[]
        console.log(list)
        return list.map((item,index)=>{
            return {name:item,id:index+1}
        })
    })
    const handleCureCommit = ()=>{
        console.log('提交需求')
    }
    return {
        tagList,
        handleCureCommit
    }
}