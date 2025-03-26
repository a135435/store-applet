<template>
  <view class="j-loading-wrapper">
    <van-config-provider :theme-vars="themeVars">
      <van-overlay :show="props.show">
        <view class="loading-wrapper">
          <van-loading color="#1677FF" :size="45" />
        </view>
      </van-overlay>
    </van-config-provider>
    <!-- 内容区域，根据 props.show 的值来控制透明度 -->
    <view
      :class="[{ 'content-opacity': props.show }, 'j-loading-wrapper-content']"
      :id="props.contentId"
    >
      <slot></slot>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive } from "vue";

// 定义组件的 props 类型
type JLoadingWrapperProps = {
  show: boolean; // 控制是否显示加载动画和遮罩层
  contentId?: string; // 内容区域的 id，可选
};

// 使用 defineProps 定义组件的 props，并设置默认值
const props = withDefaults(defineProps<JLoadingWrapperProps>(), {
  show: false,
});

// 定义主题变量，使用 reactive 使其响应式
const themeVars = reactive({
  overlayBackground: "rgba(0, 0, 0, 0.1)",
});
</script>

<style lang="scss" scoped>
/* 外层容器的样式 */
.j-loading-wrapper {
  height: 100%;
  width: 100%;
}

/* 加载动画容器的样式，居中显示 */
.loading-wrapper {
  height: 100%;
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}

/* 内容区域的样式 */
.j-loading-wrapper-content {
  position: relative;
  height: 100%;
  width: 100%;
  opacity: 1; /* 默认透明度为1 */
  transition: opacity 0.3s linear; /* 透明度变化的过渡效果 */
  overflow: auto; /* 内容溢出时显示滚动条 */

  /* 当 props.show 为 true 时，内容区域的透明度变为0.3 */
  &.content-opacity {
    opacity: 0.3;
  }
}
</style>
