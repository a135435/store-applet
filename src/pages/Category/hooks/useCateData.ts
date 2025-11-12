import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import allCateIcon from "@/static/images/category/allCate.png";
import { categoryList, dbCategoryList } from "@/services/api/product";
import { isNullOrUnDef } from "@/utils/isUtils";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"

interface CateProps {
  isAll?: boolean;
  spliceNum?: number;
  isFilterShow?: boolean;
  modal: Ref<any>;
  callback?: () => void;
  isShowLoading?: boolean;
  showAllHomeCategories?: boolean;
}

interface ReactiveInfo {
  patentId: string;
  childId: string;
  parentName: string;
}

// 完善 CategoryItem 类型定义
interface CategoryItem {
  id: string;
  name: string;
  parentId?: string;
  isShow?: number;
  sort?: number;
  children?: CategoryItem[];
  iconPath?: string;
  [key: string]: any;
}

// 处理后的分类项类型，包含必选的 parentId
interface ProcessedCategoryItem extends CategoryItem {
  parentId: string;
}

export default function useCateData(props: CateProps) {
  const distributionStore = useDistributionStoreWithoutSetup();
  const { modal, isAll, isFilterShow, spliceNum, callback, isShowLoading, showAllHomeCategories = true } = props;
  
  const cateList = ref<CategoryItem[]>([]);
  const tempCateInfo = reactive<ReactiveInfo>({
    patentId: "",
    childId: "",
    parentName: "全部",
  });
  
  const curChildrenCate = ref<CategoryItem[]>([]);

  const getCateList = async (callback?: () => void) => {
    try {
      if (isShowLoading) {
        uni.showLoading({
          title: "加载中",
          mask: true,
        });
      }

      const params: any = {
        data: {
          type: modal.value.type,
          ...(distributionStore.isDistributionScene ? { distributeId: distributionStore.distributorId } : {})
        },
      };

      const api = distributionStore.isDistributionScene ? dbCategoryList : categoryList;
      let res: CategoryItem[] = await api(params);

      if (isShowLoading) {
        uni.hideLoading();
      }

      // 处理返回数据，添加 parentId
      const processedData: ProcessedCategoryItem[] = res.map((item: CategoryItem) => ({
        ...item,
        parentId: item.id || '', // 确保 parentId 有值
      }));

      let finalData: CategoryItem[] = processedData;

      if (isFilterShow) {
        // 扁平化数据并过滤显示状态
        let flatArr = processedData.reduce((pre: CategoryItem[], item: ProcessedCategoryItem) => {
          pre.push(item);
          if (item.children && item.children.length) {
            // 为子分类也添加 parentId
            const childrenWithParentId = item.children.map(child => ({
              ...child,
              parentId: item.id
            }));
            pre = [...pre, ...childrenWithParentId];
          }
          return pre;
        }, []);

        // 按排序号降序排列
        flatArr.sort((a: CategoryItem, b: CategoryItem) => (b.sort || 0) - (a.sort || 0));
        
        // 过滤显示状态为1的分类
        flatArr = flatArr.filter((item: CategoryItem) => item.isShow === 1);

        if (showAllHomeCategories) {
          finalData = flatArr;
        } else if (spliceNum) {
          finalData = flatArr.slice(0, spliceNum);
        }
      }

      cateList.value = finalData;

      if (isAll) {
        cateList.value.unshift({
          id: "",
          name: "全部",
        } as CategoryItem);
      }

      callback && callback();
    } catch (e) {
      if (isShowLoading) {
        uni.hideLoading();
      }
      uni.showToast({
        title: `获取分类失败：${e}`,
        icon: "none",
        mask: true,
      });
    }
  };

  const initCateInfo = () => {
    getCateList(() => {
      const info = cateList.value.find((item: CategoryItem) => item.id === tempCateInfo.patentId) || {} as CategoryItem;
      tempCateInfo.parentName = info.name || "全部";
      
      if (info.children && info.children.length) {
        curChildrenCate.value = [
          {
            id: tempCateInfo.patentId,
            name: "全部",
            iconPath: allCateIcon,
          } as CategoryItem,
          ...(info.children || []),
        ];
      } else {
        curChildrenCate.value = [];
      }
      
      modal.value.cateId = tempCateInfo.childId;
      callback && callback();
    });
  };

  const handleParentClick = (id: string) => {
    const info = cateList.value.find((item: CategoryItem) => item.id === id) || {} as CategoryItem;
    tempCateInfo.parentName = info.name || "";
    tempCateInfo.patentId = id;
    
    if (info.children && info.children.length) {
      curChildrenCate.value = [
        {
          id,
          name: "全部",
          iconPath: allCateIcon,
        } as CategoryItem,
        ...(info.children || []),
      ];
    } else {
      curChildrenCate.value = [];
    }
    
    tempCateInfo.childId = id;
    loadData();
  };

  const handleChildClick = (id: string) => {
    tempCateInfo.childId = id;
    loadData();
  };

  const loadData = () => {
    modal.value.cateId = tempCateInfo.childId;
    callback && callback();
  };

  const resetCateSelection = () => {
    tempCateInfo.patentId = "";
    tempCateInfo.childId = "";
    tempCateInfo.parentName = "全部";
    curChildrenCate.value = [];
    modal.value.cateId = "";
  };

  return {
    cateList,
    curChildrenCate,
    getCateList,
    handleChildClick,
    handleParentClick,
    tempCateInfo,
    initCateInfo,
    resetCateSelection,
  };
}