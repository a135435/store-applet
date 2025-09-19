<template>
  <view class="userColumn" @click.stop="">
    <view class="columnRightTitle">当前栏目</view>
    <picker 
      :range="columnList" 
      :value="activeIndex"
      @change="onChange"
    >
      <view class="picker-display">{{ active }}</view>
    </picker>
  </view>
</template>



<script setup>
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'
import { userColumnState } from '@/utils/userColumnState'

const props = defineProps({
  columnList: {
    type: Array,
    default: () => ['全部栏目']
  },

})

const emits = defineEmits(['changeActive'])

const active = ref(props.columnList[0])
const activeIndex = computed(() => props.columnList.indexOf(active.value))

// 状态监听器取消函数
let unsubscribe = null

onMounted(() => {
  const globalValue = userColumnState.getActiveValue()
  if (globalValue && props.columnList.includes(globalValue)) {
    active.value = globalValue
  } else {
    userColumnState.setActiveValue(active.value)
  }
  unsubscribe = userColumnState.addListener((newValue) => {
    if (props.columnList.includes(newValue)) {
      active.value = newValue
    }
  })
})

onUnmounted(() => {
  if (unsubscribe) unsubscribe()
})

watch(active, (newValue) => {
  userColumnState.setActiveValue(newValue)
}, { immediate: false })

function onChange(e) {
  const selectedIndex = e.detail.value
  const selectedValue = props.columnList[selectedIndex]
  active.value = selectedValue
  emits('changeActive', selectedValue)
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