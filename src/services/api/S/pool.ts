import { isString } from "@/utils/isUtils";
import { JRequest } from "@/services/index";

import { getdpCosDomainfix } from "@/utils/S/urlUtils";
const enum PoolApiEnum {
    newSendLog= "/oauth/complaintRecord/add"
}
// function getdpCosDomainfix(apiPrefix,url){
//     if(isString(apiPrefix.value) && apiPrefix.value){
//         return `https://admin-test-api.jiuwei.cloud${url}`
//         // return `${apiPrefix}${url}`
//     }else{
//         return `${import.meta.env.VITE_CUSTTOMER_CS_DOMIAN_API}${url}`
//     }
// }
export async function newSndComplain(apiPrefix,params) {
    return JRequest.post({
      url: getdpCosDomainfix(PoolApiEnum.newSendLog),
      params:params,
    });
}