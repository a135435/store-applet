<template>
  <!-- <van-floating-bubble v-model:offset="bubbleOffestRef" axis="xy" icon="chat" magnetic="x"
    style="width: 70px;height:70px;background: transparent;z-index:10000;"
    @click="handleShowPopup"> -->
  <div class="complaint-icon-wrapper"
       :style="{
          top: `${countFeedBackIconStyle}px`,
          zIndex: examRoomConfigReactive.roomStyle === RoomStyleEnum.stream ? '9' : '999'
        }" @click="handleShowPopup">
    <img class='complaint-icon' :src='complainBtnSrc' />
  </div>

  <!-- </van-floating-bubble> -->


  <van-popup v-model:show="popupShowRef" position="bottom" round :style="{ height: '100%', background: '#fff' }" teleport>
    <p class="popup-title" :style="{
      background: '#fff'
    }">
      <span>投诉反馈</span>
      <van-icon name="close" class="close-btn" size="50rpx" color="#999999" @click="()=>popupShowRef = false"/>
    </p>
    <div class="popup-content">
      <van-cell-group>
        <van-cell v-for='options in complaintOptionsListRef' :title="options.label" is-link
          @click="() => handleOptionsClick(options)" />
      </van-cell-group>
    </div>
  </van-popup>
  <van-popup v-model:show="subPopupShowRef" position="bottom" class="firstPopup" round :style="{ height: '100%', background: '#fff' }" teleport>
    <p class="popup-title" :style="{
      background: '#fff'
    }">
      <!-- <span>提交反馈</span> -->
      <van-icon name="close" class="close-btn" color="#999999" size="50rpx"  @click="()=>subPopupShowRef = false"/>
    </p>
    <div class="popup-content">
      <div class="twoPopupTitle">{{ selectedParentInfo?.label || '' }}</div>
      <!-- <van-cell-group v-if="selectedChildrenListRef.length">
        <van-cell v-for='options in selectedChildrenListRef' :title="options.label" clickable
          @click="() => handleSubOptionsClick(options)" />
      </van-cell-group> -->
      <div v-if="selectedChildrenListRef.length">
          <div class="cellStyle" v-for='options in selectedChildrenListRef' @click="() => handleSubOptionsClick(options)">{{ options.label }}</div>
      </div>
      <div class="inputStyle" v-else>
          <div class="inputBox">
            <van-field style="background:#f7f8fa;border-radius: 12px;margin:0px 0px 100px;" autofocus v-model:value="complainStrRef"
            rows="50" type="textarea" autosize maxlength="200" placeholder="请描述您遇到的问题或优化建议，不超过200字" @input="inputChange"/>
          </div>
          <van-button round block type="primary" @click="handlerSubmit" style="font-size: 36rpx;">提 交</van-button>
      </div>
    </div>

  </van-popup>
