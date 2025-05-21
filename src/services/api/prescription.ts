import {JRequest} from "@/services/index"
import type { PageVOType } from "@/subPackages/User/prescription/types";

const enum PrescriptionApi{
    myPage="/applet/pres/page",
    preDetail = "/applet/pres/getDetail",
    deletePre = "/applet/pres/delete",
    add="/applet/pres/add",
    check="/applet/pres/checkAndFindProductPresOptions",
    viewCecord='/applet/pres/getRecord',
    toEdit = '/applet/pres/toEdit',
    /** 处方药去开处方 */
    toEditPres = '/applet/pres/toEdit/pres',
    /** 获取处方单详情 */
    getFormulary = '/applet/formulary/get',
    /** 获取处方单列表 */
    getPage = '/applet/formulary/page',
    /** 问诊单列表-查看用药 */
    getPageForPresTab = '/applet/formulary/pageForPresTab',
}

interface PrescriptParams{
    data:{
        customerId?:string,
    },
    pageVO:PageVOType
}
interface getPageForPresTabParams{
    data:{
        presId?:string,
    },
    pageVO:PageVOType
}
interface getPageParams{
    pageVO:PageVOType
}
interface presProductListResponse{
    productId: string,
    productName: string,
    productPath: string,
    specName: string,
    count: number,
    rpCount: number,
    options:Array<{option:string}>
}
export interface GetDetailSumResponse{
    id:string,
    platform:string, //医院名称
    doctorName:string, //医生姓名
    diagTime:string, //开处方时间
    diagDesc:string, //诊断说明
    comment:string, //补充说明
    presFile:string, //处方文件
    name:string, //真实姓名
    gender:string, //性别
    relation:string, //与您关系：1=本人、2=子女、3=父母、4=配偶、5=其他
    maskIdNo:string, //身份证号
    maskMobile:string, //手机号
    isMedicalHi:number, //是否有病史：0=无，1=有
    allergyHi:number, //是否过敏史：0=无，1=有
    isHomeMedicalHi:number, //是否家族病史：0=无，1=有
    isLiver:number, //肝功能：0=无，1=有
    isKidney:number, //肾功能：0=无，1=有
    currentPeriod:number, //当前阶段：1=无、2=备孕、3=妊娠、4=哺乳
    status:number, //处方状态：0=未开方、1=已开方、2=已下单、9=已取消
    doctorId:string, //医生id
    productType:number, //处方商品类别：1=药品、2=疗法
    presProductList:Array<presProductListResponse> //处方相关病症
    productTherapyDrugDTO:any, //疗法产品明细
    orderJumpFlag:number, //下单购买时的跳转标识：0=没有关联订单、1=有待支付的关联订单、2=有关联订单但不是待支付状态
    orderCode:string, //订单编号
}
export interface PrescriptionAddParams {
    data: PrescriptionAddData;
    [property: string]: any;
}
export interface PrescriptionGetRecordParams {
    id:any
}
export interface PrescriptionAddData {
    /**
     * 0=药品，1=疗法
     */
    productType:number
    /**
     * 是否过敏史：0=无，1=有
     */
    allergyHi?: number;
    /**
     * 购物项ID(数组格式)
     */
    cartItemIdList: number[];
    /**
     * 当前阶段：1=无、2=备孕、3=妊娠、4=哺乳
     */
    currentPeriod?: number;
    /**
     * 用药人身份证
     */
    idNo: string;
    /**
     * 是否家族病史：0=无，1=有
     */
    isHomeMedicalHi?: number;
    /**
     * 肾功能：0=无，1=有
     */
    isKidney?: number;
    /**
     * 肝功能：0=无，1=有
     */
    isLiver?: number;
    /**
     * 是否有病史：0=无，1=有
     */
    isMedicalHi?: number;
    /**
     * 用药人手机号
     */
    mobile: string;
    /**
     * 用药人真实姓名
     */
    name: string;
    /**
     * 客户病症(数组格式)
     */
    presProductList: PresProductList[];
    /**
     * 与您关系：1=本人、2=子女、3=父母、4=配偶、5=其他
     */
    relation: number;
    [property: string]: any;
}
export interface PresProductList {
    /**
     * 数量
     */
    count: number;
    /**
     * 病症描述集合(数组格式，每个商品、每种病症为一条记录)
     */
    options: Option[];
    /**
     * 商品ID
     */
    productId: number;
    /**
     * 规格ID
     */
    specId: number;
    [property: string]: any;
}
export interface Option {
    /**
     * 病症描述
     */
    option: string;
    /**
     * 病症选项ID
     */
    optionId: number;
    [property: string]: any;
}
export interface PrescriptionCheckParams {
    data?: {
        cartItemVOList: PreCartItemVOList[] | null;  //购物项列表，该集合的ITEM，目前只需传购物项ID即可
        money: number | null; //订单总金额，单位分
        payType: number | null; //支付方式。1=全款；2=支付订金
    };
}
export interface PreCartItemVOList{
    count?: number | null; //数量
    createTime?: null | string; //创建时间
    customerId?: number | null; //客户 ID
    id?: number | null; //主键
    isAsc?: boolean | null; //排序方式
    isPres?: number | null; //是否处方药
    orderBy?: null | string; //排序字段
    presId?: number | null; //关联处方 ID
    productId?: number | null; //商品 ID
    specId?: number | null; //规格 ID
    updateTime?: null | string; //修改时间
}
export async function MyPrescript(params:PrescriptParams){
    return JRequest.post({
        url: PrescriptionApi.myPage,
        params:{
            data:{
                courseId:params.data.customerId,
            },
            pageVO:params.pageVO

        }
    });
}

