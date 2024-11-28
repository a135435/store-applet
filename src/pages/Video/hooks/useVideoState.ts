import { ref, reactive } from "vue";
import type { CartAddParams } from "@/services/api/product";
import { cartPreOrderAdd } from "@/services/api/product";
import { NonPres } from "@/services/api/Order";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { userInfoStore } from "@/stores/modules/user";
import { storeToRefs } from "pinia";
import useCommon from "@/hooks/useCommon";
/**
 * @description 视频状态管理
 */
export default function useVideoState() {
    return reactive({
		originList: [] as any, // 源数据
		displaySwiperList: [] as any, // swiper需要的数据
		displayIndex: 0, // 用于显示swiper的真正的下标数值只有：0，1，2。
		originIndex: 0, // 记录源数据的下标
		current: 0,
		oid: 0,
		showControls: "",
		toggleShow: true, // 显示面板
		videoContexts: [] as any,
		isFirstLoad: true,
		currentVideoDuration: 0, // 当前视频总播放时长
		nowPlayTime: 0, // 当前播放时间
		progress: 0, // 当前滑块的值
		isPlayend: false, // 是否播放结束
		isSliderIng: false, // 滑块是否正在拖动
    });
}
const { jumpToUrl } = useCommon()
const { token } = storeToRefs(userInfoStore());
/**
 * @description 视频商品下单
 */
const notPresOrder = async (info: any,goodsInfo:any) => {
  const params = {
    data: {
      cartItemVOList: [
        { 
          id: info.id,
          productId: info.productId,
          specId: info.specId,
          count: info.count,
          type:goodsInfo.type,
          version:goodsInfo.version,
          isVirtual:goodsInfo.isVirtual
        }
      ],
      payType: 1,
      money: Number(goodsInfo.price),
    },
  };
  const res = await NonPres(params);
  return res;
};
async function goodsBuy(goodsInfo){
	if (!goodsInfo.availStocks) {
		uni.showToast({
		  title: "库存不足!",
		  mask: true,
		  icon: "none",
		});
		return;
	  }
	  if (!token.value) {
		jumpToUrl("Login");
		return;
	  }
	uni.showLoading({ title: "", mask: true });
	try {
		const params:CartAddParams = {
			productId: goodsInfo.id,
			isPres: 0,
			count: 1,
			specId: goodsInfo.specId,
		}
		const res = await cartPreOrderAdd(params);
		let orderInfo;
		let baseUrl = RouteName.OrderConfirm;
		//进入结算流程
		const notPresRes = await notPresOrder({...res},goodsInfo);
		orderInfo = notPresRes;
		uni.hideLoading();
		const routeProps = {
		  orderInfo: encodeURIComponent(JSON.stringify(orderInfo)),
		  type: goodsInfo.type,
		  placeOrder: 0,
		};
		navigateTo({
			url: baseUrl,
			props: routeProps,
		});
	} catch (error) {
		uni.hideLoading();
		uni.showToast({
			title: `${error}`,
			icon: "none",
			duration: 2000,
		});
	}
}
export function useVideoBuy(){
	return {
		goodsBuy
	}
}
/** 视频数据 */
const state = reactive({
  collectionVideoList: [],
});
// const videoDataListRef = ref([])
export function useVideoData(){
	return {
		state
	}
}
	