</template>
<script setup lang='ts'>
import {useMessages} from "@/hooks/S/useMessage"
// import { sendComplain } from '@/services/api/pool';
import { isArray } from '@/utils/isUtils';
import { onMounted, ref, watch } from 'vue';
import complainBtnSrc from "@/static/images/course/complaintNew.png"
import { useUserStoreWithoutSetup } from "@/stores/S/user";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import { getSystemVarValueByList } from "@/services/api/S/system";
import { SystemVarEnum } from "@/enum/S/systemVar";
import { createCacheStorage } from '@/utils/S/cache/storage';
import { CacheConfig } from '@/utils/S/cache/config';
import { newSndComplain } from '@/services/api/S/pool';
import { useExamDetail } from '@/hooks/S/useExamDeatil';
import {useCountDownHB} from "@/subPackages/S/Demo/components/CountDownHbBtn/hook/useCountDownHB";
import {RoomStyleEnum} from "@/subPackages/S/Demo/type";
import { encryption } from "@/utils/S/crypto";
const {
    examRoomConfigReactive,
    courseDetailReactive,  
} = useExamDetail()
const userStore = useUserStoreWithoutSetup()
const userInfoStore = useUserInfoStoreWithoutSetup() //商城用户信息缓存
type ComplaintOption = {
  label: string;
  value: string;
  children?: ComplaintOption[]; // 可选的子选项
};
const { countFeedBackIconStyle } = useCountDownHB()
let isComplaintFlag = false
const subPopupShowRef = ref(false)
const popupShowRef = ref(false)
let selectedParentInfo: ComplaintOption
// const bubbleOffestRef = ref({
//   x: uni.getSystemInfoSync().windowWidth - 58 - 50,
//   y: uni.getSystemInfoSync().windowHeight - 58 - 200
// })
// console.log(bubbleOffestRef.value)
const { createMessageError, createMessageSuccess } = useMessages()
const complaintOptionsListRef = ref<Array<ComplaintOption>>([
     {
         label: '网页包含欺诈咨询（如：假红包）',
         value: '1'
     },
     {
         label: '网络包含违法资讯',
         value: '2',
         children: [
             {
                 label: '色情',
                 value: '2-1'
             },
             {
                 label: '暴力血腥',
                 value: '2-2'
             },
             {
                 label: '政治敏感',
                 value: '2-3'
             },
             {
                 label: '赌博',
                 value: '2-4'
             }
         ]
     },
     {
         label: '网络可能包含谣言资讯',
         value: '3'
     },
     {
         label: '网络包含诱导分享/关注性质的内容',
         value: '4',
         children: [
             {
                 label: '好友协助加速',
                 value: '4-1'
             },
             {
                 label: '砍价',
                 value: '4-2'
             },
             {
                 label: '任务收集',
                 value: '4-3'
             },
             {
                 label: '诱导下载',
                 value: '4-4'
             }
         ]
     },
     {
         label: '网络包含（虚假/抽奖性质/诈骗）团购资讯',
         value: '5'
     },
     {
         label: '网络包含虚拟付款资讯',
         value: '6'
     },
     {
         label: '网络包含不合适的内容对我造成骚扰',
         value: '7',
         children: [
             {
                 label: '内容低俗/题文不符',
                 value: '7-1'
             },
             {
                 label: '骚扰/广告/垃圾资讯',
                 value: '7-2'
             }
         ]
     },
     {
         label: '网络包含有偿投票资讯',
         value: '8'
     },
     {
         label: '网络包含隐私泄露风险',
         value: '9',
         children: [
             {
                 label: '收集个人隐私资讯（如：钓鱼链接）',
                 value: '9-1'
             },
             {
                 label: '违规使用用户大头贴',
                 value: '9-2'
             }
         ]
     },
    {
        label: '页面功能问题',
        value: '10',
        children: [
            {
                label: '页面显示异常(如：白屏等)',
                value: '10-1'
            },
            {
                label: '点击"查看详情"按钮无反应',
                value: '10-2'
            },
            {
                label: '点击"提交"按钮无反应',
                value: '10-3'
            }
        ]
    },
    {
        label: '内容播放问题',
        value: '11',
        children: [
            {
                label: '内容与标题不符',
                value: '11-1'
            },
            {
                label: '内容质量不高',
                value: '11-2'
            },
            {
                label: '内容不合规',
                value: '11-3'
            },
            {
                label: '播放过程卡顿',
                value: '11-4'
            },
            {
                label: '无法播放内容',
                value: '11-5'
            }
        ]
    },
    {
        label: '产品售后问题',
        value: '12'
    },
    {
        label: '其他问题反馈',
        value: '13'
    }
])
const selectedChildrenListRef = ref([])
const complainStrRef = ref<string>("");
const apiPrefix = ref('')
const customerCsAppID = ref('')
function handleOptionsClick(value) {
  selectedParentInfo = value
  selectedChildrenListRef.value = []
  complainStrRef.value = ''
  const target = complaintOptionsListRef.value.find(item => item.value == selectedParentInfo.value)
  if (isArray(target.children) && target.children.length) {
    selectedChildrenListRef.value = target.children
  }
  subPopupShowRef.value = true
}

