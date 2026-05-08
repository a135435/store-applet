import type { PrescriptionStatus,OrderGoodsAttribute } from "@/enum/orderTypesEnum";
export interface card_list {
    code: string;
    id: number;
    money: number;
    type: number | null;
    orderItemDTOList: AppletOrderItemDTO[];
    presId: string;
    status: number;
    allocationState?: number;
    customerName:string;
    customerNickname:string;
    fromType:number;
    createTime:string;
    cancellationTime?:number;
    wxPayNo?:string;
    isShippingInfoPushWx:boolean;
    completeType:number;
    presStatus:PrescriptionStatus;
    presLink?:string;
    presVersionType?:number;
    isDisplayConfirmReceiptButton?:boolean;
    timeData:{
        days:0,
        hours:0,
        minutes:0,
        seconds:0
    },
    attribute:OrderGoodsAttribute,
    /** 中药单价(每剂) */
    chineseMedicineUnitPrice?:number;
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
    },
    refundApplyDeadline?: null | string;
}

export interface afterSaleObj{
    action?: number[] | null;
    actualRefundAmount?: number | null;
    addressId?: number | null;
    afterSaleHistoryDTOList?: AfterSaleHistoryDTO[] | null;
    afterSaleImgDTOList?: AfterSaleImgDTO[] | null;
    createBy?: number | null;
    createTime?: null | string;
    customerAddressDTO?: CustomerAddressDTO;
    id?: number | null;
    isDeleted?: number | null;
    orderCode?: null | string;
    orderEntityDTO?: OrderEntityDTO;
    orderId?: number | null;
    orderItemDTOList?: AfterOrderItemDTO[] | null;
    phone?: null | string;
    reason?: number | null;
    reasonDescription?: null | string;
    recordNo?: number | null;
    refundAmount?: number | null;
    rejectionReasonDescription?: null | string;
    returnsDeadline?: null | string;
    shipCompanyCode?: null | string;
    shipCompanyName?: null | string;
    shipStatus?: number | null;
    state?: number | null;
    refundType?: number | null;
    trackingNo?: null | string;
    type?: number | null;
    updateBy?: number | null;
    updateTime?: null | string;
    cancellationTime?:number;
    timeData?:{
        days:number,
        hours:number,
        minutes:number,
        seconds:number
    }
}

interface AfterSaleHistoryDTO {
    createBy?: number | null;
    createTime?: null | string;
    id?: number | null;
    recordNo?: number | null;
    state?: number | null;
    updateBy?: number | null;
    updateTime?: null | string;
}

interface AfterSaleImgDTO {
    createTime?: null | string;
    id?: number | null;
    img?: null | string;
    path?: null | string;
    recordNo?: number | null;
    updateTime?: null | string;
}

interface CustomerAddressDTO {
    address?: null | string;
    area?: null | string;
    cityId?: number | null;
    cityName?: null | string;
    company?: null | string;
    companyId?: number | null;
    createBy?: number | null;
    createTime?: null | string;
    customerId?: number | null;
    id?: number | null;
    isActivated?: number | null;
    isDefault?: number | null;
    isSnapshot?: number | null;
    mobile?: null | string;
    name?: null | string;
    province?: null | string;
    provinceId?: number | null;
    town?: null | string;
    townId?: number | null;
    type?: number | null;
    updateBy?: number | null;
    updateTime?: null | string;
}

interface OrderEntityDTO {
    addrId?: number | null;
    allocationState?: number | null;
    afterSaleState?: number | null;
    cancelTime?: null | string;
    cashOnDelivery?: number | null;
    code?: null | string;
    completeTime?: null | string;
    completeType?: number | null;
    createBy?: number | null;
    createTime?: null | string;
    customerId?: number | null;
    customerName?: null | string;
    fromType?: number | null;
    goodsAmount?: number | null;
    id?: number | null;
    isDeleted?: number | null;
    money?: number | null;
    onlinePayment?: number | null;
    payedMoney?: number | null;
    payRecordId?: number | null;
    payStatus?: number | null;
    payTime?: null | string;
    payType?: number | null;
    presId?: number | null;
    shareId?: null | string;
    shipCompanyCode?: null | string;
    shipCompanyName?: null | string;
    shippingFee?: number | null;
    shipTime?: null | string;
    status?: number | null;
    thirdCourseId?: number | null;
    thirdCourseName?: null | string;
    thirdDealerId?: number | null;
    thirdDealerName?: null | string;
    thirdGroupMgrId?: number | null;
    thirdGroupMgrName?: null | string;
    thirdMemberId?: number | null;
    trackingNo?: null | string;
    updateBy?: number | null;
    updateTime?: null | string;
}

interface AfterOrderItemDTO {
    cashOnDelivery?: number | null;
    count?: number | null;
    createTime?: null | string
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
    specName?: null | string
    type?: number | null;
    updateTime?: null | string;
    upper?: number | null;
    version?: number | null;
}

interface AppletOrderItemDTO{
    count?: number | null;
    createTime?: null | string;
    id?: number | null;
    type: number | null;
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
    exchangePoints?: number | null;
    exchangePrice?: number | null;
    /** 药品类型 1=中药 2=西药 */
    medicineType?: number | null;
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
