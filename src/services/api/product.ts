import {JRequest} from "@/services/index"

//商品
const enum ProductApiEnum{
	detail = "/applet/product/manage/detail",
	category = "/applet/product/cate/list",
	goodsList = "/applet/product/manage/page",
	pageLogin = '/applet/product/manage/pageLogin',
	pageSearchProduct = '/applet/product/entity/pageSearchProduct',
	dosageForm = "/product/manage/get/dosageForm",
	getSharingInfo = "/applet/customerEntity/getSharingInfo", // 获取分享信息
}

export async function goodsDetail(id:string){
	return JRequest.get({
		url:`${ProductApiEnum.detail}?id=${id}`,
	})
}

export async function categoryList(params = {}){
	return JRequest.post({
		url:ProductApiEnum.category,
		params
	})
}

export async function queryGoodsList(params = {}){
	return JRequest.post({
		url:ProductApiEnum.goodsList,
		params
	})
}

export async function queryGoodslistAndLogin(params = {}){
	return JRequest.post({
		url:ProductApiEnum.pageLogin,
		params
	})
}

export async function queryGoodslistSearch(params = {}){
	return JRequest.post({
		url:ProductApiEnum.pageSearchProduct,
		params
	})
}

export async function queryDosageForm(params = {}){
	return JRequest.post({
		url:ProductApiEnum.dosageForm,
		params,
	})
}

export async function querySharingInfo(){
	return JRequest.get({
		url: ProductApiEnum.getSharingInfo,
	})
}

//购物车
const enum CartApiEnum{
	add = "/applet/cartItem/add",
	update = "/applet/cartItem/update",
	updateNumber = "/applet/cartItem/updateNumber",
	delete = '/applet/cartItem/delete',
	deleteAll = '/applet/cartItem/delete/all',
	page = '/applet/cartItem/page',
	countPrice = '/applet/cartItem/countPrice',
	countCartNumber = '/applet/cartItem/countCartNumber',
	preOrderAdd = '/applet/cartItem/add/preOrderItem',
}
 
export interface CartAddParams{
    productId:string;
	isPres:0|1;
	count:number;
	specId:string;
}

export async function cartAdd(params:CartAddParams){
	return JRequest.post({
		url:CartApiEnum.add,
		params:{
			data:params
		}
	})
}

export async function cartPreOrderAdd(params:CartAddParams){
	return JRequest.post({
		url:CartApiEnum.preOrderAdd,
		params:{
			data:params
		},
	})
}

export async function cartUpdate(params = {}){
	return JRequest.put({
		url:CartApiEnum.update,
		params
	})
}


interface UpdateNumberParams {
	productId:string;
	number:number;
	specId:string;
	sourceId:string | number
}
export async function cartUpdateNumber(params:UpdateNumberParams){
	return JRequest.put({
		url:`${CartApiEnum.updateNumber}?productId=${params.productId}&number=${params.number}&specId=${params.specId}&sourceId=${params.sourceId}`,
	})
}

interface DelParams {
    productId:string;
	specId:string;
	sourceId:string | number
}
export async function cartDel(info:DelParams){
	return JRequest.delete({
		url:`${CartApiEnum.delete}?productId=${info.productId}&specId=${info.specId}&sourceId=${info.sourceId}`,
	})
}

export async function cartAllDel(info){
	return JRequest.delete({
		url:`${CartApiEnum.deleteAll}?sourceId=${info.sourceId}`,
	})
}

export async function cartPage(params = {}){
	return JRequest.post({
		url:CartApiEnum.page,
		params
	})
}

export async function cartCountPrice(params = {}){
	return JRequest.post({
		url:CartApiEnum.countPrice,
		params
	})
}

export async function cartCountCartNumber(info){
	return JRequest.get({
		url:`${CartApiEnum.countCartNumber}?sourceId=${info.sourceId}`,
	})
}

//积分商品	
const enum PointProductApiEnum{
  get = '/applet/pointProduct/get',
  page = '/applet/pointProduct/page/cache',
  search = '/applet/pointProduct/page/search',
  /** 审核模式根据积分商品ID查询详情 */
  auditGet = '/applet/pointProduct/get/audit',
  /** 审核模式分页查询积分商品 */
  auditPage = '/applet/pointProduct/page/cache/audit',
  /** 审核模式条件查询积分商品 */
  auditSearch = '/applet/pointProduct/page/search/audit'
}

/**根据积分商品ID查询详情 */
export async function pointProductDetail(pointProductId:string){
	return JRequest.get({
		url:`${PointProductApiEnum.get}?pointProductId=${pointProductId}`,	
	})
}

/**分页查询积分商品(无搜索条件 商品走缓存) */
export async function pointProductPage(params = {}){
	return JRequest.post({
		url:PointProductApiEnum.page,
		params
	})
}

/**分页查询积分商品(搜索 商品不走缓存) */
export async function pointProductSearch(params = {}){
	return JRequest.post({
		url:PointProductApiEnum.search,
		params
	})
}

/** 审核模式根据积分商品ID查询详情 */
export async function pointProductAuditDetail(pointProductId:string){
	return JRequest.get({
		url:`${PointProductApiEnum.auditGet}?pointProductId=${pointProductId}`,
	})
}

/** 审核模式分页查询积分商品(无搜索条件 商品走缓存) */
export async function pointProductAuditPage(params = {}){
	return JRequest.post({
		url:PointProductApiEnum.auditPage,
		params
	})
}

/** 审核模式分页查询积分商品(搜索 商品不走缓存) */
export async function pointProductAuditSearch(params = {}){
	return JRequest.post({
		url:PointProductApiEnum.auditSearch,
		params
	})
}

/** 分销二维码场景分类页接口 */
const enum DistributionProductApiEnum{
	category = '/applet/distributor/get/cateList',
	pageSearchProduct =	'/applet/distributor/pageSearch',
	pageLogin = '/applet/distributor/pageLogin'
}

export async function dbCategoryList(params){
	return JRequest.get({
		url:`${DistributionProductApiEnum.category}?cateType=${params.data.type}&distributeId=${params.data.distributeId}`
	})
}

export async function dbQueryGoodslistSearch(params = {}){
	return JRequest.post({
		url:DistributionProductApiEnum.pageSearchProduct,
		params
	})
}

export async function dbQueryGoodslistAndLogin(params = {}){
	return JRequest.post({
		url:DistributionProductApiEnum.pageLogin,
		params
	})
}

/** 文章内容接口 */
const enum ContentArticleCardApiEnum{
	pageArticle = '/article/applet/pageArticle',
	listArticleCategory = '/articleCategory/applet/listArticleCategory',
	addView = "/article/applet/addView",
	getArticleById = "/article/applet/getArticleById",
}

export async function pageArticle(params = {}){
	return JRequest.post({
		url:ContentArticleCardApiEnum.pageArticle,
		params
	})
}

export async function listArticleCategory(){
	return JRequest.post({
		url:ContentArticleCardApiEnum.listArticleCategory,
		params:{
			data:{}
		}
	})
}

export async function addView(params = {}){
	return JRequest.post({
		url:ContentArticleCardApiEnum.addView,
		params
	})
}

export async function getArticleById(params = {id:''}){
	return JRequest.get({
		url:`${ContentArticleCardApiEnum.getArticleById}?id=${params.id}`,
	})
}