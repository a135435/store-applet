<template>
  <DefaultLayouts>
    <view class="other-account-details">
      <image class="account-bg" :src="accountBG" mode="scaleToFill" />
      <!-- 返回 -->
      <view
        class="nav-bar-wrapper"
        :style="{
          height: `${rectInfo.height}px`,
          top: `${rectInfo.top}px`,
          paddingLeft: '34rpx',
        }"
      >
        <view class="nav-bar" @click="goBack">
          <van-icon name="arrow-left" />
        </view>
      </view>
      <!-- 作者信息 -->
      <view class="account-info" :style="{ paddingTop: `${rectInfo.bottom}px` }">
        <!-- 头像信息 -->
        <image class="avatar" :src="userMsg.customerImg?userMsg.customerImg:defaultAvatar" mode="scaleToFill" />
        <view class="info-wrapper">
          <view class="name">{{ userMsg.customerName }}</view>
          <view class="follow-btn" @click="handleFollow" v-if="userIdRef != userMsg.customerId">
            <image :src="addLight" class="follow-icon" v-if="!userMsg.isFollowed" />
            <text>{{userMsg.isFollowed?'已关注':'关注'}}</text>
          </view>
        </view>
      </view>
      <!-- 视频作品 -->
       <view class="video-wrapper">
        <!-- 标题 -->
        <view class="title">作品列表</view>
        <view class="accountt-video-wrapper">
          <Posters v-if="myVideoList.length && !isLoading" 
              :list="myVideoList"
              @click="handleVideo"
              @loadMore="handleVideoLoadMore">
          </Posters>
          <view v-if="!myVideoList.length && !isLoading" class="empty-wrapper">
            <image :src="recommend" class="empty-img" />
            <text class="title">暂无视频</text>
          </view>
          <!-- 视频加载中 -->
          <LoadMoreLoading :background="'linear-gradient( 180deg, rgba(240, 238, 238, 0.4) 0%, #ffffff 100%)'" v-if="isLoading" />
        </view>
       </view>
    </view>
  </DefaultLayouts>
</template>
  
<script lang="ts" setup>
import { ref, reactive,onMounted } from "vue";
import { storeToRefs } from "pinia";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { onLoad, onShow  } from "@dcloudio/uni-app";
import { useRectInfo } from "@/hooks/common";
import { navigateTo, navigateBack } from "@/routes/utils/navigateUtils";
import { getUserHomeVideo,isFollow,addFollow,deleteFollow,getOpenId } from "@/services/api";
import { isArray } from "@/utils/isUtils";
/** 静态资源 */
import accountBG from "@/static/images/video/accountBg.png";
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import addLight from "@/static/svg/add-light.svg";
import recommend from "@/static/svg/no-recommend.svg";
/** 相关组件 */
import DefaultLayouts from "@/layouts/default.vue";
import Posters from "../components/posters.vue";
import LoadMoreLoading from "../components/loadMoreLoading.vue";
 /** 用户状态 */
import { userInfoStore } from "@/stores/modules/user";
import { useVideoComment } from "@/components/VideoComment/hook/useVideoComment"
import { useVideoData } from "../hooks/useVideoState"
const { videoDetailsList,updateRecommendVideoList,updateFollowVideoId } = useVideoData()
const { token, openId } = storeToRefs(userInfoStore());
const userStore = userInfoStore();
const { userIdRef,propsParamRef,getUserInfoFn} = useVideoComment()
const { rectInfo } = useRectInfo();
const myVideoList = ref([])
const isLoading = ref<boolean>(true)
// const initData = {
//   customerId:'',
//   customerName:'',
//   customerImg:'',
//   isFollowed:false,
// }
const userMsg = ref(null)
const pageVO = reactive<{
  current: number;
  size: number;
  total: number;
}>({
  current: 1,
  size: 30,
  total: 0,
});
/** 视频详情 */
function handleVideo(id: string) {
  videoDetailsList.collectionVideoList = myVideoList.value
  // 跳转到详情页
  navigateTo({
    url: RouteName.CollectionVideoDetail,
    props: { id,isBackMy:'mine' },
  });
}
/**
 * @description 获取主页视频列表
 */
