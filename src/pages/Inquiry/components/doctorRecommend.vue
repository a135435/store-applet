<template>
  <view class="doctor-recommend">
    <view class="doctor-recommend-title">医生推荐</view>
    <view class="doctor-recommend-list">
        <DoctorCard v-for="item in doctorRecommendList" :key="item.id" :item="item" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from "vue";
import DoctorCard from "@/subPackages/Inquiry/components/doctorCard.vue";

const doctorRecommendList = [
    {
        avatar: "https://sg-test-oss.jiuwei.cloud/store/image/20240719/68bd35be328ef07ab69b58e7b1bb1df0.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250512%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250512T014801Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6174b1ec29e9faa757eb69136bf550fa6c2959b2344fa886a053293e70c12964",
        name: "张三",
        department: "皮肤科",
        id: 1,
        score: 4.8,
        title: "主任医师",
        hospital: "北京协和医院",
        specialize: "擅长治疗皮肤过敏、湿疹、荨麻疹痤疮、银屑病、白癜风等皮肤疾病长治疗皮肤过敏、湿疹、荨麻疹、痤疮、银屑病、白癜风等皮肤疾病"
    },
    {
        avatar: "https://sg-test-oss.jiuwei.cloud/store/image/20240719/68bd35be328ef07ab69b58e7b1bb1df0.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250512%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250512T014801Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6174b1ec29e9faa757eb69136bf550fa6c2959b2344fa886a053293e70c12964",
        name: "张三",
        department: "皮肤科",
        id: 1,
        score: 4.8,
        title: "主任医师",
        hospital: "北京协和医院",
        specialize: "擅长治疗皮肤过敏、湿疹、荨麻疹痤疮、银屑病、白癜风等皮肤疾病长治疗皮肤过敏、湿疹、荨麻疹、痤疮、银屑病、白癜风等皮肤疾病"
    }
]
</script>

<style lang="scss" scoped>
    .doctor-recommend{
        .doctor-recommend-title{
            font-size: 32rpx;
            font-weight: bold;
            color: #333;
            padding: 20rpx;
        }
        .doctor-recommend-list{

        }
    }
</style>

