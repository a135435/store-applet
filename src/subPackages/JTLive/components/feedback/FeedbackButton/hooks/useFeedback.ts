/**
 * useFeedback - 直播间反馈投诉 Hook
 *
 * @description
 * 管理直播间反馈投诉功能，复用录播投诉项与提交接口。
 * 使用 JTLive 页面上下文组装参数，支持用户反馈直播问题。
 *
 * @features
 * - 投诉选项列表：预定义的多级投诉分类
 * - 弹窗状态管理：主弹窗和提交弹窗联动
 * - 参数组装：从页面上下文和用户状态获取必要信息
 * - API域名切换：投诉接口使用独立的域名
 * - 状态自动清理：弹窗关闭时自动重置状态
 *
 * @example
 * ```typescript
 * const {
 *   showFeedbackEntry,
 *   showFeedbackPopup,
 *   handleOpenFeedback,
 *   handleSelectParent,
 * } = useFeedback()
 * ```
 */

import { computed, ref, watch } from 'vue'
import { getSystemVarValueByList } from '@/services/api/S/system'
import { newSndComplain } from '@/services/api/S/pool'
import { SystemVarEnum } from '@/enum/S/systemVar'
import { useUserStoreWithoutSetup } from '@/stores/S/user'
import { useUserInfoStoreWithoutSetup } from '@/stores/modules/user'
import { createCacheStorage } from '@/utils/cache/storage'
import { CacheConfig } from '@/utils/S/cache/config'
import { useMessages } from '@/subPackages/JTLive/modules/im/legacy/useMessage'
import { JT_LIVE_BOTTOM_ENTRY_INDEX, useLiveBottomEntryStyle, useLiveRoomPageContext } from '@/subPackages/JTLive/pages/index/hooks/useLiveRoomPageContext'

interface ComplaintOption {
  label: string
  value: string
  children?: ComplaintOption[]
}

const complaintOptionsList: ComplaintOption[] = [
  {
    label: '网页包含欺诈咨询（如：假红包）',
    value: '1',
  },
  {
    label: '网络包含违法资讯',
    value: '2',
    children: [
      { label: '色情', value: '2-1' },
      { label: '暴力血腥', value: '2-2' },
      { label: '政治敏感', value: '2-3' },
      { label: '赌博', value: '2-4' },
    ],
  },
  {
    label: '网络可能包含谣言资讯',
    value: '3',
  },
  {
    label: '网络包含诱导分享/关注性质的内容',
    value: '4',
    children: [
      { label: '好友协助加速', value: '4-1' },
      { label: '砍价', value: '4-2' },
      { label: '任务收集', value: '4-3' },
      { label: '诱导下载', value: '4-4' },
    ],
  },
  {
    label: '网络包含（虚假/抽奖性质/诈骗）团购资讯',
    value: '5',
  },
  {
    label: '网络包含虚拟付款资讯',
    value: '6',
  },
  {
    label: '网络包含不合适的内容对我造成骚扰',
    value: '7',
    children: [
      { label: '内容低俗/题文不符', value: '7-1' },
      { label: '骚扰/广告/垃圾资讯', value: '7-2' },
    ],
  },
  {
    label: '网络包含有偿投票资讯',
    value: '8',
  },
  {
    label: '网络包含隐私泄露风险',
    value: '9',
    children: [
      { label: '收集个人隐私资讯（如：钓鱼链接）', value: '9-1' },
      { label: '违规使用用户大头贴', value: '9-2' },
    ],
  },
  {
    label: '页面功能问题',
    value: '10',
    children: [
      { label: '页面显示异常(如：白屏等)', value: '10-1' },
      { label: '点击"查看详情"按钮无反应', value: '10-2' },
      { label: '点击"提交"按钮无反应', value: '10-3' },
    ],
  },
  {
    label: '内容播放问题',
    value: '11',
    children: [
      { label: '内容与标题不符', value: '11-1' },
      { label: '内容质量不高', value: '11-2' },
      { label: '内容不合规', value: '11-3' },
      { label: '播放过程卡顿', value: '11-4' },
      { label: '无法播放内容', value: '11-5' },
    ],
  },
  {
    label: '产品售后问题',
    value: '12',
  },
  {
    label: '其他问题反馈',
    value: '13',
  },
]

