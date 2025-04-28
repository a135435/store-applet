import { OrderStatusEnum } from "./showConfigEum";
import { PrescriptionStatus, OrderGoodsAttribute } from "@/enum/orderTypesEnum";
export const usePrescriptionOrderSteps = () => {

    /** 只有处方单并且处方单状态为已开具或者待开具时，才显示处方单步骤 */
  const isShowPrescriptionSteps = (orderInfo) => {
    if (orderInfo.status != OrderStatusEnum.Unpaid) {
      return false;
    } else {
      return (
        orderInfo.attribute == OrderGoodsAttribute.Prescription && (
            orderInfo.presStatus == PrescriptionStatus.Issued ||
            orderInfo.presStatus == PrescriptionStatus.Pending
        )
      );
    }
  };

  return {
    isShowPrescriptionSteps,
  };
};