async function getUserHomeVideoList() {
  try {
    isLoading.value = true
    // 判断是否登录
    if (!token.value && !userMsg.value.customerId) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
    // 获取 openid
    if (!openId.value) {
      const openid = await getOpenId();
      userStore.setOpenId(openid);
    }
    const _params = {
      data: {
        customerId: userMsg.value.customerId,
        openId: openId.value,
      },
      pageVO: {
        current: pageVO.current,
        size: pageVO.size,
      },
    };
    const { records: res, total} = await getUserHomeVideo(_params);
    pageVO.total = Number(total);
    // 如果是第一页
    if (pageVO.current === 1  && isArray(res)) {
      myVideoList.value = [...res];
    } else if (isArray(res)) {
      myVideoList.value.push(...res);
    }
    // 更新
    myVideoList.value.forEach((video) => {
      if(userIdRef.value == userMsg.value.customerId){
        video.isFollowed = true
      }else{
        video.isFollowed = userMsg.value.isFollowed;
      }
      
    });
  } catch (error) {
    uni.showToast({
      title: "获取主页视频失败",
      icon: "none",
      mask: true,
    });
  }finally{
    isLoading.value = false
  }
}
/** 加载更多 */
async function handleVideoLoadMore() {
  if (pageVO.current * pageVO.size < pageVO.total) {
    pageVO.current++;
    await getUserHomeVideoList();
  }
}
const isClickFollow = ref<boolean>(false)
async function handleFollow() {
  if(isClickFollow.value) return
  isClickFollow.value = true
	try {
    // 判断是否登录
    if(!token.value) {
      navigateTo({
        url: RouteName.Login,
      });
      return;
    }
    if(userMsg.value.isFollowed){
      //取消关注
      await deleteFollow(userMsg.value.customerId);
      userMsg.value.isFollowed = false
    }else{
      // 关注
      await addFollow({
        data: userMsg.value.customerId,
      });
      userMsg.value.isFollowed = true
    }
    // 更新主页视频列表状态
    myVideoList.value.forEach((video) => {
      video.isFollowed = userMsg.value.isFollowed;
    });
    updateFollowVideoId(userMsg.value.customerId)
    updateRecommendVideoList(userMsg.value.customerId,userMsg.value.isFollowed)
    uni.showToast({
      title: "操作成功",
      icon: "none",
      mask: true,
    });
  } catch (error) {
    uni.showToast({
      title: error,
      icon: "none",
      mask: true,
    });
  }finally{
    isClickFollow.value = false
  }
}
onLoad(async(e)=>{
  // userMsg.value.customerId = e.customerId ?? ""
  // userMsg.value.customerImg = e.customerImg ?? ""
  // userMsg.value.customerName = e.customerName ?? ""
  // userMsg.value.isFollowed = e.isFollowed == 1 ? true:false
  userMsg.value = e.customerId ? propsParamRef.value[e.customerId]:propsParamRef.value["0001"]
  await getUserHomeVideoList()
})
onMounted(()=>{
 
})
onShow(async(e)=>{
  //先判断是否需要查询状态
  if(typeof propsParamRef.value[userMsg.value.customerId].isFollowed !== 'boolean'){
    if(token.value){
      try {
        const res = await isFollow(userMsg.value.customerId)
          userMsg.value.isFollowed = res || false
          if(!userIdRef.value && typeof res !== 'boolean'){
            await getUserInfoFn()
          }
        } catch (error) {
          // uni.showToast({
          //   title: "获取关注状态异常",
          //   icon: "none",
          //   mask: true,
          // });
        }
    }
  }else{
    userMsg.value.isFollowed = propsParamRef.value[userMsg.value.customerId].isFollowed
  }
  // 更新
  myVideoList.value.forEach((video) => {
    if(userIdRef.value == userMsg.value.customerId){
      video.isFollowed = true
    }else{
      video.isFollowed = userMsg.value.isFollowed;
    }
  });
})
/** 返回 */
function goBack() {
  navigateBack();
}
</script>

<style lang="scss" scoped>
.other-account-details {
  width: 100vw;
  height: 100vh;
  position: relative;
  .account-bg {
    width: 100%;
    height: 680rpx;
    position: absolute;
    left: 0;
    top: 0;
    z-index: -1;
  }
  .nav-bar-wrapper {
    position: fixed;
    left: 0;
    width: 100vw;
    z-index: 999;

    .nav-bar {
      width: 18rpx;
      height: 34rpx;
      font-size: 42rpx;
    }
  }
  .account-info {
    width: 100%;
    height: 176rpx;
    padding: 14rpx 32rpx 32rpx 32rpx;
    display: flex;
    .avatar {
      width: 176rpx;
      height: 176rpx;
      border-radius: 50%;
      overflow: hidden;
      margin-right: 32rpx;
    }
    .info-wrapper {
      display: flex;
      flex-direction: column;
      justify-content: center;
      .name {
        font-weight: 500;
        font-size: 40rpx;
        color: #333333;
        margin-bottom: 30rpx;
      }
      .follow-btn {
        width: 144rpx;
        height: 56rpx;
        background: #4da4ff;
        border-radius: 16rpx;
        display: flex;
        justify-content: center;
        align-items: center;
        font-weight: 500;
        font-size: 24rpx;
        color: #ffffff;
        .follow-icon {
          width: 32rpx;
          height: 32rpx;
        }
      }
    }
  }
  .video-wrapper {
    width: 100%;
    background-color: #fff;
    border-radius: 16rpx 16rpx 0rpx 0rpx;
    .title {
      width: 100%;
      height: 92rpx;
      font-weight: 500;
      font-size: 28rpx;
      color: #333333;
      display: flex;
      justify-content: center;
      align-items: center;
    }
    .accountt-video-wrapper {
      width: 100%;
      height: calc(100vh - 488rpx - env(safe-area-inset-bottom));
      background-color: #fff;
      .empty-wrapper{
        display: flex;
        flex-direction: column;
        align-items: center;
        .empty-img{
          width: 280px;
          height: 200px;
        }
      }
    }
  }
}
</style>
  