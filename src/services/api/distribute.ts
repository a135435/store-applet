import {JRequest} from "@/services/index";

const enum DistributeApiEnum{
    /** 推广佣金 */
    getBrokerage = "/applet/distribution/center",
    /** 推广用户 */
    getCustomer = "/applet/customerEntity/customerList",
    /** 推广订单 */
    getOrder = "/applet/order/queryOrderByAllocationStatus",
    /** 推广订单详情 */
    getOrderDetail = "/applet/order/getAllocationOrderDetail",
}

export interface PageVO{
    current:number,
    size:number
}

export function getBrokerage(){
    return JRequest.post({
        url:DistributeApiEnum.getBrokerage,
    })
}

export function getCustomer(params:{pageVO:PageVO}){
    return JRequest.post({
        url:DistributeApiEnum.getCustomer,
        params
    })
}

export const enum DistributeOrderStatusParams{
    /** 全部 */
    all = 'all',
    /** 待分配 */
    wait = '0',
    /** 已分配 */
    allocated = '1',
    /** 已取消 */
    canceled = '2',
}

export function getOrder(params:{pageVO:PageVO,data:{allocationStatus:DistributeOrderStatusParams | "" }}){
    return JRequest.post({
        url:DistributeApiEnum.getOrder,
        params
    })
}

export function getOrderDetail(params:{orderCode:string}){
    return JRequest.get({
        url:DistributeApiEnum.getOrderDetail,
        params
    })
}

export interface OrderDetailData {
    /**
     * 分账发起时间
     */
    allocateTime: string;
    /**
     * 分账状态：0=待结算；1=已结算；2=已取消
     */
    allocationStatus: number;
    /**
     * 分账金额（单位分）
     */
    allocationTotalAmount: number;
    code: string;
    completeTime: string;
    createTime: string;
    customerNickname: string;
    id: string;
    money: number;
    orderItemDTOList: OrderItemDTOList[];
    status: number;
    payTime: string;
    cancelTime: string;
}

export interface OrderItemDTOList {
    cashOnDelivery?: number;
    count?: number;
    createTime?: string;
    customerId?: string;
    id?: string;
    isAllocation?: number;
    isCashOnDelivery?: number;
    isDownPayment?: number;
    isPoint?: number;
    isPres?: number;
    isVirtual?: number;
    onlinePayment?: number;
    orderId?: string;
    payType?: number;
    price?: number;
    priceType?: number;
    productFrontName?: string;
    productId?: string;
    productImgPath?: string;
    productName?: string;
    specId?: string;
    specName?: string;
    type?: number;
    updateTime?: string;
    version?: string;
}