const submitParams = () =>{
  const stateCache = createCacheStorage(CacheConfig.State);
  const appEntityId = stateCache.get("id") as string;
  const getstateCache = createCacheStorage(CacheConfig.State); 
  const getstate = getstateCache.get();
  const params = {
      wxappEntityId:appEntityId,
      memberId:userStore.userInfo.id,
      nickname:userStore.userInfo.name,
      groupMgrId:userStore.userInfo.groupMgrId,
      dealerId:userStore.userInfo.dealerId,
      mobile:userInfoStore?.userInfo?.mobileEncrypt || userStore.userInfo?.encryptMobile || '',
      // dealerName:userStore.userInfo.dealerName,
      // gmName:userStore.userInfo.gmName,
      state:getstate.state,
      courseId:getstate.courseDto.id,
      courseTplId:getstate.courseDto.courseTplId,
      courseType:courseDetailReactive.playType,
      courseName:getstate.courseDto.listTitle,
      complaintType: selectedParentInfo.label,
      appId:customerCsAppID.value,
      // complaintValue:complainStrRef.value,
    }
    return params;
}
async function handleSubOptionsClick(option) {
  let params = submitParams()
  console.log(params)
  const SaStorage = createCacheStorage(CacheConfig.SApi)
    const dpDomainStorage = createCacheStorage(CacheConfig.DpCosDomainApi)
    // https://admin-test-api.jiuwei.cloud
    dpDomainStorage.set('https://admin-test-api.jiuwei.cloud')
    // dpDomainStorage.set(apiPrefix.value)
    SaStorage.set('dpComsDimain')
  try {
    await sendComplaint({data:{ ...params, complaintValue: option.label }});
  }
  catch (e) {

  }
  finally {
    subPopupShowRef.value = false
    popupShowRef.value = false
  }
}
const inputChange = (e: { detail: any; })=>{
  complainStrRef.value = e.detail
}
async function handlerSubmit() {
  if (complainStrRef.value === '') {
    createMessageError('请输入您的反馈内容');
    return;
  }
  else if (complainStrRef.value.length > 200) {
    createMessageError('反馈内容过长，请重新输入')
    return;
  }
  let params = submitParams()
  const SaStorage = createCacheStorage(CacheConfig.SApi)
    const dpDomainStorage = createCacheStorage(CacheConfig.DpCosDomainApi)
    // https://admin-test-api.jiuwei.cloud
    dpDomainStorage.set('https://admin-test-api.jiuwei.cloud')
    // dpDomainStorage.set(apiPrefix.value)
    SaStorage.set('dpComsDimain')
  try {
   await sendComplaint({data:{ ...params, complaintValue: complainStrRef.value }});
 }
  catch (e) { }
  finally {
    subPopupShowRef.value = false
    popupShowRef.value = false
  }
}
async function sendComplaint(value) {
  // if (isComplaintFlag) {
  //   createMessageSuccess('当前您已提交反馈，我们正在处理您的反馈，谢谢')
  //   return
  // }
  try {
    await newSndComplain(apiPrefix,value)
    createMessageSuccess('我们已收到您的反馈，谢谢')
  }
  catch (e) {
    createMessageError(`提交反馈异常，稍后再试:${e}`)
   }
  finally {
    // isComplaintFlag = true
    const SaStorage = createCacheStorage(CacheConfig.SApi)
    SaStorage.set('dp')
  }
}

function initStatus(){
  selectedParentInfo = undefined
  selectedChildrenListRef.value = []
  complainStrRef.value = ''
}

const getSystemVar = async()=>{
  try {
    let res = await getSystemVarValueByList([SystemVarEnum.CustomerCsDomain,SystemVarEnum.CustomerCsAppID])
    apiPrefix.value = res[0].value
    // customerCsAppID.value = res[1].value
    customerCsAppID.value = 'd87i8oj63tb0seun' //先写死测试环境appid
    console.log(res,apiPrefix.value)
  } catch (error) {
    console.log('获取系统参数-中台域名失败')
  }
}
async function handleShowPopup() {
  initStatus()
  popupShowRef.value = true
  await getSystemVar()
  console.log(userStore.userInfo)
}

watch(subPopupShowRef,(newVal)=>{
  complainStrRef.value = ''
})

watch(popupShowRef,(newVal)=>{
  selectedChildrenListRef.value = []
  complainStrRef.value = ''
})

</script>
<style lang="less" scoped>
:deep(.van-floating-bubble){
  background-color: none !important;
}

.popup-title {
  font-size: 17px;
  text-align: center;
  color: #000;
  height: 35px;
  line-height: 35px;
  font-weight: 600;
  position: relative;
  padding-top: 20rpx;

  .close-btn {
    position: absolute;
    right: 20px;
    top: 50%;
    transform: translateY(-50%);
  }
}

.popup-content {
  height: 1056rpx;
  overflow-y: auto;
  box-sizing: border-box;
}
.popup-content::-webkit-scrollbar {
    height: 0 !important;
    display: none !important;
}
.popup-towContent{
  width: 700rpx;
  height: 500rpx;
  overflow-y: auto;
  box-sizing: border-box;
}
.twoPopupTitle{
  font-size: 32rpx;
  font-weight: bold;
  text-align: center;
}
.cellStyle{
  height: 70rpx;
  padding: 20rpx;
  background-color: #F8F8F8;
  border-radius: 16rpx;
  margin: 60rpx 40rpx;
  line-height: 70rpx;
  text-align: center;
}
.complaint-icon-wrapper {
  // cursor: pointer;
  // background-color: #fff;
  // border-radius: 50%;
  // text-align: center;
  position: fixed;
  right: 15px;
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 200px;
}

.complaint-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: self-start;
  justify-content: center;
  position: relative;
}
.inputStyle{
  width: 90%;
  margin: auto;
}
.inputBox{
  height: 400rpx;
  background-color: #f7f8fa;
  margin: 20rpx 0rpx;
  border-radius: 32rpx;
}
</style>