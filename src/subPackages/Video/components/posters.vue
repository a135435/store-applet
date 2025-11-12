<template>
  <scroll-view scroll-y enhanced :show-scrollbar="false" @scrolltolower="emits('loadMore')" class="posters">
    <view
      v-for="(row, rowIndex) in posterRows"
      :key="rowIndex"
      class="poster-row"
    >
      <view v-for="item in row" :key="item.id" class="poster-item" @click="emits('click', item?.id)">
        <image
          :src="item.coverImagePath"
          lazy-load
          mode="aspectFill"
          class="poster-img"
        />
      </view>
    </view>
  </scroll-view>
</template>

<script lang="ts" setup>
import { computed } from "vue";

/** props */
const props = defineProps<{
  list: Array<{
    id: string;
    coverImagePath: string;
  }>;
}>();

/** emits */
const emits = defineEmits<{
  (e: "click", id: string): void;
  (e: "loadMore"): void;
}>();

/** 将list转换为二维数组，每行包含3个项目 */
const posterRows = computed(() => {
  const rows = [];
  for (let i = 0; i < props.list.length; i += 3) {
    rows.push(props.list.slice(i, i + 3));
  }
  return rows;
});
</script>

<style lang="scss" scoped>
.posters {
  width: 100%;
  height: 100%;
  display: flex;
  flex-wrap: wrap;
  .poster-row {
    display: grid;
    grid-template-columns: 33.33% 33.33% 33.33%;
    margin-bottom: 2rpx;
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
}
</style>
