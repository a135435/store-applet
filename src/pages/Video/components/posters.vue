<template>
  <view class="posters">
    <view class="poster-item" v-for="item in props.list" :key="item.id">
      <image :src="item.imgSrc" mode="aspectFill" class="poster-img" />
    </view>
  </view>
</template>

<script lang="ts" setup>
/** props */
const props = defineProps<{
  list: Array<{
    id: string;
    imgSrc: string;
  }>;
}>();
</script>

<style lang="scss" scoped>
.posters {
  display: grid;
  grid-template-columns: 33.33% 33.33% 33.33%;
  .poster-item {
    width: 248rpx;
    height: 320rpx;
    border-radius: 8rpx;
    .poster-img {
      width: 100%;
      height: 100%;
      border-radius: 8rpx;
    }
  }
}
</style>
