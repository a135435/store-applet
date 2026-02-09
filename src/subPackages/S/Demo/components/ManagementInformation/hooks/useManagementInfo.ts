import { computed, ref } from "vue";
import {useExamDetail} from "@/hooks/S/useExamDeatil"
import {useMessages} from '@/hooks/S/useMessage';

// 经营信息接口
export interface ManagementInfo {
  name: string; // 主播真实姓名
  contactInfo: string; // 直播间经营者联系方式
  orgName: string; // 直播间经营组织
  orgCreditCode: string; // 直播间经营组织信用代码
  provinceCode: string; // 省编码
  cityCode: string; // 市编码
  districtCode: string; // 区编码
  detailAddress: string; // 详细地址
}

function useManagementInfo() {
  const message = useMessages();
  const { courseDetailReactive } = useExamDetail();

  /** 经营信息显示 */
  const isManagementInfoShow = ref<boolean>(false);

  /** 经营信息数据 */
  const managementInfo = ref<ManagementInfo | null>(null);

  /** 加载状态 */
  const isLoading = ref<boolean>(false);

  // 计算行内样式对象 - 使用百分比位置，适配不同分辨率
  const managementInfoIconStyle = computed(() => {
    return {
      top: `${40}px`,
    };
  });

  /**
   * 获取经营信息
   */
  async function fetchManagementInfo() {
    isLoading.value = true;
    try {
      let data = null;
      if (courseDetailReactive.studioOperateInfoId || courseDetailReactive.studioOperateInfoDTO) {
        data = courseDetailReactive.studioOperateInfoDTO;
      }
      managementInfo.value = data;
    } catch (error) {
      console.error("获取经营信息失败:", error);
      message.createMessageError(`获取经营信息失败:${error}`);
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * 打开经营信息弹窗
   */
  async function handleOpenManagementInfo() {
    isManagementInfoShow.value = true;
    // 如果已经有经营信息，则不需要重新获取
    if (!managementInfo.value) {
      await fetchManagementInfo();
    }
  }

  return {
    isManagementInfoShow,
    managementInfoIconStyle,
    managementInfo,
    isLoading,
    fetchManagementInfo,
    handleOpenManagementInfo,
  };
}

export default useManagementInfo;
