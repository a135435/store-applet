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

/**
 * 商品分页搜索相关类型定义
 */

/**
 * PageVO - 分页参数
 */
export interface PageVO {
	/** 当前页 */
	current?: number;
	/** 每页显示条数 */
	size?: number;
	
}

/**
 * AppletSearchProductVO - 商品搜索条件
 */
export interface AppletSearchProductVO {
	/** cateId 分类id */
	cateId?: string;
	/** 商品分类以及子分类ID集合 */
	cateIds?: string[];
	createTime?: string;
	/** distributeId 分销员Id */
	distributeId?: string;
	id?: string;
	/** ids 商品ID集合 */
	ids?: string[];
	isAsc?: boolean;
	/** IS_PRES_ 是否处方药。0=否；1=是 */
	isPres?: number;
	/** keyword 搜索关键词 */
	keyWord?: string;
	orderBy?: string;
	/** 商品销售场景  0通用 1商城 2社群 */
	sellingScenario?: number;
	/** spu 商品spu */
	spu?: string;
	/** 门店Id */
	storeId?: string;
	/** 供应商ID */
	supplierId?: string;
	/** TYPE_ 商品类别。1=药品；2=疗法 3普通商品 */
	type?: number;
	updateTime?: string;
	/** visible_scope_ 0所有 1普通用户 2店员/店长 3不可见 */
	visibleScope?: number;
}

/**
 * PageSearchProductRequest - 商品分页搜索请求参数
 */
export interface PageSearchProductRequest {
	/** 搜索条件 */
	data: AppletSearchProductVO;
	/** 分页参数 */
	pageVO?: PageVO;
	/** 来源 */
	source?: string;
	/** 交易号 */
	transno?: string;
	
}

/**
 * ProductAttributeValueDTO - 商品属性值
 */
export interface ProductAttributeValueDTO {
	/** ATTRIBUTE_NAME_ 属性名，如颜色/大小 */
	attributeName?: string;
	/** ATTRIBUTE_VALUE_ 属性值，如红/黑/大/中 */
	attributeValue?: string;
	createTime?: string;
	id?: number;
	/** LEVEL_ 属性层级。1=一级属性；2=二级属性；支持多级扩展 */
	level?: number;
	/** PRODUCT_ID_ 商品ID */
	productId?: number;
	updateTime?: string;
	
}

/**
 * ActivityPriceDTO - 商品活动价
 */
export interface ActivityPriceDTO {
	/** 活动价。单位分 */
	activityPrice?: number;
	/** 创建者 */
	createBy?: number;
	/** 创建时间 */
	createTime?: string;
	/** 结束时间 */
	endTime?: string;
	/** 主键 */
	id?: number;
	/** 是否删除。0=否；1=是 */
	isDeleted?: number;
	/** 是否已过期同步火山。0=否；1=是 */
	isSyncState?: number;
	/** 商品ID */
	productId?: number;
	/** 规格ID */
	specId?: number;
	/** 开始时间 */
	startTime?: string;
	/** 修改时间 */
	updateTime?: string;
	
}

/**
 * AppletProductSpecDTO - 商品规格
 */
export interface AppletProductSpecDTO {
	/** 活动价。单位分 */
	activityPrice?: number;
	/** 商品规格设置的活动价格 最多10个 */
	activityPriceVOList?: ActivityPriceDTO[];
	/** AVAIL_STOCKS_ 可用库存。可用库存=实际库存-冻结库存 */
	availStocks?: number;
	/** COST_PRICE_ 成本价格(单位分) */
	costPrice?: number;
	createTime?: string;
	/** CYCLE_ 用药周期，单位天 */
	cycle?: number;
	/** DAILY_COST 日均费用，单位分 */
	dailyCost?: number;
	/** DEALER_COMMISSION 经销商分佣比例 */
	dealerCommission?: number;
	/** DOWN_PAYMENT_ 定金单价，单位分 */
	downPayment?: number;
	/** FIRST_ATTR_ID_ 一级属性Id */
	firstAttrId?: number;
	id?: number;
	/** INIT_SALED_ 初始已售数量，初始0 */
	initSaled?: number;
	/** IS_CASH_ON_DELIVERY_ 是否支持物流代收。0=否；1=是 */
	isCashOnDelivery?: number;
	/** IS_DELETED_ 是否删除 */
	isDeleted?: number;
	/** IS_DOWN_PAYMENT_ 是否支持定金支付。0=否；1=是 */
	isDownPayment?: number;
	/** LOCKED_STOCKS_ 冻结库存 */
	lockedStocks?: number;
	/** MARKET_PRICE_ 划线价。单位分 */
	marketPrice?: number;
	/** NAME_ 规格名称 */
	name?: string;
	/** 积分 */
	points?: number;
	/** PRICE_ 规格价格。单位分 */
	price?: number;
	/** PRODUCT_ID_ 商品 ID */
	productId?: number;
	/** SECOND_ATTR_ID_ 二级属性Id */
	secondAttrId?: number;
	/** 产品SKU */
	sku?: string;
	/** SOLD_QTY 已售数量 */
	soldQty?: number;
	/** THIRD_ATTR_ID_ 三级属性Id */
	thirdAttrId?: number;
	updateTime?: string;
	/** UPPER_ 每次购买数量上限 */
	upper?: number;
	/** VERSION_ 版本号 */
	version?: number;
	
}

