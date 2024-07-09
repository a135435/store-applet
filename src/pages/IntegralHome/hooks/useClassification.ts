import { pointProductPage , categoryList } from "@/services/api/product"
import { onLoad } from "@dcloudio/uni-app";
import integralImg from "@/static/images/integralHome/integral.png"
import canConvert from "@/static/images/integralHome/canConvert.png"

import { ref } from "vue"
 
export default function useClassification(){
    onLoad(()=>{
        getcategoryListFn()
    })
    const categoryData = ref([
        // {
        //     id:'0',
        //     iconPath:integralImg,
        //     name:'赚积分'
        // },
        {
            id:'1',
            iconPath:canConvert,
            name:'我能兑'
        }
    ])
    // 获取积分分类列表
    const getcategoryListFn = ()=>{
        categoryList({data:{type:4}}).then(res=>{
            console.log(res ,'分类列表');   
            categoryData.value.push(...res)         
        }).then(err=>{
            console.log(err);
            
        })
    }


    return{
        categoryData,
    }
}