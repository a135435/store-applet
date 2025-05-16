<template>
  <view class="drug-user">
    <view class="user-card">
      <van-field input-align="right" error-message-align="right" :value="form.name" name="name" label="姓名"
        placeholder="请输入姓名" @input="inputChange('name', $event)" :error-message="(form_static && !form.name) || (errors.name && form.name)
            ? ''
            : '请输入正确的姓名'
          "></van-field>
      <van-field input-align="right" readonly error-message-align="right" :value="columns[form.relation - 1]"
        label="与你关系" name="relation" placeholder="点击选择关系" @click-input="handleRelationShow"
        @click-icon="handleRelationShow">
        <view slot="right-icon"><van-icon name="arrow" /></view>
      </van-field>
      <van-field input-align="right" error-message-align="right" :value="form.idNo" name="idNo" label="身份证号码"
        placeholder="请填写身份证号码" @input="inputChange('idNo', $event)" :error-message="(form_static && !form.idNo) || (errors.idNo && form.idNo)
            ? ''
            : '请输入正确的身份证号码'
          ">
      </van-field>
      <van-field
          label="性别"
          :value="gender"
          readonly
          @click="showGenderPicker = true"
          class="radio-field"
      >
        <template #input>
          <van-radio-group v-model="gender" direction="horizontal" shape="dot" custom-style="float: right">
            <van-radio use-icon-slot :value="gender" >
              <view :class="'radioIconCheck'"
                    slot="icon"></view>
              男
            </van-radio>
            <van-radio use-icon-slot :value="gender">
              <view :class="'radioIcon'"
                    slot="icon"></view>
              女
            </van-radio>
          </van-radio-group>
        </template>
      </van-field>
      <van-field input-align="right" error-message-align="right" label="手机号码" :value="form.mobile" placeholder="输入手机号码"
        :error-message="(form_static && !form.mobile) || (errors.mobile && form.mobile)
            ? ''
            : '请输入正确的手机号码'
          " @input="inputChange('mobile', $event)">
      </van-field>
      <van-field input-align="right" readonly v-if="drugUserType == 'edit'" :value="form.birthday" label="出生日期"
        name="birthday" @click-input="handleBirthdayShow" @click-icon="handleBirthdayShow">
        <view slot="right-icon"><van-icon name="arrow" /></view>
      </van-field>
    </view>
    <view class="user-card" style="margin-top: 16rpx">
      <van-field
          label="肝功能"
          :value="form.isLiver"
          readonly
          @click="showGenderPicker = true"
          class="radio-field"
      >
        <template #input>
          <van-radio-group v-model="form.isLiver" direction="horizontal" shape="dot" custom-style="float: right">
            <van-radio use-icon-slot :value="0" >
              <view :class="'radioIconCheck'"
                    slot="icon"></view>
              正常
            </van-radio>
            <van-radio use-icon-slot :value="1">
              <view :class="'radioIcon'"
                    slot="icon"></view>
              异常
            </van-radio>
          </van-radio-group>
        </template>
      </van-field>
      <van-field
          label="肾功能"
          :value="form.isLiver"
          readonly
          @click="showGenderPicker = true"
          class="radio-field"
      >
        <template #input>
          <van-radio-group v-model="form.isLiver" direction="horizontal" shape="dot" custom-style="float: right">
            <van-radio use-icon-slot :value="0" >
              <view :class="'radioIconCheck'"
                    slot="icon"></view>
              正常
            </van-radio>
            <van-radio use-icon-slot :value="1">
              <view :class="'radioIcon'"
                    slot="icon"></view>
              异常
            </van-radio>
          </van-radio-group>
        </template>
      </van-field>
      <view class="custom-field">
        <view class="field-edit">
          <view class="field-label">过敏史</view>
          <view class="field-content">
            <van-radio-group v-model="form.isLiver" direction="horizontal" shape="dot" custom-class="field-radio-group">
              <van-radio use-icon-slot :value="0" >
                <view :class="'radioIconCheck'"
                      slot="icon"></view>
                正常
              </van-radio>
              <van-radio use-icon-slot :value="1">
                <view :class="'radioIcon'"
                      slot="icon"></view>
                异常
              </van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view v-for="(item,index) in allergyHi_list"
                class="button check"
                :key="index"
                >
