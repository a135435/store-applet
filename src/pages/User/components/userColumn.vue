<template>
  <view class="userColumn" @tap.stop>
    <view class="columnRightTitle">当前栏目</view>
    <picker 
      :range="columnList" 
      :value="activeIndex"
      @change="onChange"
    >
      <view class="picker-display">{{ active.columnName || active.name }}</view>
    </picker>
  </view>
</template>



<script setup>
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'
import { userColumnState } from '@/utils/userColumnState'
import {useUserStoreWithoutSetup} from "@/stores/modules/S/user";
import {getWXUserInfo} from "@/services/api/S";
import {afterLogin} from "@/utils/S/accountUtils";
import {createCacheStorage} from "@/utils/cache/storage";
import {CacheConfig} from "@/utils/S/cache/config";
const codeStorage = createCacheStorage(CacheConfig.Code)
const userStore = useUserStoreWithoutSetup()
const emits = defineEmits(['changeActive'])
const columnList = userStore.officialState.listColumnName.map(e=>{
  return e.columnName || e.name
})
const active = ref(columnList[0])
const activeIndex = ref(0)

// 状态监听器取消函数
let unsubscribe = null

onMounted(() => {
  let index = userStore.officialState.listColumnName
      .findIndex(item => item.wxappid === userStore.officialState.appId)
  if (index === -1){
    activeIndex.value = 0
  }else {
    activeIndex.value = index
  }
})

async function onChange(e) {
  console.log(activeIndex.value)
  const selectedIndex = e.detail.value
  const selectedValue = userStore.officialState.listColumnName[selectedIndex]
  active.value = selectedValue
  userStore.setOfficialState({
    ...userStore.officialState,
    id: selectedValue.id,
    appId: selectedValue.wxappid
  });
  const code = codeStorage.get()
  const loginParams = {
    type: 'wx',
    appId: userStore.officialState.appId,
    code: code,
    state: userStore.officialState.state
  }
  //用正则判断userStore.officialState.state 纯数字
  if (!/^\d+$/.test(userStore.officialState.state)) {
    loginParams.stateType = userStore.officialState.scene === '1' ? 'course' : 'link'
  }
  const resp = await getWXUserInfo(loginParams)
  await afterLogin(resp)
  emits('changeActive')
  // userStore.setToken(token, userStore.officialState.appId)
}
</script>

<style lang="scss">
.userColumn {
  width: 100%;
  display: flex;
  align-items: center;
  border-radius: 16rpx;
  border: #dfdddd solid 1px;
  padding: 0 0 0 8rpx;

  .columnRightTitle {
    color: #666666;
    margin-right: 8rpx;
    display: flex;
    align-items: center;

    &::after {
      content: '';
      display: inline-block;
      width: 1px;
      height: 1.3rem;
      background-color: #c7c6c6;
      margin-left: 8rpx;
    }
  }

  .picker-display {
    padding: 10rpx 20rpx;
    color: #333;

  }
}
</style>