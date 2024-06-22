import { getConfigMessage } from "@/services/api/system"
import type { systemConfigEnum } from "@/enum/systemConfigEnum"
export default function useSubscribeMessage() {
    const subscribeMessage = (paramsIds: systemConfigEnum[]) => {
        return new Promise((resolve, reject) => {
            getConfigMessage({ data: { keyList: paramsIds } }).then((res) => {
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
                                // console.log(res,'res');
                                // res中是否有一个等于accept
                                const isAccept = Object.values(res).some((status) => status === 'accept');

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
                                // console.log(err,'err'); 
                                reject(err)
                            }
                        })
                    },
                    fail(err) {
                        // console.log(err,'用户设置信息errerr')
                        reject(err)
                    }
                })

            }).catch(err=>{
                reject(err)
            })


        })
    }
    return {
        subscribeMessage
    }
}