import { JRequest } from "@/services/index";

// 供应商店铺接口地址
const enum SupplierStoreApiEnum {
  /** 根据供应商ID查询供应商店铺信息 */
  getBySupplierId = "/applet/supplierStore/getBySupplierId",
}

/**
 * 请求参数接口：根据供应商ID查询供应商店铺信息
 */
export interface GetSupplierStoreBySupplierIdParams {
  /** 供应商ID */
  supplierId: string;
}

/**
 * SupplierStoreDTO - 供应商店铺信息
 */
export interface SupplierStoreDTO {
  /** 店铺ID */
  id?: string;
  /** 店铺头像 */
  storeAvatar?: string;
  /** 店铺名称 */
  storeName?: string;
  /** 供应商ID */
  supplierId?: string;
  /** 店铺证件照，多个以逗号分隔 */
  storeCertImages?: string;
  /** 店铺证件照列表 */
  storeCertImagesList?: string[];
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
  [property: string]: any;
}

/**
 * 根据供应商ID查询供应商店铺信息
 * @param params 请求参数，包含供应商ID
 * @returns Promise<SupplierStoreDTO> 供应商店铺信息
 */
export async function getSupplierStoreBySupplierId(
  params: GetSupplierStoreBySupplierIdParams
): Promise<SupplierStoreDTO> {
  return JRequest.get({
    url: `${SupplierStoreApiEnum.getBySupplierId}?supplierId=${params.supplierId}`,
  });
}

