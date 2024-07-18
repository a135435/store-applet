<template>
  <view 
    v-show="!isHiddenTabbar" 
    :class="['tab-bar',{hidden:isHiddenTabbar}]"
  >
    <view v-for="item in navigationListRef" :key="item.pagePath" class="tab-bar-item" @click="() => switchTab(item.pagePath)">
      <image :src="selectedTabKeyRef === item.pagePath ? item.selectedIconPath : item.iconPath"></image>
      <view :style="`color: ${selectedTabKeyRef === item.pagePath ? selectedColor : color}`">{{ item.text }}</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useTabbar } from './hooks/useTabbar';
const { loadNavigationConfig,selectedTabKeyRef,navigationListRef,isHiddenTabbar } = useTabbar()
const selectedColor = '#333'
const color = '#999'
function switchTab(url) {
  wx.switchTab({ url: `/${url}` })
}

onMounted(()=>{
  loadNavigationConfig()
})

</script>

<style scoped lang="scss">
@import '@/components/Tabbar/style.scss';
.tab-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: $tabber-height;
  background: white;
  display: flex;
  flex-direction: row;
  pointer-events: auto;
  box-sizing: border-box;
  padding-bottom: env(safe-area-inset-bottom);
  z-index: 10;
  // border-radius: 14px 14px 0px 0px;
  // transition: height linear 0.2s;
  &.hidden{
    height:0px;
    display: none;
  }
}

.tab-bar-item {
  flex: 1;
  text-align: center;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
}

.tab-bar-item image {
  width: 48rpx;
  height: 48rpx;
}

.tab-bar-item view {
  font-size: 20rpx;
}
</style>