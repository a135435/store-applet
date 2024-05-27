import { ref, reactive,type Ref } from "vue";
export default function (modal: Ref<any>) {
  const pageVo = reactive({
    current: 1,
    size: 20,
    total: 0,
  });
  const courseList = ref<any[]>([
    {
      id: 1,
      name: "张三",
      category:"刘梓妍",
      img:"https://img0.baidu.com/it/u=671112370,873229032&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1716915600&t=b32334ee170397264e143e4b068c1876",
    },
    {
      id: 2,
      name: "张三asdasdasdasdasdasdsadddddddddddddddddddddd张三asdasdasdasdasdasdsadddddddddddddddddddddd张三asdasdasdasdasdasdsadddddddddddddddddddddd",
      category:"刘梓妍asdasdasdasdasdasdasdasdasdasdasdasdasdas",
      img:"https://img0.baidu.com/it/u=671112370,873229032&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1716915600&t=b32334ee170397264e143e4b068c1876",
    },
    {
      id: 3,
      name: "张三",
      category:"刘梓妍asdasdasdasdasdasdasdasdasdasdasdasdasdas",
      img:"https://img0.baidu.com/it/u=671112370,873229032&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1716915600&t=b32334ee170397264e143e4b068c1876",
    },
    {
      id: 4,
      name: "张三",
      category:"刘梓妍",
      img:"https://img0.baidu.com/it/u=671112370,873229032&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1716915600&t=b32334ee170397264e143e4b068c1876",
    },
    {
      id: 5,
      name: "张三",
      category:"刘梓妍asdasdasdasdasdasdasdasdasdasdasdasdasdas",
      img:"https://img0.baidu.com/it/u=671112370,873229032&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1716915600&t=b32334ee170397264e143e4b068c1876",
    },
    {
      id: 6,
      name: "张三",
      category:"刘梓妍",
      img:"https://img0.baidu.com/it/u=671112370,873229032&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1716915600&t=b32334ee170397264e143e4b068c1876",
    },
    {
      id: 7,
      name: "张三",
      category:"刘梓妍",
      img:"https://img0.baidu.com/it/u=671112370,873229032&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1716915600&t=b32334ee170397264e143e4b068c1876",
    },
    {
      id: 8,
      name: "张三",
      category:"刘梓妍",
      img:"https://img0.baidu.com/it/u=671112370,873229032&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1716915600&t=b32334ee170397264e143e4b068c1876",
    },
    {
      id: 9,
      name: "张三",
      category:"刘梓妍",
      img:"https://img0.baidu.com/it/u=671112370,873229032&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1716915600&t=b32334ee170397264e143e4b068c1876",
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
        data: {},
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      //   let { records, total } = await cartPage(params);
      //   records = records.map((item) => {
      //     return {
      //       ...item,
      //       isCheck: false,
      //       disabled: item.isPublish !== 1 || item.availStocks == 0 || item.isSpecDeleted == 1,
      //     };
      //   });
      //   courseList.value = [...courseList.value, ...records];
      //   pageVo.total = Number(total);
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
    courseList.value = [];
    pageVo.current = 1;
    pageVo.total = 0;
    getList();
  };
  return {
    handleLoad,
    reloadData,
    loading,
    loadStatus,
    courseList,
  };
}
