import { RouteName } from "@/routes/enums/routeNameEnum"
import { routesMap } from "@/routes/maps"
import { listNavigationConfig } from "@/services/api/navigation"
import { useSystemStoreWithoutSetup } from "@/stores/modules/system"
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"
import { computed, ref } from "vue"

const navigationPageEnum = {
    /**商城首页 */
    0: 'home',
    /**积分首页 */
    1: 'IntegralHome',
    /**购物车 */
    2: 'Cart',
    /**个人中心 */
    3: "User",
    /**药品分类列表 */
    4:'MedicineCate',
    /**疗法分类列表 */
    5:'TherapyCate',
    /**普通商品分类列表 */
    6:'GoodsCate',
    /**普通商品分类列表 */
    7:'Video',
    /**分销二维码场景下的商品页（分类页） */
    8:'DistributionGoods',
    /**问诊 */
    9:'Inquiry',
    /**消息列表 */
    10:'Message',
    /**直播 */
    11:'Stream',
}

const navigationMap = {
    [navigationPageEnum[0]]: {
        "pagePath": routesMap[RouteName.Home].path,
        "text": "首页",
        "iconPath": "/static/images/tabbar/cate.png",
        "selectedIconPath": "/static/images/tabbar/cate-selected.png"
    },
    [navigationPageEnum[1]]: {
        "pagePath": routesMap[RouteName.IntegralHome].path,
        "text": "积分商城",
        "iconPath": "/static/images/tabbar/integralHome.png",
        "selectedIconPath": "/static/images/tabbar/integralHome-selected.png"
    },
    [navigationPageEnum[2]]: {
        "pagePath": routesMap[RouteName.Cart].path,
        "text": "购物车",
        "iconPath": "/static/images/tabbar/cart.png",
        "selectedIconPath": "/static/images/tabbar/cart-selected.png"
    },
    [navigationPageEnum[3]]: {
        "pagePath": routesMap[RouteName.User].path,
        "text": "我的",
        "iconPath": "/static/images/tabbar/home.png",
        "selectedIconPath": "/static/images/tabbar/home-selected.png"
    },
    [navigationPageEnum[4]]: {
        "pagePath": routesMap[RouteName.Cate].path,
        "text": "健康商城",
        "iconPath": "/static/images/tabbar/home.png",
        "selectedIconPath": "/static/images/tabbar/home-selected.png"
    },
    [navigationPageEnum[5]]: {
        "pagePath": routesMap[RouteName.Therapy].path,
        "text": "健康疗法",
        "iconPath": "/static/images/tabbar/home.png",
        "selectedIconPath": "/static/images/tabbar/home-selected.png"
    },
    [navigationPageEnum[6]]: {
        "pagePath": routesMap[RouteName.Cate].path,
        "text": "健康商城",
        "iconPath": "/static/images/tabbar/home.png",
        "selectedIconPath": "/static/images/tabbar/home-selected.png"
    },
    [navigationPageEnum[7]]: {
        "pagePath": routesMap[RouteName.Video].path,
        "text": "视频",
        "iconPath": "/static/images/tabbar/home.png",
        "selectedIconPath": "/static/images/tabbar/home-selected.png"
    },
    /** 分销二维码进入场景下的首页（分类页） */
    [navigationPageEnum[8]]: {
        "pagePath": routesMap[RouteName.Cate].path,
        "text": "商品",
        "iconPath": "/static/images/tabbar/classification.png",
        "selectedIconPath": "/static/images/tabbar/classification-selected.png"
    },
    [navigationPageEnum[9]]: {
        "pagePath": routesMap[RouteName.Inquiry].path,
        "text": "问诊",
        "iconPath": "/static/images/tabbar/inquiry.png",
        "selectedIconPath": "/static/images/tabbar/inquiry-selected.png"
    },
    [navigationPageEnum[10]]: {
        "pagePath": routesMap[RouteName.Message].path,
        "text": "消息列表",
        "iconPath": "/static/images/tabbar/message.png",
        "selectedIconPath": "/static/images/tabbar/message-selected.png"
    },
     [navigationPageEnum[11]]:{
        "pagePath": routesMap[RouteName.Stream].path,
        "text": "直播",
        "iconPath": "/static/images/tabbar/classification.png",
        "selectedIconPath": "/static/images/tabbar/stream-selected.png"
    }
}

const defaultNavigation = [
    navigationMap[navigationPageEnum[0]],
    navigationMap[navigationPageEnum[9]],
    navigationMap[navigationPageEnum[1]],
    navigationMap[navigationPageEnum[2]],
    navigationMap[navigationPageEnum[3]],
]

const distributionNavigation = [
    navigationMap[navigationPageEnum[8]],
    navigationMap[navigationPageEnum[2]],
    navigationMap[navigationPageEnum[3]],
]

const selectedTabKeyRef = ref(routesMap[RouteName.Home].path)
const navigationListRef = ref([])
const isHiddenTabbar = ref(false)

export function useTabbar() {
    const systemStore = useSystemStoreWithoutSetup();
    const distributionStore = useDistributionStoreWithoutSetup();
    async function loadNavigationConfig() {
        if (!navigationListRef.value.length) {
            let navigationList = []
            
            try {
                if (distributionStore.isDistributionScene) {
                    navigationList = distributionNavigation
                }else{
                    const resp = await listNavigationConfig()
                    if (!resp.length) {
                        navigationList = defaultNavigation
                    }
                    else {
                        navigationList = resp.map(item => {
                            return {
                                ...navigationMap[navigationPageEnum[item.pointPage]],
                                text: item.name,
                                selectedIconPath: item.iconCheckedPath,
                                iconPath: item.iconUncheckedPath,
                                pointPage: item.pointPage,
                            }
                        })
                        navigationList.push(navigationMap[navigationPageEnum[11]])
                    }
                }
            }
            catch (e) {
                console.log(e);
                navigationList = defaultNavigation
            }
            try {
                systemStore.setNavigationConfigList(navigationList)
                navigationListRef.value = navigationList
                
                if (navigationListRef.value[0].pagePath !== 'pages/Home/index') {
                    // debugger
                    wx.switchTab({ url: `${navigationListRef.value[0].pagePath}` })
                }
            } catch (e) {
                console.log(e);
            }
        }
    }
    function setSelectedTabKey(key:string){
        selectedTabKeyRef.value = key
    }
    function setTabbarDisplay(status:boolean){
        isHiddenTabbar.value = !status
    }
    const isCheckedVideo = computed(()=>{
        return selectedTabKeyRef.value === navigationMap[navigationPageEnum[7]].pagePath
    });
    
    return {
        loadNavigationConfig,
        selectedTabKeyRef,
        navigationListRef,
        setSelectedTabKey,
        isHiddenTabbar,
        setTabbarDisplay,
        isCheckedVideo
    }
}