import { ref, reactive, watch } from "vue";
import type { Ref } from "vue";
import allCateIcon from "@/static/images/category/allCate.png";
import { categoryList , dbCategoryList } from "@/services/api/product";
import { isNullOrUnDef } from "@/utils/isUtils";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"

interface CateProps {
  isAll?: boolean;
  spliceNum?: number;
  isFilterShow?: boolean;
  modal: Ref<any>;
  callback?: () => void;
  isShowLoading?: boolean;
}
interface ReactiveInfo {
  patentId: string;
  childId: string;
  parentName: string;
}
export default function (props: CateProps) {
  const distributionStore = useDistributionStoreWithoutSetup();
  const { modal, isAll, isFilterShow, spliceNum, callback, isShowLoading } =
    props;
  const cateList = ref<any[]>([]);
  const tempCateInfo = reactive<ReactiveInfo>({
    patentId: "",
    childId: "",
    parentName: "全部",
  });
  //二级分类
  const curChildrenCate = ref<any[]>([]);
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
          ...(distributionStore.isDistributionScene ? {distributeId:distributionStore.distributorId} : {} )
        },
      };
      let api = distributionStore.isDistributionScene ? dbCategoryList : categoryList;
      let res = await api(params);
      if (isShowLoading) {
        uni.hideLoading();
      }
      res = res.map((item: any) => {
        return {
          ...item,
          parentId: item.id,
        };
      });
      if (isFilterShow) {
        //扁平化数据
        let flatArr = res.reduce((pre,item,index)=>{
          pre.push(item)
          if(item.children && item.children.length){
            pre = [...pre,...item.children]
          }
          return pre
        },[])
        flatArr.sort((a, b) => b.sort - a.sort)
        flatArr = flatArr.filter((item: any) => item.isShow == 1);
        if(spliceNum){
          res = flatArr.splice(0, spliceNum);
        }
      }
      cateList.value = res;
      if (isAll) {
        cateList.value.unshift({
          id: "",
          name: "全部",
        });
      }
      callback && callback();
    } catch (e) {
      if (isShowLoading) {
        uni.hideLoading();
      }
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
        mask: true,
      });
    }
  };
  function initCateInfo() {
    getCateList(() => {
      const info =
        cateList.value.find((item) => item.id === tempCateInfo.patentId) || {};
      tempCateInfo.parentName = info.name;
      //获取二级分类
      if (info.children && info.children.length) {
        //获取二级分类
        curChildrenCate.value = [
          {
            id: tempCateInfo.patentId,
            name: "全部",
            iconPath: allCateIcon,
          },
          ...(info.children || []),
        ];
      } else {
        curChildrenCate.value = [];
      }
      //添加参数id
      modal.value.cateId = tempCateInfo.childId;
      callback && callback();
    });
  }
  const handleParentClick = (id: string) => {
    const info = cateList.value.find((item) => item.id === id) || {};
    tempCateInfo.parentName = info.name;
    tempCateInfo.patentId = id;
    if (info.children && info.children.length) {
      //获取二级分类
      curChildrenCate.value = [
        {
          id,
          name: "全部",
          iconPath: allCateIcon,
        },
        ...(info.children || []),
      ];
    } else {
      curChildrenCate.value = [];
    }
    tempCateInfo.childId = id
    loadData()
  };
  const handleChildClick = (id: string) => {
    tempCateInfo.childId = id;
    loadData()
  };
  function loadData() {
    modal.value.cateId = tempCateInfo.childId;
    callback && callback();
  }
  return {
    cateList,
    curChildrenCate,
    getCateList,
    handleChildClick,
    handleParentClick,
    tempCateInfo,
    initCateInfo,
  };
}
