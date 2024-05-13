import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import { categoryList } from "@/services/api/product";
import { isNullOrUnDef } from "@/utils/isUtils";
interface CateProps {
    type: 1 | 2;
    isAll?: boolean;
    spliceNum?: number;
    isFilterShow?:boolean;
}
export default function (props:CateProps) {
  const cateList = ref<any[]>([]);
  const getCateList = async () => {
    try {
      const params:any = {
        data: {
          type:props.type,
        },
      };
      let res = await categoryList(params);
      if(props.isFilterShow){
        res = res.filter((item:any) => item.isShow!=0)
      }
      if(props.spliceNum){
        cateList.value = res.splice(0,props.spliceNum)
      }else{
        cateList.value = res
      }
      if(props.isAll){
        cateList.value.unshift({
            id: '',
            name: '全部',
        })
      }
    } catch (e) {
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
        mask: true,
      });
    }
  };

  return {
    getCateList,
    cateList,
  };
}
