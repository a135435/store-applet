import { ref } from "vue";

export default function useCoupon() {
    const showCouponUseDialog = ref<boolean>(false)
    return {
        showCouponUseDialog
    }
}