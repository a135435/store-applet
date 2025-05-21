import { getJumpFlagForCounseling } from "@/services/api/inquiry";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { useChat } from "@/subPackages/Inquiry/hooks/useChat";
const { chatInit,inquiryDoctorInfo } = useChat();
export const useDoctor = () => {

    /** 接诊状态 */
    const getConsultationStatus = (doctorDetail) => {
        return doctorDetail.isPictureText == 1 && doctorDetail.onlineStatus == 1;
    }
    /** 获取咨询状态 */
    const getJumpFlagForCounselingFn = async (doctorDetail) => {
        uni.showLoading({
            title: '加载中...',
            mask: true,
        })
        getJumpFlagForCounseling(doctorDetail.id).then(res => {
            /**
             * 跳转标识：1=待支付；2=待接诊；3=咨询中；4=已完成；5=已取消
             * 若返回2，则跳转待接诊界面；
             * 若返回3，则跳转医患会话页；
             * 若无上述情况，都跳转患者【症状描述】界面
             */
            const { consultationStatus, presId, imConversationDTO } = res
            if(consultationStatus == 2){
                navigateTo({
                    url: RouteName.InquiryPending,
                    props:{
                        inquiryId:res.presId,
                    }
                })
            }else if(res == 3){
                Object.assign(inquiryDoctorInfo.value,imConversationDTO)
                chatInit(imConversationDTO.doctorImUserId,imConversationDTO.imUserSig)
                navigateTo({
                    url: RouteName.InquiryChat,
                    props:{
                        inquiryId:res.presId,
                    }
                })
            }else{
                navigateTo({
                    url: RouteName.InquirySymptomDescription,
                    props:{
                        doctorId:doctorDetail.id,
                        consultationDuration:doctorDetail.duration,
                        consultationFee:doctorDetail.consultationFee,
                    }
                })
            }
            uni.hideLoading();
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
