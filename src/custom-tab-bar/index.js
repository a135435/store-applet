

const getNavigationConfig = require('./getNavigationConfig.js')
const stores_modules_system = require("../stores/modules/system.js");

const systemStore = stores_modules_system.useSystemStoreWithoutSetup()



Component({
  data: {
    selected: systemStore.navigationSelected,
    color: "#7A7E83",
    selectedColor: "#333333",
    list: []
  },
  lifetimes:{
    attached:async function(){
      try{
        if(!systemStore.navigationConfigList?.length){
          await getNavigationConfig.loadNavigationConfig()
        }
        if( systemStore.navigationConfigList[0].pagePath !== '/pages/Home/index'){
          wx.switchTab({url:systemStore.navigationConfigList[0].pagePath})
          debugger
          this.setData({
            list:systemStore.navigationConfigList,
            selected: systemStore.navigationConfigList[0].pagePath
          })
          
        }
        else{
          this.setData({
            list:systemStore.navigationConfigList,
            // selected: systemStore.navigationConfigList[0].pagePath
          })
        }
       
      }
      catch(e){
        console.log(e);
      }
    }
  },
  methods: {
    switchTab(e) {
      const data = e.currentTarget.dataset
      const url = data.path
      systemStore.setNavigationSelected(url)
      wx.switchTab({url})
      this.setData({
        selected: url
      })
    }
  }
})