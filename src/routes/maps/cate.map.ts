import { RouteName } from "@/routes/enums/routeNameEnum";

export const Cate = {
    [RouteName.Cate]:{
		path: "pages/Category/index",
		style: {
			"navigationBarTitleText": "分类",
			"enablePullDownRefresh": false
		}
	},	
    [RouteName.GoodsDetail]:{
        "path": "pages/Category/goodsDetail/index",
        "style": {
            "navigationBarTitleText": "商品详情",
            "enablePullDownRefresh": false,
            "navigationStyle": "custom"
        }
    },
}