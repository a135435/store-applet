/**
 * @module components/store/StorePopup/pages/GoodsList/hooks/useCateData
 * @description useCateData 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * useCateData 相关功能
 */

import { ref } from "vue";
import type { Ref } from "vue";
import { queryCategoryList } from "@/services/api/S/product";
interface CateProps {
  isAll?: boolean;
  spliceNum?: number;
  modal: Ref<any>;
}
export function useCateData(props: CateProps) {
  const { modal, isAll, spliceNum } = props;
  const cateList = ref<any[]>([]);
  const getCateList = async () => {
    try {
      const params: any = {
        data: {
          type: modal.value.type,
        },
      };
      let res = await queryCategoryList(params);
      if (spliceNum) {
        cateList.value = res.slice(0, spliceNum);
      } else {
        cateList.value = res;
      }
      if (isAll) {
        cateList.value.unshift({
          id: "",
          name: "全部",
        });
      }
    } catch (e) {
      console.warn(e);
    }
  };

  return {
    getCateList,
    cateList,
  };
}
