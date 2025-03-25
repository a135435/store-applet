import { ref } from "vue";
import type { Ref } from "vue";
import {
	cartCountCartNumber,
} from "@/services/api/product";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"
type BtnStatus = "drug" | "save";
type BtnText = "开方购买" | "立即购买";
export default function () {
	const distributionStore = useDistributionStoreWithoutSetup();
	//购物车数量
	const cartNum = ref<number>(1);
	const tempCartNum = ref<number>(0);
	const showCartModal = ref<boolean>(false);
	const btnMap: Record<BtnStatus, BtnText> = {
		drug: "开方购买",
		save: '立即购买',
	  };
	const getCartCount = async () => {
		try {
			const res = await cartCountCartNumber({sourceId:distributionStore.distributorId || 0});
			tempCartNum.value = Number(res);
		} catch (e) {
			uni.showToast({
				title: `获取失败：${e}`,
				icon: "none",
				mask: true,
			});
		}
	};
	return {
		cartNum,
		tempCartNum,
		getCartCount,
		showCartModal,
		btnMap,
	};
}
