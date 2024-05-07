import { ref, reactive } from "vue";
import type { Ref } from "vue";
export default function (modal: Ref<any>) {
  const pageVo = reactive({
    current: 1,
    size: 30,
    total: 0,
  });
  const loading = ref<boolean>(false);
  const loadStatus = ref<"loading" | "noData">("loading");
  const cureData = ref<any>([
    {
      id: 1,
      type: "体质调理",
      img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
      name: "李红医生藏红花草本沐足包舒肝解气",
      stock: "2000",
      sale: "1000",
      price: "12.99",
    },
    {
      id: 2,
      type: "疗法类型",
      img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
      name: "艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
      stock: "2000",
      sale: "1000",
      price: "12.99",
    },
    {
      id: 3,
      type: "体质调理",
      img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
      name: "李红医生藏红花草本沐足包舒肝解气",
      stock: "2000",
      sale: "1000",
      price: "12.99",
    },
    {
      id: 4,
      type: "体质调理",
      img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
      name: "艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
      stock: "2000",
      sale: "1000",
      price: "12.99",
    },
    {
      id: 5,
      type: "疗法类型",
      img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
      name: "李红医生藏红花草本沐足包舒肝解气",
      stock: "2000",
      sale: "1000",
      price: "12.99",
    },
    {
      id: 6,
      type: "体质调理",
      img: "https://img2.baidu.com/it/u=3597756135,179698068&fm=253&app=120&size=w931&n=0&f=JPEG&fmt=auto?sec=1715101200&t=bd5af90967ad93f49b60c3655ad79a2c",
      name: "艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草asd艾草藏红花益母草老生姜泡脚药包助眠祛寒湿草",
      stock: 0,
      sale: "1000",
      price: "12.99",
    },
  ]);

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
    //   cureData.value = [...cureData.value, ...records];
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
  return {
    loading,
    loadStatus,
    cureData,
    getList,
    handleLoad,
  };
}