export function useFeedback() {
  const {
    liveInfo,
    liveCourseDetailReactive,
    showStatusView,
    initStatus,
  } = useLiveRoomPageContext()

  const userStore = useUserStoreWithoutSetup()
  const userInfoStore = useUserInfoStoreWithoutSetup()
  const { createMessageError, createMessageSuccess } = useMessages()
  const stateCacheStorage = createCacheStorage(CacheConfig.State)
  const sApiStorage = createCacheStorage(CacheConfig.SApi)
  const dpDomainStorage = createCacheStorage(CacheConfig.DpCosDomainApi)

  const showFeedbackPopup = ref(false)
  const showFeedbackSubmitPopup = ref(false)
  const selectedParentInfo = ref<ComplaintOption | null>(null)
  const selectedChildrenList = ref<ComplaintOption[]>([])
  const feedbackText = ref('')
  const apiPrefix = ref('')
  const customerCsAppId = ref('')

  const showFeedbackEntry = computed(() => {
    // initStatus 守卫：防止初始化未完成时（loading）因 courseStatus 已被设置
    // 导致 showStatusView=false 而错误显示反馈按钮
    return initStatus.value === 'success' && !showStatusView.value && !!(liveCourseDetailReactive.id || liveInfo.value?.liveId)
  })

  // 反馈入口下移到底部讲解商品浮窗上方（贴近讲解商品）
  const feedbackIconStyle = useLiveBottomEntryStyle(JT_LIVE_BOTTOM_ENTRY_INDEX.feedback)

  function resetFeedbackState() {
    selectedParentInfo.value = null
    selectedChildrenList.value = []
    feedbackText.value = ''
  }

  async function ensureFeedbackConfig() {
    if (apiPrefix.value && customerCsAppId.value) {
      return
    }

    const [domainResp, appIdResp] = await getSystemVarValueByList([
      SystemVarEnum.CustomerCsDomain,
      SystemVarEnum.CustomerCsAppID,
    ])

    apiPrefix.value = String(domainResp?.value || '')
    customerCsAppId.value = String(appIdResp?.value || '')
  }

  function buildComplaintParams() {
    const cachedState: any = stateCacheStorage.get() || userStore.officialState || {}
    const cachedCourse = cachedState?.courseDto || {}

    return {
      wxappEntityId: String(cachedState?.id || userStore.officialState?.id || ''),
      memberId: String(userStore.userInfo?.id || ''),
      nickname: String(userStore.userInfo?.name || ''),
      groupMgrId: String(liveCourseDetailReactive.groupMgrId || userStore.userInfo?.groupMgrId || ''),
      dealerId: String(liveCourseDetailReactive.dealerId || userStore.userInfo?.dealerId || ''),
      mobile: String(userInfoStore.userInfo?.mobileEncrypt || userStore.userInfo?.encryptMobile || ''),
      state: String(cachedState?.state || userStore.officialState?.state || ''),
      courseId: String(liveCourseDetailReactive.id || cachedCourse?.id || liveInfo.value?.liveId || ''),
      courseTplId: String(liveCourseDetailReactive.courseTplId || cachedCourse?.courseTplId || liveInfo.value?.courseTplId || ''),
      courseType: Number(liveCourseDetailReactive.playType ?? 1),
      courseName: String(liveCourseDetailReactive.title || cachedCourse?.listTitle || liveInfo.value?.title || ''),
      complaintType: String(selectedParentInfo.value?.label || ''),
      appId: customerCsAppId.value,
    }
  }

  function applyComplaintDomain() {
    dpDomainStorage.set(apiPrefix.value)
    sApiStorage.set('dpComsDimain')
  }

  function restoreApiDomain() {
    sApiStorage.set('dp')
  }

  async function submitComplaint(complaintValue: string) {
    if (!selectedParentInfo.value) {
      createMessageError('请选择反馈类型')
      return false
    }

    if (!apiPrefix.value || !customerCsAppId.value) {
      createMessageError('反馈配置加载失败，请稍后重试')
      return false
    }

    applyComplaintDomain()

    try {
      await newSndComplain(apiPrefix.value, {
        data: {
          ...buildComplaintParams(),
          complaintValue,
        },
      })
      createMessageSuccess('我们已收到您的反馈，谢谢')
      return true
    }
    catch (error) {
      createMessageError(`提交反馈异常，稍后再试:${error}`)
      return false
    }
    finally {
      restoreApiDomain()
    }
  }

  function handleSelectParent(option: ComplaintOption) {
    selectedParentInfo.value = option
    feedbackText.value = ''
    selectedChildrenList.value = Array.isArray(option.children) ? option.children : []
    showFeedbackSubmitPopup.value = true
  }

  async function handleSelectChild(option: ComplaintOption) {
    const success = await submitComplaint(option.label)
    if (!success) {
      return
    }

    showFeedbackSubmitPopup.value = false
    showFeedbackPopup.value = false
  }

  async function handleSubmitFeedback() {
    const value = feedbackText.value.trim()
    if (!value) {
      createMessageError('请输入您的反馈内容')
      return
    }

    if (value.length > 200) {
      createMessageError('反馈内容过长，请重新输入')
      return
    }

    const success = await submitComplaint(value)
    if (!success) {
      return
    }

    showFeedbackSubmitPopup.value = false
    showFeedbackPopup.value = false
  }

  async function handleOpenFeedback() {
    resetFeedbackState()
    showFeedbackPopup.value = true

    try {
      await ensureFeedbackConfig()
    }
    catch (error) {
      showFeedbackPopup.value = false
      createMessageError(`获取反馈配置失败:${error}`)
    }
  }

  watch(showFeedbackPopup, (value) => {
    if (!value) {
      showFeedbackSubmitPopup.value = false
      resetFeedbackState()
    }
  })

  watch(showFeedbackSubmitPopup, (value) => {
    if (!value) {
      feedbackText.value = ''
      selectedChildrenList.value = []
    }
  })

  watch(showStatusView, (value) => {
    if (!value) {
      return
    }

    showFeedbackPopup.value = false
    showFeedbackSubmitPopup.value = false
    resetFeedbackState()
  })

  return {
    showFeedbackEntry,
    feedbackIconStyle,
    showFeedbackPopup,
    showFeedbackSubmitPopup,
    selectedParentInfo,
    selectedChildrenList,
    feedbackText,
    complaintOptionsList,
    handleOpenFeedback,
    handleSelectParent,
    handleSelectChild,
    handleSubmitFeedback,
  }
}
