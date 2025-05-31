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
      @change="firstTabsChange($event,true)"
      v-if="firstdepartmentList.length > 1"
      color="#1677FF"
      title-active-color="#333333"
      title-inactive-color="#999999"
      @click="tabsClick($event,true)"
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
      @click="tabsClick($event,false)"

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
    <!-- {{ doctorList }} -->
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
import { computed, reactive, ref, watch } from "vue";
import { S } from "@/routes/maps/s.map";
const value = ref("");

/** 触底加载 */
onReachBottom(()=>{
  if (doctorList.value.length >= doctorListInfo.total) return ;
  pageVO.current++
  getDoctorList();
})

const tabBarHeight = computed(() => {
  return 78 + (firstdepartmentList.value.length > 1 ? 88 : 0) + (secondaryDepartmentList.value.length > 1 ? 88 : 0);
});

const departmentSatus = reactive({
  firstActive: 'all',
  secondaryActive: 'secondaryAll',
});

const firstTabsChange = (e,isLoad = false) => {
  departmentSatus.firstActive = e.detail.name;
  setSecondaryDepartmentList(e.detail.name);
  pageVO.current = 1
};
const secondaryTabsChange = (e) => {
  departmentSatus.secondaryActive = e.detail.name;
  pageVO.current = 1
};

const tabsClick = (e,isFirst) => {
  if(searchId.value == e.detail.name) return;
  doctorList.value = [];
  searchId.value = e.detail.name
  if(isFirst){
    departmentSatus.secondaryActive = 'secondaryAll';
  }
}

/** 获取二级列表 */
const setSecondaryDepartmentList = (id) => {
  
  const item = firstdepartmentList.value.find((item) => item.id == id);
  
  secondaryDepartmentList.value = [
    {
      id: 'secondaryAll',
      name: "全部",
    },
    ...(item.children || []),
  ];
};

const props = reactive({
  parentId: '',
  departmentId: '',
  level: 1,
})
onLoad((e) => {
  if(e.departmentId){
    props.departmentId = e.departmentId
    props.parentId = e.parentId
    props.level = e.level
  }
  getDepartmentListFn();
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
      departmentSatus.firstActive = props.level == 1 ? props.departmentId : props.parentId || 'all';
      departmentSatus.secondaryActive = props.level == 1 ? 'secondaryAll' : props.departmentId || 'secondaryAll';
      searchId.value =  props.departmentId ;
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
  const departmentId =  searchId.value == 'secondaryAll' ? departmentSatus.firstActive : searchId.value == 'all' ? "" : searchId.value;
  const params = {
    pageVO,
    data:{
      departmentId: departmentId,
    }
  };
  doctorListById(params)
    .then((res) => {
      doctorList.value.push(...res.records)
      doctorListInfo.total = res.total
      uni.hideLoading();
    })
    .catch((err) => {
      uni.showToast({
        title: `获取医生列表失败:${err}`,
        icon:"none"
      })
    })
}

watch(()=>searchId.value,()=>{
  getDoctorList();
})

const jumpToUrl = () => {
  navigateTo({
    url: RouteName.InquiryDoctorSearch,
  });
};

const doctorList = ref([]);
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
