import { ref,reactive } from "vue";
import dayjs from "dayjs";
import { videoCommentPage,
         videoCommentPageNologin,
         videoCommentAdd,
         videoCommentDelete,
         videoCommentLike,
         getCommentConfigs,
         getCommentConfigsNoLogin,
         type videoCommentLikeType} from "@/services/api/videoComment"
import { getUserInfo } from "@/services/api/user";
import { userInfoStore } from "@/stores/modules/user";
import { storeToRefs } from "pinia";
import useCommon from "@/hooks/useCommon";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
type commentPageVOType =  {
	current: number,
  size: number,
}
const commentPageVO = reactive<commentPageVOType>(
  {
    current: 1,
    size: 20,
  }
)
const commentConfigReactive = reactive<{isButtonLimit:boolean,isCommentLimit:boolean}>(
  {
    isButtonLimit: false,
    isCommentLimit: false,
  }
)
const commentTotal = ref<number>(0)
const isLoadingRef = ref<boolean>(false)
const loadStatusRef = ref<"loading" | "noData">("loading");
const commentList = ref<any>([])
const userIdRef = ref<any>(null)
const mineInfoRef = ref<any>({
  id:'',
  nickname:'',
  img:''
})
const commentVal = ref<string>('')
const isUserCommentId = ref<string>('')
const inputType = ref<boolean>(false)
const isLike = ref<boolean>(false)
const { token } = storeToRefs(userInfoStore());
const { jumpToUrl } = useCommon()
/**获取视频评论
 * @param {string} videoId 视频ID
 */
async function getVideoCommentPage(videoId) {
  try {
    loadStatusRef.value = "loading";
    isLoadingRef.value = true
    const params = {
      data:{
        videoId
      },
      pageVO:commentPageVO
    }
    let res;
    if(!token.value){
      res = await videoCommentPageNologin(params)
    }else{
      res = await videoCommentPage(params)
    }
    const {current,size,total,records} =  res
    commentPageVO.current = Number(current)
    commentPageVO.size = Number(size)
    commentTotal.value = Number(total) 
    if(commentPageVO.current == 1){
      commentList.value = records
    }else{
      for (const item of records) {
        const exists = commentList.value.some(existingItem => existingItem.id === item.id);
        if (!exists) {
          commentList.value.push(item);
        }
      }
    }
  } catch (e) {
      uni.showToast({
          title: `获取评论失败：${e}`,
          icon: "none",
          mask: true,
      });
  } finally {
      isLoadingRef.value = false
      if (commentPageVO.current * commentPageVO.size >= commentTotal.value) {
        isLoadingRef.value = true;
        loadStatusRef.value = "noData";
        return;
      }
      loadStatusRef.value = "loading";
  }
}
/**发布视频评论
 * @param {string} videoId 视频ID
 * @param {string} comment 评论内容
 * @param {0|1} isAuthor   是否作者
 */
async function AddvideoComment(videoId,comment,isAuthor,callback?: () => void) {
  uni.showLoading({
      title: "发布中...",
      mask: true,
  });
  try {
    const params = {
      data:{
        videoId,comment,isAuthor
      }
    }
    const res = await videoCommentAdd(params)
    uni.hideLoading();
    commentVal.value = ''
    uni.showToast({
      title: `评论成功`,
      icon: "none",
      mask: true,
    });
    commentList.value.unshift(res)
    isUserCommentId.value = 'comment'+res.id
    setTimeout(()=>{
      isUserCommentId.value = ''
    },1000)

    // 评论成功回调
    if (typeof callback === 'function') {
      callback();
    }
  } catch (err) {
      uni.hideLoading();
      if(token.value){
        uni.showToast({
          title: err.data?.message|| `发布评论失败：${err}`,
          icon: "none",
          mask: true,
        });
        if(err.data?.code == '403'){
          commentConfigReactive.isCommentLimit = true
          commentVal.value = ''
        }
      }
  }
}

/**删除视频评论
 * @param {string} videoId 视频ID
 * @param {string} id 评论ID
 */
async function deleteVideoComment(videoId,id, callback?: () => void) {
  uni.showLoading({
      title: "删除中...",
      mask: true,
  });
  try {
    await videoCommentDelete(videoId,id)
    const index =  commentList.value.findIndex(item => item.id === id);
    if(index != -1){
      commentList.value.splice(index, 1);
    }
    uni.hideLoading();
    uni.showToast({
      title: `删除成功`,
      icon: "none",
      mask: true,
    });
    // 删除成功回调
    if (typeof callback === 'function') {
      callback();
    }
  } catch (e) {
      uni.hideLoading();
      uni.showToast({
          title: `删除评论失败：${e}`,
          icon: "none",
          mask: true,
      });
  }
}
/**评论点赞
 * @param {string} likeAction 点赞动作：0=取消点赞，1=点赞
 * @param {string} videoId 视频ID
 * @param {string} commentId 评论ID
 */
