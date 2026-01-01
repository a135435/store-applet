import { ref } from "vue";
import { getSupplierStoreBySupplierId, type SupplierStoreDTO } from "@/services/api/supplierStore";

/**
 * 店铺信息 hook
 */
export default function useStoreInfo() {
	const storeInfo = ref<SupplierStoreDTO | null>(null);
	const loading = ref<boolean>(false);
	const error = ref<string | null>(null);

	/**
	 * 获取店铺信息
	 * @param supplierId 供应商ID
	 */
	const fetchStoreInfo = async (supplierId: string) => {
		if (!supplierId) {
			error.value = "供应商ID不能为空";
			return;
		}

		try {
			loading.value = true;
			error.value = null;
			const data = await getSupplierStoreBySupplierId({ supplierId });
			storeInfo.value = data;
		} catch (e: any) {
			error.value = e?.message || "获取店铺信息失败";
			storeInfo.value = null;
		} finally {
			loading.value = false;
		}
	};

	return {
		storeInfo,
		loading,
		error,
		fetchStoreInfo,
	};
}

