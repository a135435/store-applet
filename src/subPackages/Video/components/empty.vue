<template>
  <view class="empty-wrapper">
    <image v-if="type === 'recommend' || type === 'remove'" :src="imageSrc" class="empty-img" />
    <text class="title">{{ titleText }}</text>
  </view>
</template>

<script lang="ts" setup>
import { computed } from "vue";
/** 静态资源 */
import recommend from "@/static/images/video/no-recommend.png";
import follow from "@/static/images/video/no-follow.png";
import collection from "@/static/images/video/no-collection.png";
import remove from "@/static/images/video/remove.png";

/** props */
const props = withDefaults(defineProps<{
  type: "recommend" | "follow" | "collection" | "remove";
}>(), {
  type: "recommend"
});

/** 图片和标题映射 */
const typeMap = {
  recommend: { image: recommend, title: "暂无视频" },
  follow: { image: follow, title: "暂无关注" },
  collection: { image: collection, title: "暂无收藏" },
  remove: { image: remove, title: "该作品已下架" },
};

/** 计算属性 */
const imageSrc = computed(() => typeMap[props.type].image);
const titleText = computed(() => typeMap[props.type].title);
</script>

<style lang="scss" scoped>
.empty-wrapper {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  .empty-img {
    width: 400rpx;
    height: 400rpx;
  }
  .title {
    font-weight: 400;
    font-size: 28rpx;
    color: #999999;
  }
}
</style>
