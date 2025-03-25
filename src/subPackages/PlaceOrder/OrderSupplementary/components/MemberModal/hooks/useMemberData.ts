import { ref, reactive,type Ref } from "vue";
import { queryPageSearchSgGmMember } from "@/services/api/placeOrder";
export default function (modal: Ref<any>) {
  const pageVo = reactive({
    current: 1,
    size: 30,
    total: 0,
  });
  const memberList = ref<any[]>([]);
  const loading = ref<boolean>(false);
  const loadStatus = ref<"loading" | "noData">("loading");
  //获取列表
  const getList = async () => {
    try {
      loadStatus.value = "loading";
      loading.value = true;
      const params = {
        data: {
          keyword:modal.value.keyword,
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
        let { records, total } = await queryPageSearchSgGmMember(params);
        memberList.value = [...memberList.value, ...records];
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
    memberList.value = [];
    pageVo.current = 1;
    pageVo.total = 0;
    getList();
  };
  return {
    handleLoad,
    reloadData,
    loading,
    loadStatus,
    memberList,
  };
}
