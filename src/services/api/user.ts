import { JRequest } from "@/services/index";
import { basicPlatformUrl } from "@/utils/urlUtils";
import type { PageVOType } from "@/subPackages/User/prescription/types";
import { CouponUseStatusEnum } from "@/enum/userTypeEnum";
import { medicalConsultationStatus } from "@/enum/medicalConsultationEnum";

// 用户信息接口地址
const enum UserApiEnum {
  getUserInfo = "/applet/customerEntity/getCustomerInfo", //获取用户信息
  editUserInfo = "/applet/customerEntity/editCsInfo", //修改用户信息
  authentication = "/applet/customerEntity/updateCsAuth", //身份认证
  updateAvatar = "/common/upload", //上传文件
  getPres = "/applet/pres/getPres", //获取待使用处方（于1.1.4版本更换）
  countPrescribed = "/applet/pres/countPrescribed", //获取待使用处方数量
  getCountMyOrders = "/applet/order/countMyOrders", //统计我的订单数量
  getPresInfo = "/applet/pres/getPresToPaid", //获取待使用处方信息
  getUserCoupons = "/applet/customerCoupon/pageCustomerCoupon", //获取用户优惠券
}

//获取用户信息
export async function getUserInfo() {
  return JRequest.get({
    url: UserApiEnum.getUserInfo,
    requestConfig: {
      withToken: false,
    },
  });
}

// 修改用户信息
interface EditUserInfoParams {
  nickname?: string;
  img?: string;
}
export async function editUserInfo(params: EditUserInfoParams) {
  return JRequest.put({
    url: UserApiEnum.editUserInfo,
    params: { data: params },
    requestConfig: {
      withToken: false,
    },
  });
}

// 身份认证
interface AuthenticationParams {
  idNo: string;
  name: string;
}
export async function authentication(params: AuthenticationParams) {
  return JRequest.put({
    url: UserApiEnum.authentication,
    params: { data: params },
    requestConfig: {
      withToken: false,
    },
  });
}

// 上传文件
interface UpdateAvatarParams {
  files: File;
}
export async function updateAvatar(params) {
  return JRequest.post({
    url: UserApiEnum.updateAvatar,
    params,
    requestConfig: {
      withToken: false,
    },
  });
}

// 获取待使用处方
export async function getPres() {
  return JRequest.post({
    url: UserApiEnum.getPres,
    requestConfig: {
      withToken: false,
    },
  });
}

export interface PresInfo {
  /** 处方数量 */
  formularyCount: number;
  /** 处方类型 0=购药处方 1=问诊处方 */
  versionType?: number;
  /** 订单编号 如果该处方已有订单才会返回 */
  orderCode?: string;
  /** 处方ID */
  formularyId?: string | number;
  /** 购药处方药品类型 1=处方药 2=疗法 */
  presProductType?: number;
}

// 统计待使用处方数量
export async function getCountPrescribed() {
  return JRequest.get({
    url: UserApiEnum.countPrescribed,
    requestConfig: {
      withToken: false,
    },
  });
}

// 获取待使用处方信息
export async function getPresToPaid(): Promise<PresInfo> {
  return JRequest.get({
    url: UserApiEnum.getPresInfo,
    requestConfig: {
      withToken: false,
    },
  });
}

// 统计我的订单数量
export async function getCountMyOrders() {
  return JRequest.get({
    url: UserApiEnum.getCountMyOrders,
    requestConfig: {
      withToken: false,
    },
  });
}

export interface GetUserCouponsParams {
  data:{
    useStatus: CouponUseStatusEnum;
  }
  pageVO: PageVOType;
}
// 获取用户优惠券
export async function getUserCoupons(params: GetUserCouponsParams) {
  return JRequest.post({
    url: UserApiEnum.getUserCoupons,
    params,
    requestConfig: {
      withToken: false,
    },
  });
}

// 用户地址信息 接口地址
const enum UserAddressApiEnum {
  getAddressList = "/applet/customerAddress/page", //获取地址列表
  addAddress = "/applet/customerAddress/add", //新增地址
  editAddress = "/applet/customerAddress/update", //编辑地址
  deleteAddress = "/applet/customerAddress/remove", //删除地址
  defaultAddress = "/applet/customerAddress/updateIsDefault", //设置默认地址
  addressData = "/addressEntity/listByCode", //获取地址数据
}