/**
 * AppletProductEntityDTO - 商品实体
 */
export interface AppletProductEntityDTO {
	/** 商品属性列表 */
	appletProductAttributeValueDTOList?: ProductAttributeValueDTO[];
	/** AppletProductSpecDTO 商品规格列表 */
	appletProductSpecDTOList?: AppletProductSpecDTO[];
	/** APPLY_TIME_ 申请时间 */
	applyTime?: string;
	/** AUDIT_STATUS_ 审核状态  1=待审核；2=审核通过；3=审核不通过；4=未提交 */
	auditStatus?: number;
	/** AUDIT_TIME_ 审核时间 */
	auditTime?: string;
	/** 库存 */
	availStocks?: number;
	/** CASH_COUPON_RATIO_ 现金券比例 */
	cashCouponRatio?: number;
	/** CATE_ID_ 所属分类 ID */
	cateId?: number;
	/** 分类昵称 */
	cateName?: string;
	/** CODE_ 编号 */
	code?: string;
	/** CREATE_MODE_ 创建方式 1=供应商创建；2=平台创建 */
	createMode?: number;
	/** 创建时间 */
	createTime?: string;
	/** CREATOR_USER_ID_ 创建人用户ID */
	creatorUserId?: number;
	/** 疗法日均费用 */
	dailyCost?: number;
	/** 分账比例 */
	dealerAllocationRatio?: number;
	/** DELIVERY_TYPE_ 提货方式：1=快递到家；2=到店自提 */
	deliveryType?: number;
	/** DESC_ 描述 */
	desc?: string;
	/** 分销比例 */
	distributionRatio?: number;
	/** redis expirationTimestamp 主图过期时间戳 */
	expirationTimestamp?: number;
	/** 首图 */
	firstImg?: string;
	/** 前端名称FRONT_NAME_ 药品：商品名；疗法：前端名称 */
	frontName?: string;
	/** 主键 */
	id?: number;
	/** INIT_SALED_ 初始已售数量，初始0 */
	initSaled?: number;
	/** 是否分账 0否 1是 */
	isAllocation?: number;
	/** 是否已删除in */
	isDelete?: number;
	/** 是否分销。0=否；1=是 */
	isDistribution?: number;
	/** 是否隐藏 默认否。0=否；1=是 */
	isHidden?: number;
	/** 是否积分可用，默认否。0=否；1=是 */
	isPoint?: number;
	/** 是否积分商品上下架 默认否。0=否；1=是 */
	isPointPublish?: number;
	/** IS_PRES_ 是否处方药 */
	isPres?: number;
	/** IS_PUBLISH_ 是否上架 */
	isPublish?: number;
	/** is_store_product_是否是门店商品 */
	isStoreProduct?: number;
	/** IS_USE_CASH_COUPON_ 是否使用现金券 0否 1是 */
	isUseCashCoupon?: number;
	/** isVirtual 是否虚拟商品 0否 1是 */
	isVirtual?: number;
	/** MANUFACTURER_ 药品专用：厂家 */
	manufacturer?: string;
	/** MEDICINE_TYPE_ 药品类型 1中草药 */
	medicineType?: number;
	/** 药品通用名；疗法：管理名称 */
	name?: string;
	/** 积分商品分类ID */
	pointCateId?: number;
	/** 积分商品分类名称 */
	pointCateName?: string;
	/** POINT_PUBLISH_TIME_ 积分商品上架时间 */
	pointPublishTime?: string;
	/** 药品单价 */
	price?: number;
	/** PUBLISH_TIME_ 商品上架时间 */
	publishTime?: string;
	/** 此商品的 已选购数量 */
	purchaseCount?: number;
	/** 商品销售场景  0通用 1商城 2社群 */
	sellingScenario?: number;
	/** SHIPING_TEMPLATE_ID_ 运费模版ID */
	shipingTemplateId?: number;
	/** 已售数量 */
	soldQty?: number;
	/** 规格ID */
	specId?: number;
	/** 规格名称 */
	specName?: string;
	/** SPU_ 商品spu编码 */
	spu?: string;
	/** 供应商ID */
	supplierId?: number;
	/** TAG_ 自定义标签。最多三个，用半格逗号分隔开 */
	tag?: string;
	/** 商品类别。1=药品；2=疗法 */
	type?: number;
	/** 修改时间 */
	updateTime?: string;
	/** 最大上线 */
	upper?: number;
	/** 购买上限 0表示无上线 */
	upperLimit?: number;
	/** VERIFICATION_TYPE_ 核销方式 1=下单后待核销；2=下单自动核销；3=下单门店到货后核销 */
	verificationType?: number;
	
}

