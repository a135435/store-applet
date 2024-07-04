<template>
  <van-tabs :active="active" animated :ellipsis="false" color="#4E96FF" >
    <van-tab v-for="(item,index) in filterItems" :key="index" :title="item.title"  ></van-tab>
</van-tabs>
<goods-card :goodsData="goodsData" />
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted} from 'vue';
import goodsCard from "./goodsCard.vue"
const active = ref(1);
const filterItems = [
    {
        title:'全部'
    },{
        title:'小于1万积分'
    },{
        title:'1万-5万积分'
    },{
        title:'5万积分以上'
    }
]
const goodsData = ref([])
</script>
<style scoped lang="less">
</style>