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