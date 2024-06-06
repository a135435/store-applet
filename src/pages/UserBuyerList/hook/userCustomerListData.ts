import { ref } from "vue";
import { customerDrugAdd,orderCustomerDrugAdd,customerDrugUpdate,customerDrugDelete } from '@/services/api/drugUser'
import { customerDrugDetails,customerDrugList,orderCustomerDrugList } from '@/services/api/drugUser'
import { navigateBack } from '@/routes/utils/navigateUtils';

const customerList = ref<Array<any>>([])
const customerLoading = ref<boolean>(false)
const isPageList = ref<boolean>(false)
const customerType = ref<string>('customer') //区分用药人与代下单用药人 customer:用药人 
const customerUserDate = ref({})
// 列表
const getCustomerDrugList = async () => {
    try {
        customerLoading.value = true;
        uni.showLoading({
			title: "加载中...",
			mask: true,
		});
        let res;
        if(customerType.value != 'customer'){
            res = await orderCustomerDrugList({data:{}});
        }else{
            res = await customerDrugList({data:{}});
        }
        customerList.value = [...res]
        uni.hideLoading();
    } catch (e) {
        uni.hideLoading();
        uni.showToast({
            title: `获取失败：${e}`,
            icon: "none",
            mask: true,
        });
    } finally {
        customerLoading.value = false;
    }
};
// 删除
const customerDrugUserDelete = async (id:string) => {
    uni.showModal({
		title: '提示',
		content: '确定删除该用药人？',
		success: async function (res) {
			if (res.confirm) {
				try {
                    uni.showLoading({
                        title: "删除中...",
                        mask: true,
                    });
                    await customerDrugDelete(id);
                    uni.hideLoading();
                    uni.showToast({
                        title: "删除成功！",
                        icon: "none",
                        mask: true,
                    });
                    customerList.value = customerList.value.filter(customer => customer.id !== id);
                    if(!customerList.value.length){
                        customerUserDate.value = {}
                    }
                } catch (e) {
                    uni.hideLoading();
                    uni.showToast({
                        title: `删除失败：${e}`,
                        icon: "none",
                        mask: true,
                    });
                } finally {
                    customerLoading.value = false;
                }
			}
		}
	});
};
// 详情
const getCustomerDrugDetails = async(id:string)=>{
    try {
        uni.showLoading({
            title: "加载中...",
            mask: true,
        });
        const res =  await customerDrugDetails(id)
        uni.hideLoading(); 
        return res
    } catch (e) {
        uni.hideLoading(); 
        uni.showToast({
            title: `获取失败：${e}`,
            icon: 'none',
            mask: true
        })
    }
}
// 新增 修改
const handleCustomerDrug = async(form,type,userId)=>{
    try {
        uni.showLoading({
            title: "保存中...",
            mask: true,
        });
        const param = {
          data:{
            name:form.name,
            mobile:form.mobile,
            idNo:form.idNo,
            relation:form.relation,
          }
        }
        if(type == 'edit'){
            await customerDrugUpdate({data:{...param.data,birthday:form.birthday+' 00:00:00',id:userId}})
        }else{
            if(customerType.value != 'customer'){
               await orderCustomerDrugAdd(param);
            }else{
               await customerDrugAdd(param);
            }
        }
        uni.hideLoading();
        uni.showToast({
            title: "保存成功！",
            icon: "none",
            mask: true,
        });
        navigateBack()
        await getCustomerDrugList()
    } catch (e) {
        uni.hideLoading();
        uni.showToast({
            title: `保存失败：${e}`,
            icon: 'none',
            mask: true,
        })
    }
}
//存储需要的用药人
const customerDrugUserSave = async(item,type)=>{
    if(type == 'my') return
    customerUserDate.value = await customerDrugDetails(item.id) 
    navigateBack()
}

export function userCustomerListData(){
    return {
        getCustomerDrugList,
        customerDrugUserDelete,
        customerDrugUserSave,
        getCustomerDrugDetails,
        handleCustomerDrug,
        customerList,
        customerLoading,
        customerUserDate,
        isPageList,
        customerType
    };
}
