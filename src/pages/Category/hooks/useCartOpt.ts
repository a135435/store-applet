import { ref } from "vue";
import type { Ref } from "vue";
import { isNullOrUnDef } from "@/utils/isUtils";
import { cartDel, cartUpdateNumber, cartAdd } from "@/services/api/product";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"

export default function (goodsList: Ref<any[]>) {
    const distributionStore = useDistributionStoreWithoutSetup();
    const addCart = async (info: {
        productId: string;
        specId: string;
        isPres: 0 | 1;
        count: number;
    }) => {
        goodsList.value.forEach((item) => {
            if (item.id === info.productId) {
                if (isNullOrUnDef(item.purchaseCount)) {
                    item.purchaseCount = 0;
                }
                item.purchaseCount += info.count;
            }
        });
    };
    const updateCart = async (info: {
        productId: string;
        specId: string;
        number: number;
    }) => {
        try {
            uni.showLoading({
                title: "",
                mask: true,
            });
            const params = {
                productId: info.productId,
                specId: info.specId,
                number: info.number,
                sourceId:distributionStore.distributorId || 0
            };
            await cartUpdateNumber(params);
            uni.hideLoading()
            goodsList.value.forEach((item) => {
                if (item.id === info.productId) {
                    if (isNullOrUnDef(item.purchaseCount)) {
                        item.purchaseCount = 0;
                    }
                    item.purchaseCount += info.number;
                }
            });
        } catch (e) {
            uni.hideLoading()
            uni.showToast({
                title: `添加失败：${e}`,
                icon: "none",
                mask: true,
            });
        }
    };

    //购物车删除
    const delCart = async (info: { productId: string; specId: string }) => {
        try {
            uni.showLoading({
                title: "",
                mask: true,
            });
            await cartDel({
                ...info,
                sourceId:distributionStore.distributorId || 0
            });
            uni.hideLoading()
            goodsList.value.forEach((item) => {
                if (item.id === info.productId) {
                    item.purchaseCount = 0;
                }
            });
        } catch (e) {
            uni.hideLoading();
            uni.showToast({
                title: "删除失败！",
                mask: true,
                icon: "none",
            });
        }
    };
    return {
        addCart,
        updateCart,
        delCart,
    }
}