// 获取地址信息
export async function getAddressList(params) {
  return JRequest.post({
    url: UserAddressApiEnum.getAddressList,
    params,
    requestConfig: {
      withToken: false,
    },
  });
}

// 新增地址
export interface AddAddressParams {
  address?: null | string;
  area?: null | string;
  areaId?: number | string;
  cityId?: number | string;
  cityName?: null | string;
  company?: null | string;
  companyId?: number | string;
  customerId?: number | string;
  id?: number | string;
  isDefault: number | null;
  mobile: null | string;
  name: null | string;
  province?: null | string;
  provinceId?: number | string;
  town?: null | string;
  townId?: number | string;
}
export async function addAddress(params: AddAddressParams) {
  return JRequest.post({
    url: UserAddressApiEnum.addAddress,
    params: { data: params },
    requestConfig: {
      withToken: false,
    },
  });
}

// 编辑地址
export async function editAddress(params: AddAddressParams) {
  return JRequest.put({
    url: UserAddressApiEnum.editAddress,
    params: { data: params },
    requestConfig: {
      withToken: false,
    },
  });
}

// 删除地址
interface DeleteAddressParams {
  id: number | string;
}
export async function deleteAddress(params: DeleteAddressParams) {
  return JRequest.post({
    url: UserAddressApiEnum.deleteAddress,
    params: { data: params },
    requestConfig: {
      withToken: false,
    },
  });
}

// 设置默认地址
interface DefaultAddressParams {
  id: number | string;
  isDefault: number;
}
export async function defaultAddress(params: DefaultAddressParams) {
  return JRequest.put({
    url: UserAddressApiEnum.defaultAddress,
    params: { data: params },
    requestConfig: {
      withToken: false,
    },
  });
}

// 获取地址数据
interface AddressDataParams {
  code: string;
  cateType: number;
}
export async function addressData(params: AddressDataParams) {
  return JRequest.get({
    url: `${UserAddressApiEnum.addressData}`,
    params: {
      parentCode: params.code,
      cateType: params.cateType,
    },
    requestConfig: {
      withToken: false,
    },
  });
}

// 用户地址信息 接口地址
const enum UserMedicalApiEnum {
  // 问诊单列表展示
  presNew = "/applet/pres/page/new",
  // 问诊详情
  getPresDetail = "/applet/pres/getPresDetail",
  // 取消问诊单
  cancelPres = "/applet/pres/cancelPres",
  // 我的医生列表
  myPreBook = "/applet/doctorEntity/page/myPreBook",
  // 医助后台问诊单
  physAssist = "/applet/pres/page/physAssist",
  // 我的预约列表
  presMyPreBook = "/applet/pres/page/myPreBook",
}

interface presNewParams {
  pageVO: PageVOType;
}

/** 问诊详情响应 */
export interface PresDetailResponse {
  /** 问诊单 ID */
  id: string;
  /** 问诊状态 */
  consultationStatus: medicalConsultationStatus;
  /** 预约问诊时间 */
  preBookTime: string;
  /** 问诊编号 */
  code: string;
  /** 问诊费用，单位分 */
  fee: number;
  /** 下单时间 */
  createTime: string;
  /** 退款金额，单位分 */
  refundAmount: number;
  /** 取消状态 */
  state: number;
  /** 取消原因 */
  cancelReason: string;
  /** 取消时间 */
  cancelTime: string;
}

// 问诊单列表展示
export async function presNew(params: presNewParams) {
  return JRequest.post({
    url: UserMedicalApiEnum.presNew,
    params: {
      pageVO: params.pageVO,
    },
    requestConfig: {
      withToken: false,
    },
  });
}

// 问诊详情
export async function getPresDetail(
  id: string,
  isReturnRawErrorResponse = false
): Promise<PresDetailResponse> {
  return JRequest.get({
    url: `${UserMedicalApiEnum.getPresDetail}?id=${id}`,
    requestConfig: {
      withToken: false,
      isReturnRawErrorResponse,
    },
  });
}

// 取消问诊单
export async function cancelPres(id: string) {
  return JRequest.delete({
    url: `${UserMedicalApiEnum.cancelPres}?id=${id}`,
    requestConfig: {
      withToken: false,
    },
  });
}

// 我的医生列表
export async function myPreBook(params: presNewParams) {
  return JRequest.post({
    url: UserMedicalApiEnum.myPreBook,
    params: {
      pageVO: params.pageVO,
    },
    requestConfig: {
      withToken: false,
    },
  });
}

