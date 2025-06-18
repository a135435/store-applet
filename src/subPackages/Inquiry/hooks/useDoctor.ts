import { getJumpFlagForCounseling } from "@/services/api/inquiry";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { InquiryTypeEnum, DoctorEntityPageDTO } from "@/subPackages/Inquiry/type";
import { useChat } from "@/hooks/useChat";
const { chatInit,chatConversationDTO, getOnlineMessage } = useChat();
export const useDoctor = () => {

    /** 接诊状态 */
    const getConsultationStatus = (doctorDetail) => {
        return (doctorDetail.isPictureText == 1 || doctorDetail.isVideo == 1) && doctorDetail.onlineStatus == 1;
    }
    /** 获取咨询状态 */
    const getJumpFlagForCounselingFn = async (doctorDetail:DoctorEntityPageDTO,type: InquiryTypeEnum) => {
        uni.showLoading({
            title: '加载中...',
            mask: true,
        })
        getJumpFlagForCounseling(doctorDetail.id,type).then(async (res) => {
            /**
             * 跳转标识：1=待支付；2=待接诊；3=咨询中；4=已完成；5=已取消
             * 若返回2，则跳转待接诊界面；
             * 若返回3，则跳转医患会话页 需初始化IM ；
             * 若无上述情况，都跳转患者【症状描述】界面
             */
            const { consultationStatus, presId, imConversationDTO } = res
            if(consultationStatus == 2){
                navigateTo({
                    url: RouteName.InquiryPending,
                    props:{
                        doctorId:doctorDetail.id,
                        inquiryId:res.presId,
                    }
                })
                uni.hideLoading();
            }else if(consultationStatus == 3){
                if (type == InquiryTypeEnum.PictureText) {
                    toChat(imConversationDTO);
                }else{    
                    navigateTo({
                        url: RouteName.Live,
                        props:{
                            inquiryId:presId,
                        }
                    })
                }
                uni.hideLoading();
            }else{
                navigateTo({
                    url: RouteName.InquirySymptomDescription,
                    props:{
                        doctorId:doctorDetail.id,
                        consultationDuration: type == InquiryTypeEnum.PictureText ? doctorDetail.pictureDuration : doctorDetail.videoDuration,
                        consultationFee:type == InquiryTypeEnum.PictureText ? doctorDetail.consultationFee : doctorDetail.videoConsultationFee,
                        inquiryType:type,
                    }
                })
                uni.hideLoading();
            }
        }).catch(err => {
            uni.showToast({
                title: `获取咨询状态失败:${err}`,
                icon: 'none'
            })
        })
        
        async function toChat (imConversationDTO){
            chatConversationDTO.value.doctorId = doctorDetail.id
                Object.assign(chatConversationDTO.value,imConversationDTO)
                await chatInit(imConversationDTO.imUserId,imConversationDTO.imUserSig)
                getOnlineMessage().then(() => {
                    navigateTo({
                        url: RouteName.InquiryChat,
                        props:{
                            inquiryId:imConversationDTO.presId,
                        }
                    })
                    uni.hideLoading();
                }).catch(err => {
                    uni.showToast({
                        title: `IM登录失败：${err}`,
                        icon: 'none'
                    })
                })
        }
    }

  return {
    getConsultationStatus,
    getJumpFlagForCounselingFn
  };
};
