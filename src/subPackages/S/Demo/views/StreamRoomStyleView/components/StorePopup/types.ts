export interface Props {
    show: boolean;
    courseDetail:any;
}

export type PageType = 'GoodsDetail'|'GoodsList'|'ConfirmOrder'

/**
 * 1:商品详情 2:商品列表 3:确认订单
 */
export type PageNums = 1 | 2 | 3 | null

export interface PageInfo {
    index:number;
    key: PageType;
    title: string;
}

export type GoodsExistIntegralType = 0 | 1

export interface GoodsDetailRouteParams<T = any>{
    /**0:非积分商品 1:积分商品 */
    isIntegral: GoodsExistIntegralType; 
    /**订单信息 */
    orderInfo:T;
}