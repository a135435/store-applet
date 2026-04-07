/**
 * @module components/store/StorePopup/pages/EditAddress/hooks/useEditAddress
 * @description useEditAddress 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * useEditAddress 相关功能
 */

import { reactive } from "vue";

const addressRef = reactive({})

export default function useEditAddress(){

    const emit = (address)=>{
        Object.assign(addressRef, address)
    }


    return {
        addressRef,
        emit
    }
}