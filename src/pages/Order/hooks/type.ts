export interface card_list {
    code: string;
    id: number;
    money: number;
    orderItemDTOList: AppletOrderItemDTO[];
    presId: number;
    status: number;
    customerName:string;
    customerNickname:string;
    fromType:number;
    createTime:string;
    cancellationTime?:number;
    completeType:number;
    timeData:{
        days:0,
        hours:0,
        minutes:0,
        seconds:0
    }
}

export interface afterSale_list {
    action?: number[] | null;
    actualRefundAmount?: number | null;
    addressId?: number | null;
    createBy?: number | null;
    createTime?: null | string;
    id?: number | null;
    isDeleted?: number | null;
    orderCode?: null | string;
    orderId?: number | null;
    orderItemDTOList?: OrderItemDTO[] | null;
    phone?: null | string
    reason?: number | null;
    reasonDescription?: null | string;
    recordNo?: number | null;
    refundAmount?: number | null;
    rejectionReasonDescription?: null | string;
    shipCompanyCode?: null | string;
    shipCompanyName?: null | string;
    shipStatus?: number | null
    state?: number | null;
    trackingNo?: null | string;
    type?: number | null;
    updateBy?: number | null;
    updateTime?: null | string;
    cancellationTime?:number;
    completeType?:number;
    timeData?:{
        days:0,
        hours:0,
        minutes:0,
        seconds:0
    }
}

interface AppletOrderItemDTO{
    count?: number | null;
    createTime?: null | string;
    id?: number | null;
    isPres?: number | null;
    orderId?: number | null;
    price?: number | null;
    productId?: number | null;
    productImgPath?: null | string;
    productName?: null | string;
    productFrontName?: null | string;
    specId?: number | null;
    specName?: null | string;
    updateTime?: null | string;
    upper?: number | null;
}

interface OrderItemDTO {
    cashOnDelivery?: number | null;
    count?: number | null;
    createTime?: null | string;
    downPayment?: number | null;
    id?: number | null;
    isCashOnDelivery?: number | null;
    isDownPayment?: number | null;
    isPres?: number | null;
    onlinePayment?: number | null;
    orderId?: number | null;
    payType?: number | null;
    price?: number | null;
    productFrontName?: null | string;
    productId?: number | null;
    productImgPath?: null | string;
    productName?: null | string;
    specId?: number | null;
    specName?: null | string;
    type?: number | null;
    updateTime?: null | string;
    upper?: number | null;
    version?: number | null;
}