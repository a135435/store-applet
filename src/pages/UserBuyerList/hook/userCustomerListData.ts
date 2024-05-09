import { ref, reactive, computed } from "vue";
import { customerDrugAdd,customerDrugUpdate,customerDrugDelete } from '@/services/api/drugUser'
import { customerDrugDetails,customerDrugList } from '@/services/api/drugUser'


const customerList = ref<Array<any>>([])
// const customerList =[
//     {   id:123123,
//         name:'张山',
//         gender:'男',
//         birthday:'2000-12-12',
//         age:'18'
//     },
//     {   id:222222,
//         name:'李四',
//         gender:'男',
//         birthday:'2000-12-12',
//         age:'18'
//     },
//     {   id:334444,
//         name:'李华',
//         gender:'女',
//         birthday:'2000-12-12',
//         age:'18'
//     },
//     {   id:553333,
//         name:'小红',
//         gender:'女',
//         birthday:'2000-12-12',
//         age:'18'
//     },
//     {   id:12,
//         name:'小红',
//         gender:'女',
//         birthday:'2000-12-12',
//         age:'18'
//     },
//     {   id:13,
//         name:'小红',
//         gender:'女',
//         birthday:'2000-12-12',
//         age:'18'
//     },
//     {   id:14,
//         name:'小红',
//         gender:'女',
//         birthday:'2000-12-12',
//         age:'18'
//     },
//     {   id:15,
//         name:'小红',
//         gender:'女',
//         birthday:'2000-12-12',
//         age:'18'
//     },
//     {   id:16,
//         name:'小红',
//         gender:'女',
//         birthday:'2000-12-12',
//         age:'18'
//     },
//     {   id:17,
//         name:'小红',
//         gender:'女',
//         birthday:'2000-12-12',
//         age:'18'
//     }
// ]
const customerLoading = ref<boolean>(false)

const getCustomerDrugList = async () => {
    try {
        customerLoading.value = true
        const res = await customerDrugList();
        console.log(res,123123);
        // customerList.value = [res.data]
    } catch (e) {
        uni.showToast({
            title: `获取失败：${e}`,
            icon: "none",
            mask: true,
        });
    } finally {
        customerLoading.value = false;
    }
};
export function userCustomerListData(){
    return {
        getCustomerDrugList,
        customerList,
        customerLoading
    };
}