<!--            :class="{ 'check': item.check }"-->
            {{ item }}
          </view>
        </view>
        <!-- 自定义下划线 -->
        <view class="custom-underline"></view>
      </view>
      <view class="custom-field">
        <view class="field-edit">
          <view class="field-label">个人病史</view>
          <view class="field-content">
            <van-radio-group v-model="form.isLiver" direction="horizontal" shape="dot" custom-class="field-radio-group">
              <van-radio use-icon-slot :value="0" >
                <view :class="'radioIconCheck'"
                      slot="icon"></view>
                正常
              </van-radio>
              <van-radio use-icon-slot :value="1">
                <view :class="'radioIcon'"
                      slot="icon"></view>
                异常
              </van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view v-for="(item,index) in isMedicalHi_list"
                class="button check"
                :key="index"
          >
            <!--            :class="{ 'check': item.check }"-->
            {{ item }}
          </view>
        </view>
        <!-- 自定义下划线 -->
        <view class="custom-underline"></view>
      </view>
      <view class="custom-field">
        <view class="field-edit">
          <view class="field-label">家族病史</view>
          <view class="field-content">
            <van-radio-group v-model="form.isLiver" direction="horizontal" shape="dot" custom-class="field-radio-group">
              <van-radio use-icon-slot :value="0" >
                <view :class="'radioIconCheck'"
                      slot="icon"></view>
                正常
              </van-radio>
              <van-radio use-icon-slot :value="1">
                <view :class="'radioIcon'"
                      slot="icon"></view>
                异常
              </van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view v-for="(item,index) in isHomeMedicalHi_list"
                class="button check"
                :key="index"
          >
            <!--            :class="{ 'check': item.check }"-->
            {{ item }}
          </view>
        </view>
        <!-- 自定义下划线 -->
        <view class="custom-underline"></view>
      </view>
      <view class="custom-field" style="padding: 12rpx 0 24rpx 0;">
        <view class="field-edit">
          <view class="field-label" style="width: unset">备孕、妊娠、哺乳</view>
          <view class="field-content">
            <van-radio-group v-model="form.isLiver" direction="horizontal" shape="dot" custom-class="field-radio-group">
              <van-radio use-icon-slot :value="0" >
                <view :class="'radioIconCheck'"
                      slot="icon"></view>
                正常
              </van-radio>
              <van-radio use-icon-slot :value="1">
                <view :class="'radioIcon'"
                      slot="icon"></view>
                异常
              </van-radio>
            </van-radio-group>
          </view>
        </view>
        <!-- 自定义下划线 -->
        <view class="custom-underline"></view>
      </view>
    </view>
  </view>
  <van-popup v-model:show="relationShow" round position="bottom" :zIndex="999" :close="handleClose">
    <van-picker :columns="columns" @confirm="handleRelationFinish" @cancel="handleClose" show-toolbar="true"
      title="请选择关系" />
  </van-popup>
  <van-popup v-model:show="birthdayShow" round position="bottom" :zIndex="999" :close="handleClose">
    <van-datetime-picker type="date" :value="currentDate"
      :min-date="new Date().getTime() - 100 * 365.25 * 24 * 60 * 60 * 1000" :max-date="new Date().getTime()"
      title="请选择出生日期" @cancel="handleClose" @confirm="handleBirthdayFinish" />
  </van-popup>
  <FooterBtn :title="'保存'" :handle-submit="handleSubmit"></FooterBtn>
</template>

<script lang="ts" setup>
import { ref, getCurrentInstance } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import FooterBtn from "./components/footerBtn.vue";
import { timeTransform } from "@/utils/dateUtil";
import { userCustomerListData } from "@/hooks/userCustomerListData";
import OnlinePay from "@/static/images/pay/OnlinePay.png";
import {PayTypeEnum} from "@/pages/Pay/type";
import LogisticsPay from "@/static/images/pay/LogisticsPay.png";
import EarnestPay from "@/static/images/pay/EarnestPay.png";

const { getCustomerDrugDetails, handleCustomerDrug } = userCustomerListData();
const drugUserId = ref<string>("");
const drugUserType = ref<string>("add");
const relationShow = ref<boolean>(false);
const birthdayShow = ref<boolean>(false);
const form_static = ref<boolean>(true);
const gender = ref<string>('');
const showGenderPicker = ref<boolean>(false);
// const cusInstance = getCurrentInstance()
// 表单信息
const form = ref({
  idNo: "", // 用药人身份证
  mobile: "", // 用药人手机号
  name: "", // 用药人真实姓名
  relation: 1, // 与您关系：1=本人、2=子女、3=父母、4=配偶、5=其他
  birthday: "", // 出生日
  allergyHi:0, // 是否过敏史：0=无，1=有
  isHomeMedicalHi: 0, // 是否家族病史：0=无，1=有
  isKidney: 0, // 肾功能：0=无，1=有
  isLiver: 0, // 肝功能：0=无，1=有
  isMedicalHi: 0, // 是否有病史：0=无，1=有
  currentPeriod: 1, // 是否备孕、妊娠、哺乳
});
const columns = ["本人", "子女", "父母", "配偶", "其他"];
const allergyHi_list = ["阿司匹林", "头孢类", "磺胺类", "奶制品", "青霉素类","其它"];
const isMedicalHi_list = ["糖尿病", "高血压", "哮喘", "恶性肿瘤", "其他"];
const isHomeMedicalHi_list = ["糖尿病", "高血压", "哮喘", "恶性肿瘤", "其他"];
const currentDate = ref(new Date().getTime());
// 输入框校验
const validationRules = {
  idNo: /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/,
  mobile: /^1[3456789]\d{9}$/,
  name: /^[\u4E00-\u9FA5a-zA-Z\d]{1,18}$/,
};
const inputChange = (key: string | number, e: { detail: any }) => {
  // form.value = {...form.value,[key]:e.detail.replace(/\s+/g, '')}
  form.value[key] = e.detail;
  // cusInstance.ctx.$forceUpdate()
  // 存在空格再次赋值清空格触发视图更新
  if (e.detail.indexOf(" ") != -1)
    form.value[key] = e.detail.replace(/\s+/g, "");
  // 校验各信息是否有无
  if (validationRules[key]) {
    errors[key] = validationRules[key].test(form.value[key]);
  }
};
// 错误信息
const errors = {
  name: true,
  idNo: true,
  mobile: true,
};
// 关系
function handleRelationShow() {
  relationShow.value = true;
}
const handleRelationFinish = (event) => {
  form.value.relation = event.detail.index + 1;
  handleClose();
};
// 出生日期
function handleBirthdayShow() {
  birthdayShow.value = true;
}
const handleBirthdayFinish = (event) => {
  form.value.birthday = timeTransform(event.detail);
  currentDate.value = event.detail;
  handleClose();
};
// 提交
async function handleSubmit() {
  if (!form.value.name || !form.value.idNo || !form.value.mobile) {
    form_static.value = false;
    await uni.showToast({
      title: `请完善基本信息`,
      mask: true,
      icon: "none",
    });
    return;
  }
  if (!errors.idNo || !errors.mobile || !errors.name) {
    await uni.showToast({
      title: `请输入正确的基本信息`,
      mask: true,
      icon: "none",
    });
    return;
  }
  handleCustomerDrug(form.value, drugUserType.value, drugUserId.value);
}
// 关闭
function handleClose() {
  relationShow.value = false;
  birthdayShow.value = false;
}