//处方详情
export function GetPresctiptDetail(id:string){
    return JRequest.get({
        url: PrescriptionApi.preDetail,
        params:{
            id
        }
    });
}
//取消处方
export function DeletePrescript(id:number){
    return JRequest.delete({
        url: `${PrescriptionApi.deletePre}?id=${id}`,
        // params:{
        //     id
        // },
    });
}
// 新增处方
export async function PrescriptionAdd(params:PrescriptionAddParams){
    return JRequest.post({
        url:PrescriptionApi.add,
        params,
        requestConfig:{
            withToken:false
        },
    })
}
// 去开处方
export async function PrescriptionCheck(params:PrescriptionCheckParams){
    return JRequest.post({
        url:PrescriptionApi.check,
        params,
        requestConfig:{
            withToken:false
        },
    })
}
// 查看开方记录
export async function PrescriptionGetRecord(params:PrescriptionGetRecordParams){
    return JRequest.get({
        url:`${PrescriptionApi.viewCecord}?id=${params}`,
        requestConfig:{
            withToken:false
        },
    })
}

// 查看开方记录
export async function PrescriptionToEdit(params){
    return JRequest.post({
        url:PrescriptionApi.toEdit,
        params,
    })
}

/** 处方药去开处方 */
export async function PrescriptionToEditPres(orderCode:string){
    return JRequest.post({
        url:`${PrescriptionApi.toEditPres}?orderCode=${orderCode}`,
    })
}

/** 处方配置Api */
export const enum PrescriptionConfigApi{
    /** 获取疗法下单是否在线开方配置 */
    getTherapyOnlinePrescriptionConfig = "/applet/globalConfigs/getOnlinePresForTherapyConfigs",
}

export async function getTherapyOnlinePrescriptionConfig(){
    return JRequest.get({
        url:PrescriptionConfigApi.getTherapyOnlinePrescriptionConfig,
    })
}

// 查看处方单详情
export async function GetFormulary(id:string){
    return JRequest.get({
        url:`${PrescriptionApi.getFormulary}?id=${id}`,
        requestConfig:{
            withToken:false
        },
    })
}
// 查看开方记录
export async function getPage(params:getPageParams){
    return JRequest.post({
        url:PrescriptionApi.getPage,
        params:{
            pageVO:params.pageVO
        },
        requestConfig:{
            withToken:false
        },
    })
}
// 查看开方记录
export async function getPageForPresTab(params:getPageForPresTabParams){
    return JRequest.post({
        url:PrescriptionApi.getPageForPresTab,
        params:{
            data:{
                presId:params.data.presId,
            },
            pageVO:params.pageVO

        },
        requestConfig:{
            withToken:false
        },
    })
}

