import { JRequest } from "@/services/index";
import { sPlatformUrl } from "@/utils/S/urlUtils";
const enum ProductApiEnum {
  detail = "/applet/product/manage/detail",
  nonPres = "/applet/sg/order/confirmOrder",
  countPrice = "/applet/cartItem/countPrice",
  category = "/applet/product/cate/list",
  list = "/applet/mall/getProductListV2",
  createOrder = "/applet/sg/order/createOrder",
  dosageForm = "/product/manage/get/dosageForm",
  pointProduct = "/applet/pointProduct/get",
  integralConfirmOrder = "/applet/sg/order/confirmPointOrder",
}

//商品详情
export async function goodsDetail(id: string) {
  return JRequest.get({
    url: ProductApiEnum.detail,
    params: { id },
    requestConfig: {
      isQueryParams: true,
    },
  });
}

//积分商品详情
export async function goodsIntergralDetail(pointProductId: string) {
  return JRequest.get({
    url: ProductApiEnum.pointProduct,
    params: { pointProductId },
    requestConfig: {
      isQueryParams: true,
    },
  });
}

export async function queryCategoryList(params = {}) {
  return JRequest.post({
    url: sPlatformUrl(ProductApiEnum.category),
    params,
  });
}

export async function queryGoodslist(params = {}) {
  return JRequest.get({
    url: sPlatformUrl(ProductApiEnum.list),
    params,
    requestConfig: {
      isQueryParams: true,
    },
  });
}

// 非处方药订单确认
export async function nonPres(params: any) {
  return JRequest.post({
    url:ProductApiEnum.nonPres,
    params,
    requestConfig: {
      extendResHeaders: ["request-no"],
      isSgToken: true,
    },
  });
}

//创建订单
export async function createOrder(params: any, requestNo) {
  return JRequest.post({
    url: ProductApiEnum.createOrder,
    params: { data: params, transno: requestNo },
    requestConfig: {
      extendResHeaders: ["request-no"],
      isSgToken: true,
    },
  });
}

export async function queryDosageForm(params = {}) {
  return JRequest.post({
    url: ProductApiEnum.dosageForm,
    params,
  });
}

//积分商品订单确认
export async function integralConfirmOrder(params: any) {
  return JRequest.post({
    url: ProductApiEnum.integralConfirmOrder,
    params,
    requestConfig: {
      extendResHeaders: ["request-no"],
      isSgToken: true,
    },
  });
}
