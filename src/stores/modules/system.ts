import { defineStore } from "pinia";
import { stores } from "@/stores";
import { StoreNamesEnum, StoreQualityEnum, StorePayMode, StoreFyPayMode, StoreTypeEnum, NowOrderType } from "@/enum/storeNamesEnum";
import { userInfoStore } from "@/stores/modules/user";
import { createCacheStorage } from "@/utils/cache/storage";
import { CacheConfig } from "@/utils/cache/config";

export interface SystemInterface {
  /** 版本 */
  version: string;
  /** 是否限制显示健康板块内容 */
  isLimit: boolean;
  /** 是否开启积分商城 */
  isShowIntegralStore: boolean;
  /**商城性质 */
  storeQuality: StoreQualityEnum.public;
  /** 导航配置 */
  navigationConfigList?: [];
  /** 支付方式  */
  payMode: StorePayMode;
  /** 富友支付方式 */
  fyPayMode: StoreFyPayMode;
  /** 商城类型 */
  storeType: number;
  /**当前订单类型 */
  nowOrderType: NowOrderType;
  /** 是否开启分销功能 */
  isUsingDistribution: boolean;
  /** 被邀请key(点击分销员链接获取的)  */
  sharingInfoKey: string;
  /** 当前用户邀请key */
  inviteKey?: string;
  /** 医疗机构名称 */
  institutionName?: string;
  /** imSdkAppId */
  imSdkAppId?: number;
  /** 是否审核模式 */
  isAudit: boolean;
  /** 是否必填身份证 */
  isAddIdNo?: boolean;
  /** 是否开启退款/售后入口 */
  isAfterSaleEnabled: boolean;
  /** 内容类型 */
  homepageDisplayContent: string;
  /** 是否启用付费会员 */
  isEnablePayMember: boolean;
  /** 商品价格是否仅会员可见 */
  isShowPriceByVip: boolean;
  /** 虚拟订单是否需要录入信息 */
  isVirtualProductAddress: boolean;
    /** 图片前缀 */
    imgPrefix: string
    /** 入口链接 */
    entryUrl: string,
  /** 物流渠道 1=微信官方 2=快递鸟 */
  logisticsChannels:number
  /** 是否显示医疗模块 */
  isMedicalModuleShow:boolean;
  /** 是否支持撤销退款申请 */
  isRefundRevokeEnable: boolean;
  /** 是否显示销售价 */
  isProductSalesDisplay: boolean;
  /** 订单发货是否支持仅退款*/
  isDeliveryRefundOnlyEnabled: boolean;
}

