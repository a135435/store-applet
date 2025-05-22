import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import { getURLPrefix } from "@/utils/urlUtils";

export function uploadImg({
  filePath
}) {
  const userStore = useUserInfoStoreWithoutSetup();
  const _token = userStore.token;
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: `${getURLPrefix()}/common/upload?thumb=false`, //仅为示例，非真实的接口地址
      filePath: filePath,
      name: 'files',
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
            resolve(data.data[0])
          }
        }
      },
      fail(err) {
        reject(err)
      }
    })
  })
}

export function uploadImgToCdn({
  filePath,
  thumb = false
}){
  const userStore = useUserInfoStoreWithoutSetup();
  const _token = userStore.token;
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: `${getURLPrefix()}/common/uploadCdn?thumb=${thumb}`, //仅为示例，非真实的接口地址
      filePath: filePath,
      name: 'files',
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
            resolve(data.data[0])
          }
        }
      },
      fail(err) {
        reject(err)
      }
    })
  })
}