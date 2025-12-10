import { GetOrderLogistics } from "@/services/api/Order";
const plugin = requirePlugin("logisticsPlugin");

export default function useLogisticsPlugin() {

    const getOrderLogistics =  (orderCode:string,orderDetailPath:string) => {
        uni.showLoading({
            title: '加载中...',
            mask: true,
        })
        GetOrderLogistics({orderCode,orderDetailPath}).then(res=>{
            console.log(res,'waybillToken');
            if(!res) throw new Error('微信凭证为空')
            const wxResponse = JSON.parse(res)
            const waybillToken = wxResponse.waybill_token
            plugin.openWaybillTracking({
                waybillToken
            });
        }).catch(err=>{
            uni.showToast({
                title: `获取微信凭证失败：${err}`,
                icon: 'none'
            })
        }).finally(()=>{
            uni.hideLoading();
        })
    }
    return {
        getOrderLogistics
    }
}