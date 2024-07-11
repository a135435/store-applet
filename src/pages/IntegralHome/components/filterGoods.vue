<template>
  <van-tabs :active="active" animated :ellipsis="false" color="#4E96FF" @change="tabsChange" v-if="filterItems.length > 1" >
    <van-tab v-for="(item,index) in filterItems" :key="item.id" :title="item.siftName"  ></van-tab>
</van-tabs>
<view class="goods-card" >
    <goods-card :goodsData="goodsData" />
</view>
<LoadLoading :show='loading' />

</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted} from 'vue';
import goodsCard from "./goodsCard.vue"
import { onLoad } from '@dcloudio/uni-app';
import { getPointSift , getPointProduct } from "@/services/api/integralStore";
import LoadLoading from "@/components/LoadLoading/index.vue"
const active = ref(0);
const filterItems = ref([
    {
        id:0,
        siftName:'全部',
        maxPoints:0,
        minPoints:0
    }
])
const goodsData = ref([])

onLoad(()=>{
    getPointSiftList()
    getPointProductFn(0)
})
const loading = ref<boolean>(false)
const getPointSiftList = ()=>{
    getPointSift().then(res=>{
        // console.log(res,'获取筛选项');
        filterItems.value.push(...res)
        
    }).catch(err=>{
        console.log(err,'获取筛选项失败');
        const text = err.data.message || '获取筛选项失败' 
        uni.showToast({
            title: text,
            icon: 'none',
            mask: true
        })
    })
}

const pageVO= {current: 1, size: 4}
const getPointProductFn=(index:number)=>{
    let params = {}
    if (index != 0) {
        Object.assign(params,{
            minPoints:filterItems.value[index].minPoints,
            maxPoints:filterItems.value[index].maxPoints,
        })
    }
    loading.value = true
    goodsData.value = []
    getPointProduct({
        data:params,
        pageVO
    }).then(res=>{
        goodsData.value = res.records
    }).catch(err=>{
        console.log(err);
    }).finally(()=>{
        loading.value = false
    })
}

const tabsChange =(e)=>{
    active.value = e.detail.name;
    getPointProductFn(e.detail.name)
}

</script>
<style scoped lang="scss">
.goods-card{
    margin-top: 32rpx;
}
</style>