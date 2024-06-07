import { ref ,computed} from "vue";
import type { Ref } from "vue";
export default function (goodsInfo:Ref<any>) {
    const showExpressTip = ref<boolean>(false)
    const tagList = computed(()=>{
        let list = goodsInfo.value.tag?goodsInfo.value.tag.split(','):[]
        console.log(list,'======');
        return list.map((item,index)=>{
            return {name:item,id:index+1}
        })
    })
    const expressTagList = computed(()=>{
        return [
            {
                name:'支持物流代收',
                id:1
            },
            {
                name:'支持定金支付',
                id:2
            },
        ]
    })
    return {
        tagList,
        expressTagList,
        showExpressTip,
    }
}