import { ref } from "vue";
import { queryGoodsList } from "@/services/api/product";
export default function () {
    const loading = ref<boolean>(false)
    const cureData = ref<any[]>([])
    const getCureData = async () => {
        try {
            loading.value = true;
            const params = {
                data: {
                    type: 2
                },
                pageVO: {
                    current: 1,
                    size: 10,
                },
            };
            const { records } = await queryGoodsList(params);
            cureData.value = records;
        } catch (error) {
            uni.showToast({
                title: `获取失败：${error}`,
                mask: true,
                icon: "none",
            });
        } finally {
            loading.value = false
        }
    }
    return { loading, cureData, getCureData }
}