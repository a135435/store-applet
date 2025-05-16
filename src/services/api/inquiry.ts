import { JRequest } from "@/services/index";

const enum InquiryApiEnum {
  /** 科室列表 */
  departmentList = "/applet/departmentConfig/list",
  /** 按科室id搜索医生 */
  doctorListById = "/applet/doctorEntity/pageByDepartId",
  /** 搜索医生 */
  doctorSearch = "/applet/doctorEntity/pageByKey",
  /** 医生推荐 */
  doctorRecommend = "/applet/doctorEntity/getCommandDoctor",
  /** 科室推荐 */
  departmentRecommend = "/applet/departmentConfig/listCommandDeparts",
}

/** 科室列表 */
export async function getDepartmentList() {
  return JRequest.get({ url: InquiryApiEnum.departmentList });
}

/** 按科室id搜索医生 */
export async function doctorListById(params) {
  return JRequest.post({
    url: InquiryApiEnum.doctorListById,
    params
  });
}

/** 搜索医生 */
export async function doctorSearch(params) {
  return JRequest.post({
    url: InquiryApiEnum.doctorSearch,
    params
  });
}

/** 医生推荐 */
export async function doctorRecommend() {
  return JRequest.get({
    url: InquiryApiEnum.doctorRecommend,
  });
}

/** 科室推荐 */
export async function departmentRecommend() {
  return JRequest.get({
    url: InquiryApiEnum.departmentRecommend,
  });
}
