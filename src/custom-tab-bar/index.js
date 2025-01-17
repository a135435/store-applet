const getNavigationConfig = require('./getNavigationConfig.js')
const stores_modules_system = require("../stores/modules/system.js");
const systemStore = stores_modules_system.useSystemStoreWithoutSetup()

Component({
  data: {
    selected: 0,
    color: "#666666",
    selectedColor: "#333",
    isHiddenTabbar:false,
    list: []
  },
  lifetimes:{
    attached:async function(){
      try{
        if(!systemStore.navigationConfigList?.length){
          await getNavigationConfig.loadNavigationConfig()
        }
        if(systemStore.navigationConfigList[0].pagePath !== 'pages/Home/index'){
          // wx.switchTab({url:`/${systemStore.navigationConfigList[0].pagePath}`})
        }
        this.setData({
          list:systemStore.navigationConfigList,
        })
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
      wx.switchTab({url:`/${url}`})
    }
  }
})