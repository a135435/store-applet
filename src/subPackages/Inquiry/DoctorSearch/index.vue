<template>
    <van-sticky>
      <van-search
        v-model:value="searchKey"
        shape="round"
        autofocus="true"
        maxlength="60"
        placeholder="请输入医生姓名、医院/诊所名称"
        @search="onSearch"
        @change="onChange"
        auto-focus
      />
    </van-sticky>
  <view class="doctor-search-page">
    
    <view class="doctor-list"  v-if="doctorList.length" >
      <DoctorCard v-for="item in doctorList" :key="item.id" :item="item" />
    </view>
    <view class="doctor-list-empty" v-else hover-class="none" hover-stop-propagation="false">
        <van-empty description="暂无医生" :image="doctorEmpty" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad , onReachBottom } from "@dcloudio/uni-app";
import doctorEmpty from "@/static/images/inquiry/doctorEmpty.png";
import DoctorCard from "@/subPackages/Inquiry/components/doctorCard.vue";
import { doctorSearch } from "@/services/api/inquiry";
import { ref , reactive } from "vue";
const searchKey = ref("");
const onSearch = (value: string) => {
  console.log(value);
  pageVO.current = 1;
  total.value = 0;
  doctorList.value = [];
  searchDoctor();
};
const onChange = (value: any) => {
  console.log(value,'onChange');
  searchKey.value = value.detail;
};

/** 触底加载 */
onReachBottom(()=>{
  if (doctorList.value.length >= total.value) return ;
  pageVO.current++
  searchDoctor();
})

const pageVO = reactive({
  current: 1,
  size: 10
})
const total = ref(0);

const searchDoctor = () => {
  uni.showLoading({
    title: '加载中...',
    mask: true
  })
  const params = {
    data:{
      searchKey: searchKey.value,
    },
    pageVO
  }
  doctorSearch(params).then(res=>{
    doctorList.value.push(...res.records)
    console.log(res);
    total.value = res.data.total
    uni.hideLoading();
  }).catch(err=>{
    uni.showToast({
      title: `查询失败：${err}`,
      icon: 'none'
    })
  })
}


const doctorList = ref([]);
</script>

<style lang="scss" scoped>
.doctor-list{
    padding: 24rpx;
}
</style>
<style>
page {
  background: #f8f8f8;
}
</style>
