const services = require("../services/index.js");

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
  navigationMap[navigationPageEnum[1]],
  navigationMap[navigationPageEnum[2]],
  navigationMap[navigationPageEnum[3]]
]


Component({
  data: {
    selected: 0,
    color: "#7A7E83",
    selectedColor: "#333333",
    list: []
  },
  lifetimes:{
    attached:async function(){
      let _tempList = []
      try{
        const navigationList = await listNavigationConfig()
        if(!navigationList.length){
          _tempList = defaultNavigation
        }
        else{
          _tempList = navigationList.map(item=>{
            return {
              ...navigationMap[navigationPageEnum[item.pointPage]],
              text:item.name,
              selectedIconPath:item.iconCheckedPath,
              iconPath:item.iconUncheckedPath
            }
          })
        }
        this.setData({
          list:_tempList
        })
      }
      catch(e){
        console.log(e);
        this.setData({
          list:defaultNavigation
        })
      }
    }
  },
  methods: {
    switchTab(e) {
      const data = e.currentTarget.dataset
      const url = data.path
      wx.switchTab({url})
      this.setData({
        selected: data.index
      })
    }
  }
})