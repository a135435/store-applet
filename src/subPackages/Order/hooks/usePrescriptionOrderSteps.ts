import { OrderStatusEnum } from "./showConfigEum";
import { PrescriptionStatus } from "@/enum/orderTypesEnum";
export const usePrescriptionOrderSteps = () => {
  const isShowPrescriptionSteps = (orderInfo) => {
    if (orderInfo.status != OrderStatusEnum.Unpaid) {
      return false;
    } else {
      return (
        orderInfo.presStatus == PrescriptionStatus.Issued ||
        orderInfo.presStatus == PrescriptionStatus.Pending
      );
    }
  };

  return {
    isShowPrescriptionSteps,
  };
};
