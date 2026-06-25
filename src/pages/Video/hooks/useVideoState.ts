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
    },
  };
  const res = await NonPres(params);
  return res;
};
async function goodsBuy(goodsInfo){
	// 下单拦截：因微信小程序限制，保健品等商品禁止线上交易
	uni.showModal({
		title: '提示',
		content: '仅供商品展示，如需购物请前往线下门店购买',
		showCancel: false,
		confirmText: '我知道了'
	});
	return;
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
		let orderInfo;
		let baseUrl = RouteName.OrderConfirm;
		//进入结算流程
		const notPresRes = await notPresOrder({...params},goodsInfo);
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
/** 跳转详情，视频列表数据 */
const videoDetailsList = reactive({
  collectionVideoList: [],
});
/** 视频推荐/关注/收藏数据 */
const state = reactive({
	recommendVideoList: [],
	followVideoList: [],
	collectionList: [],
});

/** 更新推荐页关注状态
 * @param publisherId 发布者Id
 * @param isFollow 是否关注,
 */
function updateRecommendVideoList(publisherId,isFollow:boolean) {
	state.recommendVideoList.forEach(item => {
		if (item.publisherId === publisherId) {
		  item.isFollowed = isFollow;
		}
	});
}

/** 存放取消关注ID */
const followVideoId = ref([])

/** 更新是否有取消关注数组
 * @param publisherId 发布者Id
 */
function updateFollowVideoId(publisherId) {
	const index = followVideoId.value.indexOf(publisherId); // 找到索引
	if (index !== -1) {
		followVideoId.value.splice(index, 1)
	} 
	else {
		followVideoId.value.push(publisherId);
	}
}
/** 更新收藏tab列表
 * @param data 视频对象
 * @param isCollect 是否收藏,
 */
function updateCollectionData(data,isCollect) {
	const index = state.collectionList.findIndex(item => item.id === data.id);
	if(index == -1 && isCollect){
		state.collectionList.unshift(data);
	}
	if(index != -1 && !isCollect){
		state.collectionList.splice(index, 1);
	}
}
// const videoDataListRef = ref([])
export function useVideoData(){
	return {
		videoDetailsList,
		state,
		followVideoId,
		updateFollowVideoId,
		updateCollectionData,
		updateRecommendVideoList
	}
}
	
