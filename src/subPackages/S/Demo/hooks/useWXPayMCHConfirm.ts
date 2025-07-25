
import { decodeUrlMultipleTimes } from "@/utils/S/http/urlUtils";
import { ref } from "vue";
export function useWXPayMCHConfirm(){
    const isNotSupportRef = ref(false)
    async function confirmTransfer({mchId,appId,packageStr}){
        return new Promise((resolve,reject)=>{
            if (wx.canIUse('requestMerchantTransfer')) {
                wx.requestMerchantTransfer({
                  mchId,
                  appId,
                  package:  decodeUrlMultipleTimes(packageStr as string),
                  success: (res) => {
                    console.log('success:', res);
                    if (res.err_msg === 'requestMerchantTransfer:ok') {
                        resolve(true)
                      }
                      else if(res.err_msg === 'requestMerchantTransfer:fail'){
                        reject('领取失败')
                      }
                      else{
                        reject(res.err_msg)
                      }
                  },
                  fail: (res) => {
                    console.log('fail:', res);
                  },
                });
              } else {
                wx.showModal({
                  content: '你的微信版本过低，请更新至最新版本。',
                  showCancel: false,
                });
              }
        })
    }

    return {
        isNotSupportRef,
        confirmTransfer,
    }
}
   