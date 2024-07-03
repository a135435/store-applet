import { ref, reactive,type Ref } from "vue";
import { queryPageSearchSgGmCourse } from "@/services/api/placeOrder";
export default function () {
  const pageVo = reactive({
    current: 1,
    size: 30,
    total: 0,
  });
  const groupList = ref<any[]>([
    {
      id:"1802610541684854785",
      webapp:'中国药材',
      dealer:"刘云松",
    },
    {
      id:"1802610541684854786",
      webapp:'中国药材佛山分公司',
      dealer:"刘云松sadasdas",
    },
    {
      id:"1802610541684854787",
      webapp:'中国药材广州分公司中国药材广州分公司中国药材广州分公司中',
      dealer:"刘云sddddddddddddddddddddddddddddddd松",
    },
  ]);
  const loading = ref<boolean>(false);
  const loadStatus = ref<"loading" | "noData">("loading");
  //获取列表
  const getList = async () => {
    try {
      loadStatus.value = "loading";
      loading.value = true;
      const params = {
        data: {
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
        let { records, total } = await queryPageSearchSgGmCourse(params);
        groupList.value = [...groupList.value, ...records];
        pageVo.total = Number(total);
    } catch (e) {
      uni.showToast({
        title: `获取失败：${e}`,
        icon: "none",
        mask: true,
      });
    } finally {
      loading.value = false;
      if (pageVo.current * pageVo.size >= pageVo.total) {
        loading.value = true;
        loadStatus.value = "noData";
        return;
      }
      loadStatus.value = "loading";
    }
  };

  //加载分页
  const handleLoad = () => {
    if (pageVo.current * pageVo.size < pageVo.total && !loading.value) {
      pageVo.current++;
      getList();
    }
  };
  const reloadData = () => {
    groupList.value = [];
    pageVo.current = 1;
    pageVo.total = 0;
    getList();
  };
  return {
    handleLoad,
    reloadData,
    loading,
    loadStatus,
    groupList,
  };
}
