import { getConfigMessage , addWxMsgHistory } from "@/services/api/system"
import type { systemConfigEnum } from "@/enum/systemConfigEnum";
import { ref } from "vue"
export default function useSubscribeMessage() {
interface ParamsIds{
    type:systemConfigEnum,      // 订阅模板信息key
    boundId:string|number,                    // 绑定id 订单相关是订单编号 售后是售后编号
    value?:string               // 订阅模板id
}
    const msgArr = ref([])

    const subscribeMessage = (paramsIds: ParamsIds[]) => {
        const types = paramsIds.map(item => item.type)
        return new Promise((resolve, reject) => {
            getConfigMessage({ data: { keyList: types } }).then((res) => {
                res.forEach(item=>{
                    const msgItem = paramsIds.find(param=> param.type == item.key )
                    msgItem.value = item.value
                    msgArr.value.push(msgItem)
                })
                
                const tmplIds = res.map((item) => item.value)
                wx.getSetting({
                    withSubscriptions: true,
                    success(res) {
                        // console.log(res,'用户设置信息')
                        const ids = res.subscriptionsSetting.itemSettings ? Object.keys(res.subscriptionsSetting.itemSettings) : [];
                        // 判断tmplIds中是否有和用户已订阅的消息模板id相同的
                        const isSubscribe = tmplIds.some((id) => ids.includes(id));
                        wx.requestSubscribeMessage({
                            tmplIds,
                            success: (res) => {
                                // res中是否有一个等于accept
                                const isAccept = Object.values(res).some((status) => status === 'accept');
                                let addData = []
                                tmplIds.forEach(element => {
                                    if (res[element] == 'accept' ) {
                                        addData.push(msgArr.value.find(item=>item.value == element ))
                                    }
                                });
                                
                                if (addData.length > 0) addWxMsgHistoryFn(addData)
                                if (!isSubscribe && isAccept) {
                                    uni.showToast({
                                        title: '订阅成功',
                                        icon: 'none',
                                        mask: true
                                    })
                                }
                                setTimeout(() => {
                                    resolve(res)
                                }, 500);
                            },
                            fail: (err) => {
                                console.log(err,'err'); 
                                reject(err)
                            }
                        })
                    },
                    fail(err) {
                        console.log(err,'用户设置信息errerr')
                        reject(err)
                    }
                })

            }).catch(err=>{
                reject(err)
            })

            const addWxMsgHistoryFn = (data)=>{
                addWxMsgHistory(data).catch(err=>{
                    console.log(err,'错误');
                })
            }

        })
    }
    return {
        subscribeMessage
    }
}