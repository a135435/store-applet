import { isProdEnv, isTestEnv } from "@/utils/envUtils";
import { isString } from "../isUtils";
import { createCacheStorage } from "../cache/storage";
import { CacheConfig } from "../cache/Sconfig";

/**
 * 解析 url 中的参数
 * @param url
 * @returns {Object}
 */
function parseUrlParams(url) {
  const params:Record<string,string|boolean> = {};
  if (!url || url === "" || typeof url !== "string") {
    return params;
  }
  const paramsStr = url.split("?")[1];
  if (!paramsStr) {
    return params;
  }
  const paramsArr = paramsStr.replace(/&|=/g, " ").split(" ");
  for (let i = 0; i < paramsArr.length / 2; i++) {
    const value = paramsArr[i * 2 + 1];
    params[paramsArr[i * 2]] = value === "true" ? true : value === "false" ? false : value;
  }
  if(isString(params['state'])){
    params['state'] = `${params['state']}`.replace(/_tsstr_\d+$/, '')
  }
  return params;
}

function getURLPrefix(url?: string) {
  if (url) {
    return "";
  }
  const isProd = isProdEnv();
  const PROFIX = isProd ? `${import.meta.env.VITE_API_URL}` : import.meta.env.VITE_DEV_PREFIX;
  return `${PROFIX}`;
}

function getOssUrlPrefix(){
  const isTest = isTestEnv();
  const isProd = isProdEnv();
  if(isTest){
    return `${import.meta.env.VITE_API_URL}`
  }
  else if(isProd){
    const hostnameSplit = location.hostname.split(".");
    const firstPart = hostnameSplit[0].endsWith("-m") ? hostnameSplit[0].slice(0, -2) : hostnameSplit[0];
    hostnameSplit[0] = `o`;
    const prefix = `${location.protocol}//${hostnameSplit.join(".")}`
    return prefix
  }
  else{
    return import.meta.env.VITE_DEV_PREFIX
  }
}

function getApiUrlPrefix(){
  const isTest = isTestEnv();
  const isProd = isProdEnv();
  if(isTest){
    return `${import.meta.env.VITE_API_URL}`
  }
  else if(isProd){
    const apiPrefixStorage = createCacheStorage(CacheConfig.ApiPrefix)
    const apiPrefix = apiPrefixStorage.get('api')
    if(apiPrefix){
      return `${apiPrefix}`
    }
    else{
      const hostnameSplit = location.hostname.split(".");
      const firstPart = hostnameSplit[0].endsWith("-m") ? hostnameSplit[0].slice(0, -2) : hostnameSplit[0];
      hostnameSplit[0] = `a`;
      const prefix = `${location.protocol}//${hostnameSplit.join(".")}`
      return prefix
    }
  }
  else{
    return import.meta.env.VITE_DEV_PREFIX
  }
}

function getImgUrlPrefix(){
  const isTest = isTestEnv();
  const isProd = isProdEnv();
  if(isTest){
    return `${import.meta.env.VITE_API_URL}`
  }
  else if(isProd){
    const apiPrefixStorage = createCacheStorage(CacheConfig.ApiPrefix)
    const apiPrefix = apiPrefixStorage.get('api')
    if(apiPrefix){
      return `${apiPrefix}`
    }
    else{
      const hostnameSplit = location.hostname.split(".");
      const firstPart = hostnameSplit[0].endsWith("-m") ? hostnameSplit[0].slice(0, -2) : hostnameSplit[0];
      hostnameSplit[0] = `a`;
      const prefix = `${location.protocol}//${hostnameSplit.join(".")}`
      return prefix
    }
  }
  else{
    return import.meta.env.VITE_DEV_BASE_URL
  }
}


function getRedirectUrl(){
  const isTest = isTestEnv();
  const isProd = isProdEnv();
  if(isProd){
    return location.origin
  }
  else{
    return `${import.meta.env.VITE_REDIRECT_URL}`
  }
}

function getStoreBasicUrl(url){
  if (url.includes('8858')) return url.replace('8858', '8868')
  if (url.includes('store')) return url.replace('store', 'basic')
}

function getOriginPoolLink(link:string){
  try{
    const _location = new URL(link)
    const pathNameArray = _location.pathname.split('/').filter(item=>item != '')
    if(pathNameArray.length == 2){
        try{
            const targetUrl = atob(pathNameArray[1])
            return targetUrl
        }
        catch(e){
          return link
        }
    }
    else return link
  }
  catch(e){
    return link
  }
}

function changeWXAvatarUrl(url:string){
  return url.endsWith('/132')?`${url.slice(0, -4)}/64`:url
}

function decodeUrlMultipleTimes(url) {
  let decodedUrl = url;

  while (true) {
    const newDecodedUrl = decodeURIComponent(decodedUrl);
    if (newDecodedUrl === decodedUrl) {
      break; 
    }
    decodedUrl = newDecodedUrl;
  }

  return decodedUrl
}
export { decodeUrlMultipleTimes,getOriginPoolLink,changeWXAvatarUrl,parseUrlParams, getURLPrefix,getOssUrlPrefix,getApiUrlPrefix,getImgUrlPrefix,getRedirectUrl , getStoreBasicUrl };
