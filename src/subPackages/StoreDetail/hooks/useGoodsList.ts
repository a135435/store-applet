import { ref, reactive, type Ref, type ComputedRef } from "vue";
import { queryGoodslistSearch, type PageSearchProductRequest, type AppletProductEntityDTO } from "@/services/api/product";
import { GoodsSaleSceneEnum } from "@/enum/goodsTypeEnum";

/**
 * 商品列表 hook
 */
export default function useGoodsList(supplierIdRef: Ref<string> | ComputedRef<string>) {
	const goodsList = ref<AppletProductEntityDTO[]>([]);
	const loading = ref<boolean>(false);
	const error = ref<string | null>(null);
	const hasMore = ref<boolean>(true);

	const pageVO = reactive({
		current: 1,
		size: 20,
		total: 0,
	});

	/**
	 * 获取商品列表
	 * @param reset 是否重置列表
	 */
	const fetchGoodsList = async (reset: boolean = false) => {
		const supplierId = supplierIdRef.value;
		if (!supplierId) {
			error.value = "店铺ID不能为空";
			return;
		}

		if (reset) {
			pageVO.current = 1;
			goodsList.value = [];
			hasMore.value = true;
		}

		if (!hasMore.value || loading.value) {
			return;
		}

		try {
			loading.value = true;
			error.value = null;

			const params: PageSearchProductRequest = {
				data: {
					supplierId: supplierId,
					sellingScenario: GoodsSaleSceneEnum.Mall,
				},
				pageVO: {
					current: pageVO.current,
					size: pageVO.size,
				},
			};

			const result = await queryGoodslistSearch(params);

			if (result.records && result.records.length > 0) {
				if (reset) {
					goodsList.value = result.records;
				} else {
					goodsList.value.push(...result.records);
				}

				let current = Number((result.current || pageVO.current));

				pageVO.current = current + 1;
				pageVO.total = result.total || 0;
				hasMore.value = goodsList.value.length < pageVO.total;
			} else {
				hasMore.value = false;
			}
		} catch (e: any) {
			error.value = e?.message || "获取商品列表失败";
		} finally {
			loading.value = false;
		}
	};

	/**
	 * 加载更多
	 */
	const loadMore = () => {
		if (!loading.value && hasMore.value) {
			fetchGoodsList(false);
		}
	};

	/**
	 * 重置列表
	 */
	const resetList = () => {
		fetchGoodsList(true);
	};

	return {
		goodsList,
		loading,
		error,
		hasMore,
		pageVO,
		fetchGoodsList,
		loadMore,
		resetList,
	};
}

