import { PrescriptionToEditPres } from "@/services/api/prescription";
import { redirectTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
export default function useConfirmOrder(){

    
    
    /** 处方药去开处方 */
    const toEditPrescription = (orderCode: string) => {
        PrescriptionToEditPres(orderCode).then(res => {
            console.log(res);
            if(res.isSelfDevSystem == 1){
                redirectTo({
                    url: RouteName.Prescription,
                    props: {
                        src: res.presLink
                    }
                })
            }else{
                redirectTo({
                    url: RouteName.Prescription,
                    props: {
                        src: res.appletCartItemDTOS
                    }
                })
            }

        }).catch(err => {
            uni.showToast({
                title: `获取处方失败:${err}`,
                icon: 'none'
            })
        }).finally(() => {
            uni.hideLoading()
        })
    }
    return {
        toEditPrescription
    }
}
