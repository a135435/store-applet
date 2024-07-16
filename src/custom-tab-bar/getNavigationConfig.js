
const services = require("../services/index.js");
const stores_modules_system = require("../stores/modules/system.js");

const systemStore = stores_modules_system.useSystemStoreWithoutSetup()

function listNavigationConfig() {
  return services.JRequest.post({
    url: "/applet/navigationConfig/listNavigationConfig",
  });
}

const navigationPageEnum = {
  /**商城首页 */
  0:'home',
  /**积分首页 */
  1:'IntegralHome',
  /**购物车 */
  2:'Cart',
  /**个人中心 */
  3:"User"
}

const navigationMap = {
  [navigationPageEnum[0]]:{
    "pagePath": "/pages/Home/index",
    "text": "首页",
    "iconPath":"/static/images/tabbar/cate.png",
    "selectedIconPath":"/static/images/tabbar/cate-selected.png"
  },
  [navigationPageEnum[1]]:{
    "pagePath": "/pages/IntegralHome/index",
    "text": "积分商城",
    "iconPath":"/static/images/tabbar/integralHome.png",
    "selectedIconPath":"/static/images/tabbar/integralHome-selected.png"
  },
  [navigationPageEnum[2]]:{
    "pagePath": "/pages/Cart/index",
    "text": "购物车",
    "iconPath":"/static/images/tabbar/cart.png",
    "selectedIconPath":"/static/images/tabbar/cart-selected.png"
  },
  [navigationPageEnum[3]]:{
    "pagePath": "/pages/User/index",
    "text": "我的",
    "iconPath":"/static/images/tabbar/home.png",
    "selectedIconPath":"/static/images/tabbar/home-selected.png"
  }
}

const defaultNavigation = [
  navigationMap[navigationPageEnum[0]],
  // navigationMap[navigationPageEnum[1]],
  navigationMap[navigationPageEnum[2]],
  navigationMap[navigationPageEnum[3]]
]



async function loadNavigationConfig(){
  let _tempList = []
    let navigationList = []
  try{
    
    const resp = await listNavigationConfig()
    if(!resp.length){
      _tempList = defaultNavigation
    }
    else{
      _tempList = resp.map(item=>{
        return {
          ...navigationMap[navigationPageEnum[item.pointPage]],
          text:item.name,
          selectedIconPath:item.iconCheckedPath,
          iconPath:item.iconUncheckedPath
        }
      })
    }
    navigationList = _tempList
  }
  catch(e){
    console.log(e);
    navigationList = defaultNavigation
  }
  try {
    systemStore.setNavigationConfigList(navigationList)
  } catch (e) { 
    console.log(e);
  }
}

exports.loadNavigationConfig = loadNavigationConfig
exports.defaultNavigation = defaultNavigation
exports.navigationPageEnum=navigationPageEnum
exports.navigationMap = navigationMap
