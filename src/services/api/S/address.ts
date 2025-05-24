import { JRequest } from "@/services";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
const systemStore = useSystemStoreWithoutSetup();
// 用户地址信息 接口地址
const enum UserAddressApiEnum {
  getAddressList = "/applet/sg/customerAddress/page", //获取地址列表
  addAddress = "/applet/sg/customerAddress/add", //新增地址
  editAddress = "/applet/sg/customerAddress/update", //编辑地址
  deleteAddress = "/applet/sg/customerAddress/remove", //删除地址
  defaultAddress = "/applet/sg/customerAddress/updateIsDefault", //设置默认地址
  addressData = "/addressEntity/listByCode", //获取地址数据
}

export async function getAddressList(params) {
  return JRequest.post({
    url: UserAddressApiEnum.getAddressList,
    params,
    requestConfig: {
      skipCrypto: true,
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
      skipCrypto: true,
    },
  });
}

// 编辑地址
export async function editAddress(params: AddAddressParams) {
  return JRequest.put({
    url: UserAddressApiEnum.editAddress,
    params: { data: params },
    requestConfig: {
      skipCrypto: true,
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
      skipCrypto: true,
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
      skipCrypto: true,
    },
  });
}

// 获取地址数据
interface AddressDataParams {
  code: string;
  cateType: number;
}
export async function addressData(params: AddressDataParams) {
  return JRequest.post({
    url: UserAddressApiEnum.addressData,
    params: { data: { parentCode: params.code, cateType: params.cateType } },
    requestConfig: {
      skipCrypto: true,
    },
  });
}
