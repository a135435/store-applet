import {decryption,encryption} from "../crypto.js"
const ssMap = new Map()
class WebStorage{
  constructor({hasEncrypt=true,key=''}){
    this.hasEncrypt = hasEncrypt
    this.KEY= key
  }
  get(){
    const val = uni.getStorageSync(this.KEY)
    if(!val) return null
    const desVal = this.hasEncrypt?decryption(val):val;
    const data = JSON.parse(desVal)
    const {value} = data
    return value
  }
  set(value){
	uni.removeStorageSync(this.KEY)
    const data = JSON.stringify({"value":value})
    const encData = this.hasEncrypt?encryption(data):data;
    uni.setStorageSync(this.KEY,encData)
  }
  remove(){
    uni.removeStorageSync(this.KEY)
  }
}


export function createStorage({hasEncrypt=true,key}){
  if(!key) throw new Error("please enter the Key")
  if(ssMap.get(key)) return ssMap.get(key)
  else{
    const newSs = new WebStorage({
      hasEncrypt,
      key,
    })
    ssMap.set(key,newSs)
    return newSs
  }
}
export function clearAllStorage(){
  uni.clearStorageSync()
  ssMap.clear()
}

