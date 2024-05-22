export interface card_list {
    code: string;
    id: number;
    money: number;
    orderItemDTOList: AppletOrderItemDTO[];
    presId: number;
    status: number;
    createTime:string;
    cancellationTime?:number;
    completeType:number;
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
    specId?: number | null;
    specName?: null | string;
    updateTime?: null | string;
    upper?: number | null;
}