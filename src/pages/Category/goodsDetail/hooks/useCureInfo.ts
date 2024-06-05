import { ref ,computed} from "vue";
import type { Ref } from "vue";
export default function (goodsInfo:Ref<any>) {
    const tagList = computed(()=>{
        let list = goodsInfo.value.tag?goodsInfo.value.tag.split(','):[]
        return list.map((item,index)=>{
            return {name:item,id:index+1}
        })
    })
    return {
        tagList,
    }
}