/**
 * PageDTOAppletProductEntityDTO - 商品分页响应
 */
export interface PageDTOAppletProductEntityDTO {
	/** 当前页 */
	current?: number;
	/** 查询数据列表 */
	records?: AppletProductEntityDTO[];
	/** 每页显示条数，默认 10 */
	size?: number;
	/** 总数 */
	total?: number;
	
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

/**
 * 商品分页搜索
 * @param params 搜索请求参数
 * @returns Promise<PageDTOAppletProductEntityDTO> 分页商品列表
 */
export async function queryGoodslistSearch(
	params: PageSearchProductRequest
): Promise<PageDTOAppletProductEntityDTO> {
	return JRequest.post({
		url: ProductApiEnum.pageSearchProduct,
		params,
	});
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
	supplierPage = '/applet/cartItem/page/supplier',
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

/**
 * 供应商购物车商品相关类型定义
 */

/**
 * CartItemVO - 购物项查询条件
 */
export interface CartItemVO {
	count?: number;
	createTime?: string;
	customerId?: number;
	id?: number;
	isAsc?: boolean;
	isPres?: number;
	orderBy?: string;
	presId?: number;
	productId?: number;
	sourceId?: number | string;
	specId?: number;
	updateTime?: string;
	
}

/**
 * SupplierStoreDTO - 供应商店铺信息
 */
export interface SupplierStoreDTO {
	createTime?: string;
	id?: number;
	storeAvatar?: string;
	storeCertImages?: string;
	storeCertImagesList?: string[];
	storeName?: string;
	supplierId?: number;
	updateTime?: string;
	
}

/**
 * AppletProductPresOptionDTO - 商品病症选项
 */
export interface AppletProductPresOptionDTO {
	createTime?: string;
	id?: number;
	option?: string;
	productId?: number;
	updateTime?: string;
	
}

/**
 * AppletCartItemDTO - 购物车商品项
 */
export interface AppletCartItemDTO {
	activityPrice?: number;
	availStocks?: number;
	cashCouponRatio?: number;
	chineseDosageCount?: number;
	costPrice?: number;
	count?: number;
	couponCateId?: number;
	couponName?: string;
	createTime?: string;
	customerId?: number;
	cycle?: number;
	dailyCost?: number;
	dealerAllocationRatio?: number;
	dealerCommission?: number;
	deliveryType?: number;
	distributionRatio?: number;
	downPayment?: number;
	exchangeCount?: number;
	exchangePoints?: number;
	exchangePrice?: number;
	id?: number;
	isAllocation?: number;
	isCashOnDelivery?: number;
	isDistribution?: number;
	isDownPayment?: number;
	isPoint?: number;
	isPres?: number;
	isPublish?: number;
	isSpecDeleted?: number;
	isUseCashCoupon?: number;
	isVirtual?: number;
	lockedStocks?: number;
	marketPrice?: number;
	medicineType?: number;
	minioPath?: string;
	path?: string;
	pointSpecId?: number;
	presId?: number;
	price?: number;
	priceType?: number;
	productFrontName?: string;
	productId?: number;
	productName?: string;
	productPresOptionList?: AppletProductPresOptionDTO[];
	returnPoints?: number;
	sellingScenario?: number;
	sku?: string;
	soldQty?: number;
	sourceId?: number;
	specId?: number;
	specName?: string;
	specNumber?: number;
	spu?: string;
	supplierId?: number;
	type?: number;
	updateTime?: string;
	upper?: number;
	upperLimit?: number;
	verificationType?: number;
	version?: number;
	
}

/**
 * AppletSupplierCartItemDTO - 供应商购物车分组
 */
export interface AppletSupplierCartItemDTO {
	cartItems?: AppletCartItemDTO[];
	name?: string;
	supplierStore?: SupplierStoreDTO;
	
}

/**
 * CartItemPageSupplierRequest - 供应商购物车分页请求参数
 */
export interface CartItemPageSupplierRequest {
	data: CartItemVO;
	pageVO?: PageVO;
	source?: string;
	transno?: string;
	
}

/**
 * ResultListAppletSupplierCartItemDTO - 供应商购物车分页响应
 */
export interface ResultListAppletSupplierCartItemDTO {
	code?: string;
	data?: AppletSupplierCartItemDTO[];
	message?: string;
	timestamp?: number;
	
}

export async function cartPageBySupplier(params: CartItemPageSupplierRequest = {} as CartItemPageSupplierRequest): Promise<AppletSupplierCartItemDTO[]> {
	return JRequest.post({
		url:CartApiEnum.supplierPage,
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