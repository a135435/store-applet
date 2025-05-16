<template>
  <view class="doctor-search-heard" >
    <view @click="jumpToUrl">
      <van-search
        v-model="value"
        shape="round"
        autofocus="true"
        maxlength="60"
        placeholder="请输入医生姓名、医院/诊所名称"
        readonly
      />
    </view>
    <!-- 一级科室tabs -->
    <van-tabs
      :active="departmentSatus.firstActive"
      animated
      :ellipsis="false"
      @change="firstTabsChange"
      v-if="firstdepartmentList.length > 1"
      color="#1677FF"
      title-active-color="#333333"
      title-inactive-color="#999999"
    >
      <van-tab
        v-for="(item, index) in firstdepartmentList"
        :key="item.id"
        :name="item.id"
        :title="item.name"
        title-style="font-size: 32rpx;"
      ></van-tab>
    </van-tabs>
    <!-- 二级科室tabs -->
    <van-tabs
      :active="departmentSatus.secondaryActive"
      animated
      :ellipsis="false"
      v-if="secondaryDepartmentList.length > 1"
      line-height="0px"
      title-active-color="#1677FF"
      title-inactive-color="#333333"
      @change="secondaryTabsChange"
    >
      <van-tab
        v-for="(item, index) in secondaryDepartmentList"
        :key="item.id"
        :name="item.id"
        :title="item.name"
        title-style="font-size: 32rpx;"
      ></van-tab>
    </van-tabs>
  </view>
  <view class="doctor-search-content" :style="{paddingTop: `${tabBarHeight}rpx`}" >
    <view class="doctor-list" v-if="doctorList.length">
      <DoctorCard v-for="item in doctorList" :key="item.id" :item="item" />
    </view>
    <view
      class="doctor-list-empty"
      v-else
      hover-class="none"
      hover-stop-propagation="false"
    >
      <van-empty description="暂无医生" :image="doctorEmpty" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { onLoad, onReachBottom } from "@dcloudio/uni-app";
import doctorEmpty from "@/static/images/inquiry/doctorEmpty.png";
import DoctorCard from "@/subPackages/Inquiry/components/doctorCard.vue";
import LoadLoading from "@/components/LoadLoading/index.vue";
import { getDepartmentList , doctorListById } from "@/services/api/inquiry";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { navigateTo } from "@/routes/utils/navigateUtils";
import { computed, reactive, ref } from "vue";
import { S } from "@/routes/maps/s.map";
const value = ref("");

/** 触底加载 */
onReachBottom(()=>{
  console.log('触底');
  
  if (doctorList.value.length >= doctorListInfo.total) return ;
  pageVO.current++
  getDoctorList();
})

const tabBarHeight = computed(() => {
  return 78 + (firstdepartmentList.value.length > 1 ? 88 : 0) + (secondaryDepartmentList.value.length > 1 ? 88 : 0);
});

const departmentSatus = reactive({
  firstActive: '0',
  secondaryActive: '0',
});

const firstTabsChange = (e) => {
  departmentSatus.firstActive = e.detail.name;
  departmentSatus.secondaryActive = 'all';
  setSecondaryDepartmentList(e.detail.name);
  pageVO.current = 1
  searchId.value = e.detail.name
  doctorList.value = [];
  getDoctorList();
};
const secondaryTabsChange = (e) => {
  departmentSatus.secondaryActive = e.detail.name;
  pageVO.current = 1
  searchId.value = e.detail.name
  doctorList.value = [];
  getDoctorList();
};

/** 获取二级列表 */
const setSecondaryDepartmentList = (id) => {
  console.log(id);
  
  const item = firstdepartmentList.value.find((item) => item.id == id);
  console.log(item);
  
  secondaryDepartmentList.value = [
    {
      id: 'all',
      name: "全部",
    },
    ...(item.children || []),
  ];
};

onLoad(() => {
  getDepartmentListFn();
  getDoctorList();
});

/** 一级科室列表 */
const firstdepartmentList = ref([]);
/** 二级科室列表 */
const secondaryDepartmentList = ref([]);

/** 获取科室列表 */
const getDepartmentListFn = async () => {
  uni.showLoading({
    title: "加载中...",
    mask: true,
  });
  getDepartmentList()
    .then((res) => {
      firstdepartmentList.value = [
        {
          id: 'all',
          name: "全部",
        },
        ...res,
      ];
      uni.hideLoading();
    })
    .catch((err) => {
      uni.hideLoading();
      uni.showToast({
        title: `获取科室列表失败:${err}`,
        icon: "none",
      });
    });
};

const searchId = ref('all');
const pageVO = reactive({
  current: 1,
  size: 10,
});
interface ListInfo {
  loading: boolean;
  loadingStatus: 'loading' | 'noData';
  total: number;
}
const doctorListInfo = reactive<ListInfo>({
  loading:  false,
  loadingStatus: 'loading',
  total: 0,
})

