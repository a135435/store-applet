import { ref } from "vue";
import type { Ref } from "vue";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
import {
	cartCountCartNumber,
} from "@/services/api/product";
export default function (goodsInfo: Ref<any>) {
	//购物车数量
	const cartNum = ref<number>(1);
	const tempCartNum = ref<number>(0);
	const showCartModal = ref<boolean>(false);
	const getCartCount = async () => {
		try {
			const res = await cartCountCartNumber();
			tempCartNum.value = res;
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
	};
}
