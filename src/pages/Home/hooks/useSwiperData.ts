import { ref } from "vue";
import { swiperList } from "@/services/api/home";
import { useCommon } from "@/hooks";
type Position = 1 | 2 | 3 | 5;
interface Params {
  CurrentPosition: Position;
}
export default function () {
  const { jumpToUrl } = useCommon();
  const swiperData = ref<any[]>([]);
  const getSwiperData = async (position: Position) => {
    try {
      const params: Params = {
        CurrentPosition: position,
      };
      const res = await swiperList(params);
      swiperData.value = res;
    } catch (error) {
      // uni.showToast({
      //     title: `获取失败：${error}`,
      //     icon: "none",
      //     mask:true
      // })
      console.log(`获取失败：${error}`);
    }
  };
  const handleSwiperClick = (item: any) => {
    if (item.redirect == 0) {
      return;
    }
    jumpToUrl(item.redirect == 2 ? "ContentArticleDetail" : "GoodsDetail", {
      id: item.redirect == 2 ? item.articleId : item.productId,
    });
  };
  return {
    swiperData,
    getSwiperData,
    handleSwiperClick,
  };
}
