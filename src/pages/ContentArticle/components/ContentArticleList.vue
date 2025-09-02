<template>
  <view class="card-list">
    <view class="card-item" v-for="item in ContentArticleDate" :key="item.id">
      <ContentArticleCard :cardInfo="item"/>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import ContentArticleCard from "./ContentArticleCard.vue";
const props = withDefaults(defineProps<{
  ContentArticleDate:any[];
  cardWidth?:number;
}>(), {
  ContentArticleDate: ()=>([]),
})
onMounted(()=>{
  console.log(props.ContentArticleDate)
})
</script>

<style scoped lang="scss">
.card-list {
  box-sizing: border-box;
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  .card-item {
    width: 100%;
    margin-bottom: 18rpx;
  }
}
</style>