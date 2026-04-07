/**
 * @module components/store/StorePopup/types
 * @description types 功能模块
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * types 相关功能
 */

export interface Props {
    show: boolean;
    courseDetail:any;
}

export type PageType =  'GoodsDetail'|'GoodsList'|'ConfirmOrder'|'EditAddress'|'AddressList'

/**
 * 1:商品详情 2:商品列表 3:确认订单 4:新增地址 5:地址列表 
 */
export type PageNums = 1 | 2 | 3 | 4 | 5 | null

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