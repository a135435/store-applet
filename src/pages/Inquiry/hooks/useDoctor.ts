import { getJumpFlagForCounseling } from "@/services/api/inquiry";
export const useDoctor = () => {

    /** 接诊状态 */
    const getConsultationStatus = (doctorDetail) => {
        return doctorDetail.isPictureText == 1 && doctorDetail.onlineStatus == 1;
    }

    /** 获取咨询状态 */
    const getJumpFlagForCounselingFn = async (doctorId: string | number) => {
        uni.showLoading({
            title: '加载中...',
            mask: true,
        })
        getJumpFlagForCounseling(doctorId).then(res => {
            /**
             * 跳转标识：1=待支付；2=待接诊；3=咨询中；4=已完成；5=已取消
             * 若返回2，则跳转待接诊界面；
             * 若返回3，则跳转医患会话页；
             * 若无上述情况，都跳转患者【症状描述】界面
             */
            uni.showToast({
                title: `获取咨询状态:${res}`,
                icon: 'none'
            })
        }).catch(err => {
            uni.showToast({
                title: `获取咨询状态失败:${err.message}`,
                icon: 'none'
            })
        })
        
    }

  return {
    getConsultationStatus,
    getJumpFlagForCounselingFn
  };
};
