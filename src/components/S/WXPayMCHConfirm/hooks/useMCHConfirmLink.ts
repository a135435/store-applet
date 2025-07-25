import { SystemVarEnum } from "@/enum/S/systemVar"
import { getSystemVarValueByList } from "@/services/api/S/system";
import { isString } from "@/utils/isUtils"
import { ref } from "vue"

let verifyDomain = ''
const isConfirmUrlLoadingRef = ref(false) 
const MCHConfirmLinkRef = ref('')
async function getMCHConfirmLink(){
    if(isConfirmUrlLoadingRef.value){
        return
    }
    try{
        isConfirmUrlLoadingRef.value = true
        if(!verifyDomain){
            verifyDomain = await getVerifyDomain()
        }
        MCHConfirmLinkRef.value = `${location.origin.replace(location.origin,verifyDomain)}${location.pathname.replace(location.pathname,'/transConfirm')}${location.search}`
        return true
    }
    catch(e){
        return false
    }
    finally{
        isConfirmUrlLoadingRef.value = false
    }
  
}

async function getVerifyDomain() {
    let _domain = ''
    try{
       const [verifyReceiptDomainResp] =  await getSystemVarValueByList([SystemVarEnum.verifyReceiptDomain])
       const _temp = verifyReceiptDomainResp.value
       _domain = (isString(_temp) && _temp) ? _temp : location.origin
    }
    catch(e){
        _domain = location.origin
    }
    return _domain
}

export function useMCHConfirmLink(){
    return {
        MCHConfirmLinkRef,
        getMCHConfirmLink,
        isConfirmUrlLoadingRef
    }
}