// 医助问诊单列表
export async function physAssist(params: presNewParams) {
  return JRequest.post({
    url: UserMedicalApiEnum.physAssist,
    params: {
      pageVO: params.pageVO,
    },
    requestConfig: {
      withToken: false,
    },
  });
}
// 我的预约列表
export async function presMyPreBook(params: presNewParams) {
  return JRequest.post({
    url: UserMedicalApiEnum.presMyPreBook,
    params: {
      pageVO: params.pageVO,
    },
    requestConfig: {
      withToken: false,
    },
  });
}

/** 付费会员相关接口 */
const enum PaidMemberApiEnum {
  /** 获取付费会员配置详情 */
  getPaidMemberConfig = "/applet/paidMemberConfig/get",
  /** 获取会员费支付页信息（历史输入记录） */
  getPaidMemberPayInfo = "/applet/businessPaymentRecord/getMemberPayPageInfo",
  /** 获取付费会员主页 (已付费会员信息) */
  getPaidMemberHomePage = "/applet/businessPaymentRecord/getMemberInfo",
  /** 创建付费会员订单 */
  createPaidMemberOrder = "/applet/businessPaymentRecord/addPaymentRecord",
  /** 微信支付（需要request-no校验幂等性） */
  paidMemberWXPay = "/applet/businessPaymentRecord/pay",
  /** 主动查询付费会员微信订单 */
  paidMemberQueryOrderPayment = "/applet/businessPaymentRecord/queryPayMemberOrderPayment",
  /** 获取用户是否为付费会员 */
  isPayMember = "/applet/businessPaymentRecord/isPayMember",
}

/**
 * @description 获取用户是否为付费会员
 */
export async function getIsPayMember() {
  return JRequest.get({
    url: PaidMemberApiEnum.isPayMember,
    requestConfig: {
      withToken: false,
    },
  });
}

export interface PaidMemberConfigDTO {
  /** 推荐合作协议，存储PDF文件路径 */
  cooperationAgreement?: string;
  /** 赠送积分数，最小值0，最大值100000 */
  giftPoints?: number;
  /**  会员付费页面头图，存储图片路径 */
  headerImage?: string;
  /** 是否展示售价：1-展示，0-不展示 */
  isShowPrice?: boolean;
  /** 会员费（分），最大值10000.00元 */
  memberFee?: number;
  /** 推荐承诺书，存储PDF文件路径*/
  recommendationNotice?: string;
  /** 会员有效期（年），最小值1，最大值100*/
  validPeriod?: number;
  /** 证照提示词 */
  licenseUploadTip?: string;
}
/** 获取付费会员配置详情 */
export async function getPaidMemberConfig(): Promise<PaidMemberConfigDTO> {
  return JRequest.get({
    url: PaidMemberApiEnum.getPaidMemberConfig,
    requestConfig: {
      withToken: false,
    },
  });
}

/** 获取会员费支付页信息（历史输入记录） */
export async function getPaidMemberPayInfo() {
  return JRequest.get({
    url: PaidMemberApiEnum.getPaidMemberPayInfo,
    requestConfig: {
      withToken: false,
    },
  });
}

/** 预开通付费会员-创建订单（需要request-no校验幂等性） */
export async function createPaidMemberOrder(params: any, requestNo: string) {
  return JRequest.post({
    url: PaidMemberApiEnum.createPaidMemberOrder,
    params: { data: params },
    requestConfig: {
      withToken: false,
      extendHeaders: {
        "request-no": requestNo,
      },
    },
  });
}

/** 获取付费会员主页 (已付费会员信息) */
export async function getPaidMemberHomePage() {
  return JRequest.get({
    url: PaidMemberApiEnum.getPaidMemberHomePage,
    requestConfig: {
      withToken: false,
    },
  });
}

/** 微信支付（需要request-no校验幂等性） */
export async function paidMemberWXPay(orderCode: string, requestNo: string) {
  return JRequest.post({
    url: PaidMemberApiEnum.paidMemberWXPay,
    params: { data: { orderCode } },
    requestConfig: {
      withToken: false,
      extendHeaders: {
        "request-no": requestNo,
      },
    },
  });
}

/** 主动查询付费会员微信订单 */
export async function paidMemberQueryOrderPayment(orderCode: string) {
  return JRequest.post({
    url: PaidMemberApiEnum.paidMemberQueryOrderPayment,
    params: { data: { orderCode } },
    requestConfig: {
      withToken: false,
    },
  });
}
