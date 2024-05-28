import { ref } from "vue";
import { customerDrugAdd,customerDrugUpdate,customerDrugDelete } from '@/services/api/drugUser'
import { customerDrugDetails,customerDrugList } from '@/services/api/drugUser'
import { navigateBack } from '@/routes/utils/navigateUtils';

const customerList = ref<Array<any>>([])
const customerLoading = ref<boolean>(true)
const isPageList = ref<boolean>(false)
const customerId = ref<string|null>(null)
const customerUserDate = ref({})
// 列表
const getCustomerDrugList = async () => {
    try {
        customerLoading.value = true;
        uni.showLoading({
			title: "加载中...",
			mask: true,
		});
        const param = {data:{}}
        if(customerId.value) param.data['customerId'] = customerId.value
        const res = await customerDrugList(param);
        customerList.value = res
    } catch (e) {
        uni.showToast({
            title: `获取失败：${e}`,
            icon: "none",
            mask: true,
        });
    } finally {
        uni.hideLoading();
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
                    uni.showToast({
                        title: `删除失败：${e}`,
                        icon: "none",
                        mask: true,
                    });
                } finally {
                    uni.hideLoading();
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
        return res
    } catch (e) {
        uni.showToast({
            title: `获取失败：${e}`,
            icon: 'none',
            mask: true
        })
    } finally {
        uni.hideLoading(); 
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
        //   param.data['birthday'] = form.birthday+' 00:00:00'
        //   param.data['id'] = userId
          if(customerId.value) param.data['customerId'] = customerId.value
          await customerDrugUpdate({data:{...param.data,birthday:form.birthday+' 00:00:00',id:userId}})
        }else{
          await customerDrugAdd(param)
        }
        uni.showToast({
            title: "保存成功！",
            icon: "none",
            mask: true,
        });
        navigateBack()
        await getCustomerDrugList()
    } catch (e) {
        uni.showToast({
            title: `保存失败：${e}`,
            icon: 'none',
            mask: true,
            duration: 2500
        })
    } finally {
        uni.hideLoading();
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
        customerId
    };
}
