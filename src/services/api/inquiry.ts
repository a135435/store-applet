import { JRequest } from "@/services/index";

const enum InquiryApiEnum {
  /* 科室列表 */
  departmentList = "/applet/departmentConfig/list",
  /* 按科室id搜索医生 */
  doctorListById = "/applet/doctorEntity/listByDepartId",
  /* 搜索医生 */
  doctorSearch = "/applet/doctorConfig/search",
}

export async function getDepartmentList() {
  return JRequest.get({ url: InquiryApiEnum.departmentList });
}

export async function doctorListById(params) {
  return JRequest.post({
    url: InquiryApiEnum.doctorListById,
    params
  });
}
