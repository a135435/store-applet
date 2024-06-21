import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import { categoryList } from "@/services/api/product";
import { isNullOrUnDef } from "@/utils/isUtils";
interface CateProps {
  isAll?: boolean;
  spliceNum?: number;
  isFilterShow?: boolean;
  modal:Ref<any>
}
export default function (props: CateProps) {
  const { modal,isAll,isFilterShow,spliceNum } = props
  const cateList = ref<any[]>([]);
  const getCateList = async () => {
    try {
      const params: any = {
        data: {
          type:modal.value.type,
        },
      };
      let res = await categoryList(params);
      if (isFilterShow) {
        res = res.filter((item: any) => item.isShow == 1);
      }
      if (spliceNum) {
        cateList.value = res.splice(0, spliceNum);
      } else {
        cateList.value = res;
      }
      console.log(cateList.value);
      if (isAll) {
        cateList.value.unshift({
          id: "",
          name: "全部",
        });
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
