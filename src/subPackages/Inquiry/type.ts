import type { DoctorDetail } from "@/services/api/inquiry";
export interface DoctorEntityPageDTO extends DoctorDetail {
    id: number | string;
}

const doctorTitleEnum = {
    'director':1,
    'viceDirector':2,
    'attendingPhysician':3,
    'residentPhysician':4,
    'medicalAssistant':5,
}

export const doctorTitleMap = {
    [doctorTitleEnum.director]: '主任医师',
    [doctorTitleEnum.viceDirector]: '副主任医师',
    [doctorTitleEnum.attendingPhysician]: '主治医师',
    [doctorTitleEnum.residentPhysician]: '住院医师',
    [doctorTitleEnum.medicalAssistant]: '医士',
}

export const enum messageFlowEnum {
    in = 1,
    out = 2,
    system = 3
}
