import Aegis from 'aegis-mp-sdk';
let traceInstance:Aegis
export function useTrace(){
    function initTrace(){
        try{
            traceInstance = new Aegis({
                id: '5GOjPie1Ym5ZJbJO0q', // 上报 id
                uin: '', // 用户唯一 ID（可选）
                reportApiSpeed: true, // 接口测速
                spa: true, // spa 应用页面跳转的时候开启 pv 计算
                hostUrl: 'https://rumt-zh.com'
            });
        }
        catch(e){

        }
       
    }
    function pushCustomerErrorLog(content:string) {
        if(!traceInstance){
            return
        }
        try{
            traceInstance.reportEvent({
                name:content,
                ext1:'自定义异常上报'
            })
        }
        catch(e){}
    }
    return {
        initTrace,
        traceInstance,
        pushCustomerErrorLog
    }
}