async function likeVideoComment(params:videoCommentLikeType) {
  if(isLike.value) return
  isLike.value = true
  /**变化状态ID */
  const index =  commentList.value.findIndex(item => item.id === params.data.commentId);
  if(index != -1){
    commentList.value[index].isLike = params.data.likeAction == 1 ? true : false
    commentList.value[index].likesCount = params.data.likeAction == 1 ? commentList.value[index].likesCount + 1 : commentList.value[index].likesCount - 1
  }
  try {
    await videoCommentLike(params)
  } catch (err) {
      /**请求失败状态恢复 */
      if(index != -1){
        commentList.value[index].isLike = params.data.likeAction == 1 ? false : true
        commentList.value[index].likesCount = params.data.likeAction == 1 ? commentList.value[index].likesCount - 1 : commentList.value[index].likesCount + 1
      }
      uni.showToast({
          title:err,
          icon: "none",
          mask: true,
      });
  }finally{
    isLike.value = false
  }
}
/**获取个人信息 */
const getUserInfoFn = async() => {
  if(!token.value) return
  try {
    const res =  await getUserInfo()
    userIdRef.value = res.id
    mineInfoRef.value = res
  } catch (err) {
      const errText = err.data?.message || '获取个人信息失败'
      uni.showToast({
          title: errText,
          icon: 'none'
      })
  }
}
/**获取评论配置 */
const getCommentConfigsFn = async() => {
  try {
    let res;
    if(!token.value){
      res = await getCommentConfigsNoLogin()
    }else{
      res = await getCommentConfigs()
    }
    commentConfigReactive.isButtonLimit = res.isButtonLimit ?? false
    commentConfigReactive.isCommentLimit = res.isCommentLimit ?? false
  } catch (err) {
    const errText = err.data?.message || '获取配置失败'
    uni.showToast({
        title: errText,
        icon: 'none'
    })
  }
}
/**
 * 格式化时间展示
 * @param {string} timeStr 时间字符串，格式为"YYYY-MM-DD HH:mm:ss"
 * @returns {string} 格式化后的时间展示
 */
function commentTimeTransition(timeStr) {
  const now = dayjs(); // 当前时间
  const targetTime = dayjs(timeStr, 'YYYY-MM-DD HH:mm:ss');
  const diffInMinutes = now.diff(targetTime, 'minute'); 

  if (diffInMinutes < 5) {
    return '刚刚';
  } else if (diffInMinutes < 60) {
    return `${diffInMinutes}分钟前`;
  } else {
    const diffInHours = now.diff(targetTime, 'hour');
    if (diffInHours < 24) {
      return `${diffInHours}小时前`;
    } else {
      return targetTime.format('YYYY/MM/DD');
    }
  }
}
function resetPage() {
  commentPageVO.current = 1
  commentPageVO.size = 20
  commentTotal.value = 0  
  commentList.value = []
}
const initProps = {
"0001":{
    customerId : '',
    isFollowed : false,
    customerName : "-",
    customerImg : "",
  }
}
// 多个二级跳转参数
const propsParamRef = ref({...initProps})
//跳转视频主页
function goToMyVideo(data) {
  const { customerImg,customerName,isFollowed='-',publisherId} = data
  propsParamRef.value[publisherId]= {customerImg,customerName,isFollowed,customerId:publisherId}
	// jumpToUrl('VideoMyPage')
  navigateTo({
    url: RouteName.VideoMyPage,
    props: {
      customerId : publisherId,
    },
  });
}
function resetPropsParamRef() {
  propsParamRef.value = {...initProps}
}

export function useVideoComment(){
    return {
      commentTimeTransition,
      getVideoCommentPage,
      isLoadingRef,
      inputType,
      loadStatusRef,
      commentList,
      commentTotal,
      commentPageVO,
      AddvideoComment,
      deleteVideoComment,
      resetPage,
      likeVideoComment,
      userIdRef,
      getUserInfoFn,
      commentVal,
      commentConfigReactive,
      getCommentConfigsFn,
      isUserCommentId,
      token,
      goToMyVideo,
      mineInfoRef,
      propsParamRef,
      resetPropsParamRef
    }
}