/** 获取医生列表 */
const getDoctorList = async () => {
  uni.showLoading({
    title: "加载中...",
    mask: true,
  });
  const params = {
    pageVO,
    data:{
      departmentId: searchId.value == 'all' ? '' : searchId.value,
    }
  };
  doctorListById(params)
    .then((res) => {
      doctorList.value.push(...res.records)
      doctorListInfo.total = res.total
      uni.hideLoading();
      console.log(doctorList.value,'医生列表');
      
    })
    .catch((err) => {
      uni.showToast({
        title: `获取医生列表失败:${err}`,
        icon:"none"
      })
    })
}

const jumpToUrl = () => {
  navigateTo({
    url: RouteName.InquiryDoctorSearch,
  });
};

const doctorList = ref([
  // {
  //   avatar:
  //     "https://sg-test-oss.jiuwei.cloud/store/image/20240719/68bd35be328ef07ab69b58e7b1bb1df0.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250512%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250512T014801Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6174b1ec29e9faa757eb69136bf550fa6c2959b2344fa886a053293e70c12964",
  //   name: "张三",
  //   department: "皮肤科",
  //   id: 1,
  //   score: 4.8,
  //   title: "主任医师",
  //   hospital: "北京协和医院",
  //   specialize:
  //     "擅长治疗皮肤过敏、湿疹、荨麻疹痤疮、银屑病、白癜风等皮肤疾病长治疗皮肤过敏、湿疹、荨麻疹、痤疮、银屑病、白癜风等皮肤疾病",
  // },
  // {
  //   avatar:
  //     "https://sg-test-oss.jiuwei.cloud/store/image/20240719/68bd35be328ef07ab69b58e7b1bb1df0.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250512%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250512T014801Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6174b1ec29e9faa757eb69136bf550fa6c2959b2344fa886a053293e70c12964",
  //   name: "张三",
  //   department: "皮肤科",
  //   id: 2,
  //   score: 4.8,
  //   title: "主任医师",
  //   hospital: "北京协和医院",
  //   specialize:
  //     "擅长治疗皮肤过敏、湿疹、荨麻疹痤疮、银屑病、白癜风等皮肤疾病长治疗皮肤过敏、湿疹、荨麻疹、痤疮、银屑病、白癜风等皮肤疾病",
  // },{
  //   avatar:
  //     "https://sg-test-oss.jiuwei.cloud/store/image/20240719/68bd35be328ef07ab69b58e7b1bb1df0.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250512%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250512T014801Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6174b1ec29e9faa757eb69136bf550fa6c2959b2344fa886a053293e70c12964",
  //   name: "张三",
  //   department: "皮肤科",
  //   id: 2,
  //   score: 4.8,
  //   title: "主任医师",
  //   hospital: "北京协和医院",
  //   specialize:
  //     "擅长治疗皮肤过敏、湿疹、荨麻疹痤疮、银屑病、白癜风等皮肤疾病长治疗皮肤过敏、湿疹、荨麻疹、痤疮、银屑病、白癜风等皮肤疾病",
  // },{
  //   avatar:
  //     "https://sg-test-oss.jiuwei.cloud/store/image/20240719/68bd35be328ef07ab69b58e7b1bb1df0.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250512%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250512T014801Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6174b1ec29e9faa757eb69136bf550fa6c2959b2344fa886a053293e70c12964",
  //   name: "张三",
  //   department: "皮肤科",
  //   id: 2,
  //   score: 4.8,
  //   title: "主任医师",
  //   hospital: "北京协和医院",
  //   specialize:
  //     "擅长治疗皮肤过敏、湿疹、荨麻疹痤疮、银屑病、白癜风等皮肤疾病长治疗皮肤过敏、湿疹、荨麻疹、痤疮、银屑病、白癜风等皮肤疾病",
  // },{
  //   avatar:
  //     "https://sg-test-oss.jiuwei.cloud/store/image/20240719/68bd35be328ef07ab69b58e7b1bb1df0.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minio%2F20250512%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20250512T014801Z&X-Amz-Expires=604800&X-Amz-SignedHeaders=host&X-Amz-Signature=6174b1ec29e9faa757eb69136bf550fa6c2959b2344fa886a053293e70c12964",
  //   name: "张三",
  //   department: "皮肤科",
  //   id: 2,
  //   score: 4.8,
  //   title: "主任医师",
  //   hospital: "北京协和医院",
  //   specialize:
  //     "擅长治疗皮肤过敏、湿疹、荨麻疹痤疮、银屑病、白癜风等皮肤疾病长治疗皮肤过敏、湿疹、荨麻疹、痤疮、银屑病、白癜风等皮肤疾病",
  // },
]);
</script>

<style lang="scss" scoped>
.doctor-search-heard{
  position: fixed;
  top: 0rpx;
  width: 100%;
  z-index: 99;
}
.doctor-search-content{

}
.doctor-list {
  padding: 24rpx;
}
:deep(.tab-active-class) {
  font-weight: bold !important;
}
</style>
<style>
page {
  background: #f8f8f8;
}
</style>