onLoad(async (e) => {
  drugUserId.value = e.id ?? "";
  drugUserType.value = e.type ?? "add";
  if (e.type == "edit") {
    uni.setNavigationBarTitle({
      title: "编辑用药人",
    });
  } else {
    uni.setNavigationBarTitle({
      title: "新增用药人",
    });
  }
  // 查询
  if (drugUserId.value && drugUserType.value == "edit") {
    const res = await getCustomerDrugDetails(drugUserId.value);
    form.value = { ...res };
    form.value.birthday = res.birthday.substring(0, 10);
    currentDate.value = new Date(form.value.birthday).getTime();
  }
});
</script>
<style scoped lang="scss">
.drug-user {
  height: calc(100vh - 180rpx);
  overflow-y: auto;
  padding: 24rpx;
  background: #f8f8f8;
  box-sizing: border-box;

  .user-card {
    background: #ffffff;
    border-radius: 16rpx;
    padding: 20rpx 24rpx;

    .title {
      font-size: 32rpx;
      color: #333333;
      line-height: 40rpx;
      font-weight: bold;
      padding-bottom: 20rpx;
    }
  }

  .relationInput {
    width: 100%;

    input {
      line-height: 80rpx !important;
      height: 80rpx;
    }
  }
}

:deep(.van-cell) {
  padding-left: 0;
  padding-right: 0;
  border-bottom: 2rpx solid #eeeeee;
}
:deep(.van-cell::after){
  border-bottom: none;
}
:deep(.van-field__label){
  margin-left: 0;
}
// 单选按钮
.radioIconCheck {
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  background-color: #ffffff !important;
  /* 边框颜色 */
  border: 1px solid var(--primary-color);
  text-align: center;
  position: relative;

  &::before {
    /* 将对号去掉 */
    content: '';
    display: inline-block;
    /*实心圆圈的大小*/
    width: 15rpx;
    height: 15rpx;
    /*将圆角设置成50%才是一个圆*/
    border-radius: 50%;
    /*圆圈颜色*/
    background-color: var(--primary-color);
    // 水平垂直居中
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);

  }
}

.radioIcon {
  width: 24rpx;
  height: 24rpx;
  border-radius: 50%;
  background-color: #ffffff !important;
  /* 边框颜色 */
  border: 1px solid #8d8d8d;
}
.radio-field{
  ::v-deep .van-field__body{
    float: right;
  }
}
.custom-field {
  align-items: center;
  position: relative;
  color: #646566;
  .field-edit{
    display: flex;
    justify-content: space-between;
    font-size: 28rpx;
    margin-top: 10rpx;
    line-height: 48rpx;
    .field-label {
      width: 80px;
      font-size: 14px;
      color: #333;
    }
    .field-content {
     .field-radio-group{
       float: right;
       width: 100%;
     }
    }
  }
  .custom-underline {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 2rpx;
    background-color: #ebedf0;
  }
  .box{
    display: flex;
    flex-wrap: wrap;
    gap: 24rpx;
    padding: 12rpx 0 24rpx 0;
    .button{
      font-size: 28rpx;
      padding: 6rpx 24rpx;
      line-height: 44rpx;
      background: #F8F8F8;
      color: #333333;
      font-weight: 400;
      border-radius: 8rpx;
      text-align: left;
      font-style: normal;
      text-transform: none;
    }
    .check{
      background-color: #ECF5FF !important;
      color: #1677FF !important;
      border: 2rpx solid #1677FF;
    }
  }
}
.radio-icon {
  display: inline-block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid #ccc;
  margin-right: 5px;
}

.van-radio__input--checked .radio-icon {
  border-color: #1989fa;
  background-color: #1989fa;
}
</style>
