import {JRequest} from "@/services/index"
import {useUserStoreWithoutSetup} from "@/stores/S/user";
import type { SystemVarEnum } from "@/enum/S/systemVar";
import { sPlatformUrl } from "@/utils/S/urlUtils";
type GetSystemVarValueResponse = {
    "id":string,
    "createTime":string,
    "updateTime":string,
    "groupName":string,
    "configName":string,
    "key":SystemVarEnum,
    "value":string,
    "desc":string,
    "updateBy":string,
    "valueType":string
}

type SystemVarResponseHandlerResponse = {
    value:any
} & Omit<GetSystemVarValueResponse,'value'>

export function systemVarResponseHandler(response:GetSystemVarValueResponse):SystemVarResponseHandlerResponse{
    const _temp:SystemVarResponseHandlerResponse = {...response}
    switch(response.valueType){
        case 'boolean':
            _temp.value = response.value === 'true'?true:false;
            break;
        default:
            break
    }
    return _temp
}

const enum SystemApi{
    getSystemVarValue = "/systemConfig/getKey",
    getSystemVarValueByList = "/systemConfig/getKeys",
    getSystemVarValueByListDuringCdn = "/systemConfig/getKeyList",
    printLog = '/webLog/msg',
    uploadFile = '/upload/uploadFile',
    uploadOSSFile = '/upload/uploadOSSFile',
    getUserIpInfo = 'https://qifu.baidu.com/ip/local/geo/v1/district',
    getSystemConfig = '/config/r.json'
}

export async function getSystemVarValueByList(keyList:Array<SystemVarEnum>){
    return new Promise<Array<SystemVarResponseHandlerResponse>>((resolve,reject)=>{
        JRequest.get<Array<GetSystemVarValueResponse>>({
            url: sPlatformUrl(SystemApi.getSystemVarValueByListDuringCdn),
            params:{
                keys:keyList.join(',')
            },
            requestConfig:{
                skipTokenInvalidDialogShow:true
            }
        })
        .then(res=>resolve(res.map(item=>systemVarResponseHandler(item))))
        .catch(err=>reject(err))
    })
}

export function getUserIpInfo(){
    return JRequest.get<{
        "code": "Success",
        "data": {
          "continent": string,
          "country": string,
          "zipcode": string,
          "timezone": string,
          "accuracy":string,
          "owner": string,
          "isp": string,
          "source":string,
          "areacode":string,
          "adcode": string,
          "asnumber": string,
          "lat": string,
          "lng": string,
          "radius":string,
          "prov": string,
          "city": string,
          "district": string
        },
        "charge": boolean,
        "msg": string,
        "ip": string,
        "coordsys": string
      }>({
        url:sPlatformUrl(SystemApi.getUserIpInfo),
        requestConfig:{
            withToken:false,
            isReturnRawResponse:true,
            skipInterceptors:true
        }
    })
}
export function upsgloadImg({
    filePath
  }) {
    const userStore = useUserStoreWithoutSetup()
    const _token = userStore.token;
    return new Promise((resolve, reject) => {
      wx.uploadFile({
        url: `${sPlatformUrl(SystemApi.uploadOSSFile)}`, //仅为示例，非真实的接口地址
        filePath: filePath,
        name: 'file',
        header: {
          [import.meta.env.VITE_TOKEN_NAME]: _token
        },
        success(res) {
          const data = JSON.parse(res.data)
          if (res.statusCode != 200) {
            reject(data)
          }
          else {
            if (data.code != '200') {
              reject(data.message || data.data)
            }
            else {
              resolve(data.data)
            }
          }
        },
        
        fail(err) {
          reject(err)
        }
      })
    })
  }