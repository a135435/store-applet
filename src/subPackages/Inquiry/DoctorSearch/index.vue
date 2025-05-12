<template>
    <van-sticky>
      <van-search
        v-model="value"
        shape="round"
        autofocus="true"
        maxlength="60"
        placeholder="请输入医生姓名、医院/诊所名称"
        @search="onSearch"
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
import { onLoad } from "@dcloudio/uni-app";
import doctorEmpty from "@/static/images/inquiry/doctorEmpty.png";
import DoctorCard from "@/subPackages/Inquiry/components/doctorCard.vue";
import { ref } from "vue";
const value = ref("");
const onSearch = (value: string) => {
  console.log(value);
};

const doctorList = ref([
  {
    avatar:
      "https://sg-test-oss.jiuwei.cloud/store/image/20240719/68bd35be328ef07ab69b58e7b1bb1df0.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250512%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250512T014801Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6174b1ec29e9faa757eb69136bf550fa6c2959b2344fa886a053293e70c12964",
    name: "张三",
    department: "皮肤科",
    id: 1,
    score: 4.8,
    title: "主任医师",
    hospital: "北京协和医院",
    specialize:
      "擅长治疗皮肤过敏、湿疹、荨麻疹痤疮、银屑病、白癜风等皮肤疾病长治疗皮肤过敏、湿疹、荨麻疹、痤疮、银屑病、白癜风等皮肤疾病",
  },
  {
    avatar:
      "https://sg-test-oss.jiuwei.cloud/store/image/20240719/68bd35be328ef07ab69b58e7b1bb1df0.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250512%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250512T014801Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6174b1ec29e9faa757eb69136bf550fa6c2959b2344fa886a053293e70c12964",
    name: "张三",
    department: "皮肤科",
    id: 1,
    score: 4.8,
    title: "主任医师",
    hospital: "北京协和医院",
    specialize:
      "擅长治疗皮肤过敏、湿疹、荨麻疹痤疮、银屑病、白癜风等皮肤疾病长治疗皮肤过敏、湿疹、荨麻疹、痤疮、银屑病、白癜风等皮肤疾病",
  },
]);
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