export const systemStore = defineStore(StoreNamesEnum.system, {
    state: ():SystemInterface => {
      return {
        version:'1.0.4',
        isLimit: true,
        isShowIntegralStore:true,
        storeQuality:StoreQualityEnum.public,
        payMode:StorePayMode.weChatPay,
        fyPayMode:StoreFyPayMode.currentApp,
        storeType:StoreTypeEnum.medicine,
        nowOrderType:NowOrderType.StoreOrder,
        isUsingDistribution:false,
        sharingInfoKey:'',
        inviteKey:'',
        institutionName:'',
        imSdkAppId:0,
        isAudit:false,
        isAddIdNo:true,
        isAfterSaleEnabled:false,
        homepageDisplayContent:'',
        imgPrefix: "",
        entryUrl: '',
        isEnablePayMember: false,
        isShowPriceByVip: true,
        isVirtualProductAddress: true,
        logisticsChannels:1,
        isMedicalModuleShow:false,
        isRefundRevokeEnable: false,
        isProductSalesDisplay:true, // 默认显示销售价
        isDeliveryRefundOnlyEnabled: false, // 订单发货是否支持仅退款
    };
    },
    actions: {
      setLimit(limit: boolean) {
        this.isLimit = limit;
      },
      setVersion(version: string) {
        this.version = version;
      },
      setIsShowIntegralStore(value:boolean){
        this.isShowIntegralStore = value;
      },
      setStoreQuality(quality: number) {
        this.storeQuality = quality;
      },
      setNavigationConfigList(config){
        this.navigationConfigList = config
      },
      setPayMode(type){
        this.payMode = type
      },
      setFyPayMode(type){
        this.fyPayMode = type
      },
      setStoreType(type){
        this.storeType = type
      },
      setNowOrderType(type){
        this.nowOrderType = type
      },
      setSharingInfoKey(key:string){
        this.sharingInfoKey = key;
        const authStorage = createCacheStorage(CacheConfig.sharingInfoKey);
        authStorage.set(key);
      },
      setInviteKey(key:string){
        this.inviteKey = key;
      },
      setIsUsingDistribution(value:boolean){
        this.isUsingDistribution = value
      },
      setInstitutionName(name:string){
        this.institutionName = name
      },
      setImSdkAppId(appId:number){
        this.imSdkAppId = appId
      },
      setIsAudit(value:boolean){
        this.isAudit = value
      },
      setStoCsDrugUserIdnoRadio(isAddIdNo:boolean){
        this.isAddIdNo = isAddIdNo
      },
      setIsAfterSaleEnabled(value:boolean){
        this.isAfterSaleEnabled = value
      },
      setHomepageDisplayContent(value:string){
        this.homepageDisplayContent = value
      },
      // 设置是否启用付费会员
      setIsPayMemberEnabled(value: boolean) {
        this.isEnablePayMember = value;
      },
      // 设置商品价格是否仅会员可见
      setIsShowPriceByVip(value: boolean) {
        this.isShowPriceByVip = value;
      },
      setIsVirtualProductAddress(value: boolean) {
        this.isVirtualProductAddress = value;
      },
      setLogisticsChannels(value: number) {
        this.logisticsChannels = value;
      },
    setIsMedicalModuleShow(value:boolean){
        this.isMedicalModuleShow = value
    },
    setIsRefundRevokeEnable(value: boolean) {
      this.isRefundRevokeEnable = value;
    },
    setIsProductSalesDisplay(value: boolean) {
      this.isProductSalesDisplay = value;
    },
    setIsDeliveryRefundOnlyEnabled(value: boolean) {
      this.isDeliveryRefundOnlyEnabled = value;
    }
  },
    getters:{
      getIsShowIntegralStore:state=>{
        return state.isShowIntegralStore
      },
      getStoreType:(state):boolean=>{
        if(state.storeType == StoreTypeEnum.medicine&&state.isLimit){
          return true
        }
        return false
      },
      getInstitutionName:(state):string=>{
        return state.institutionName
      },
      getImSdkAppId:(state):number=>{
        return state.imSdkAppId
      },
      getIsAudit:(state):boolean=>{
        return state.isAudit
      },
      getHomepageDisplayContent:(state):string=>{
        return state.homepageDisplayContent
      },
      // 是否启用付费会员
      getIsPayMemberEnabled: (state): boolean => {
        return state.isEnablePayMember;
      },
      // 新增：获取价格是否仅会员可见
      getIsShowPrice: (state): boolean => {
        const userStore = userInfoStore();

        // 如果未启用付费会员功能，或者价格不对会员设限，则始终可见
        if (!state.isEnablePayMember || !state.isShowPriceByVip) {
          return true;
        }

        // 启用会员功能且价格仅会员可见时，检查用户会员状态
        return userStore.isVip;
      },
      getIsVirtualProductAddress: (state): boolean => {
        return state.isVirtualProductAddress;
      },
      getLogisticsChannels: (state): number => {
      return state.logisticsChannels;
    },
    getIsRefundRevokeEnable: (state): boolean => {
      return state.isRefundRevokeEnable;
    },
    getIsProductSalesDisplay: (state): boolean => {
      return state.isProductSalesDisplay;
    },
    getIsDeliveryRefundOnlyEnabled: (state): boolean => {
      return state.isDeliveryRefundOnlyEnabled;
    }
  }
  });

  export function useSystemStoreWithoutSetup() {
    return systemStore(stores);
  }
