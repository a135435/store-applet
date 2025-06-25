<template>
  <view class="drug-user">
    <view class="user-card">
      <van-field input-align="right" error-message-align="right" :value="form.name" name="name" label="姓名"
        @click-input="editClick" :disabled="userEdit"
        placeholder="请输入姓名" @input="inputChange('name', $event)" :error-message="(form_static && !form.name) || (errors.name && form.name)
            ? ''
            : '请输入正确的姓名'
          "></van-field>
      <van-field input-align="right" readonly error-message-align="right" :value="columns[form.relation - 1]"
        label="与你关系" name="relation" placeholder="点击选择关系" @click-input="handleRelationShow"
        @click-icon="handleRelationShow">
        <view slot="right-icon"><van-icon name="arrow" /></view>
      </van-field>
      <van-field v-if="systemStore.isAddIdNo || form.isAddIdNo" input-align="right" error-message-align="right" :value="form.idNo" name="idNo" label="身份证号码"
        @click-input="editClick"  :disabled="userEdit"
        placeholder="请填写身份证号码" @input="inputChange('idNo', $event)" :error-message="(form_static && !form.idNo) || (errors.idNo && form.idNo)
            ? ''
            : '请输入正确的身份证号码'
          ">
      </van-field>
      <view class="custom-field">
        <view class="field-edit" style="margin-top: unset">
          <view class="field-label">性别</view>
          <view class="field-content">
            <view class="sex-group">
              <view :class="['sex-btn',!form.gender?'sex-check':'',userEdit&&!form.gender?'sex-edit':'']" style="margin-right: 16rpx" @click="sexClick(0)">
                <img :src="!form.gender&&!userEdit?menCheck:men" alt="" class="sex-icon">
                男
              </view>
              <view :class="['sex-btn',form.gender?'sex-check':'',userEdit&&form.gender?'sex-edit':'']" @click="sexClick(1)">
                <img :src="form.gender&&!userEdit?womenCheck:women" alt="" class="sex-icon">
                女
              </view>
            </view>
          </view>
        </view>
        <view class="custom-underline"></view>
      </view>
      <van-field input-align="right" error-message-align="right" label="手机号码" :value="form.mobile" placeholder="输入手机号码"
        :error-message="(form_static && !form.mobile) || (errors.mobile && form.mobile)
            ? ''
            : '请输入正确的手机号码'
          " @input="inputChange('mobile', $event)">
      </van-field>
      <van-field input-align="right" readonly :value="form.birthday" label="出生日期"
        :disabled="userEdit"
        name="birthday" @click-input="handleBirthdayShow" @click-icon="handleBirthdayShow">
        <view slot="right-icon"><van-icon name="arrow" /></view>
      </van-field>
    </view>
    <view class="user-card" style="margin-top: 16rpx">
      <van-field
          label="肝功能"
          readonly
          @click="showGenderPicker = true"
          class="radio-field"
      >
        <template #input>
          <van-radio-group :value="String(form.isLiver)" @change="radioChange('isLiver',$event)" direction="horizontal" shape="dot" custom-style="float: right">
            <van-radio use-icon-slot name="0" >
              <view :class="[form.isLiver?'radioIcon':'radioIconCheck']"
                    slot="icon"></view>
              正常
            </van-radio>
            <van-radio use-icon-slot name="1">
              <view :class="[!form.isLiver?'radioIcon':'radioIconCheck']"
                    slot="icon"></view>
              异常
            </van-radio>
          </van-radio-group>
        </template>
      </van-field>
      <van-field
          label="肾功能"
          readonly
          @click="showGenderPicker = true"
          class="radio-field"
      >
        <template #input>
          <van-radio-group :value="String(form.isKidney)" @change="radioChange('isKidney',$event)" direction="horizontal" shape="dot" custom-style="float: right">
            <van-radio use-icon-slot name="0" >
              <view :class="[form.isKidney?'radioIcon':'radioIconCheck']"
                    slot="icon"></view>
              正常
            </van-radio>
            <van-radio use-icon-slot name="1">
              <view :class="[!form.isKidney?'radioIcon':'radioIconCheck']"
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
            <van-radio-group :value="String(form.isAllergyHiCheck)" @change="radioChange('isAllergyHiCheck',$event)" direction="horizontal" shape="dot" custom-class="field-radio-group">
              <van-radio use-icon-slot name="0">
                <view :class="[form.isAllergyHiCheck?'radioIcon':'radioIconCheck']"
                      slot="icon"></view>
                无
              </van-radio>
              <van-radio use-icon-slot name="1">
                <view :class="[!form.isAllergyHiCheck?'radioIcon':'radioIconCheck']"
                      slot="icon"></view>
                有
              </van-radio>
            </van-radio-group>
          </view>
        </view>
        <view v-if="form.isAllergyHiCheck" class="box">
          <view v-for="(item,index) in isAllergyHi_list"
                :class="['button', item.check?'check':'']"
                :key="index"
                @click="OptionClick(isAllergyHi_list,index)"
                >
            {{ item.name }}
          </view>
        </view>
        <!-- 自定义下划线 -->
        <view class="custom-underline"></view>
      </view>
      <view class="custom-field">
        <view class="field-edit">
          <view class="field-label">个人病史</view>
          <view class="field-content">
            <van-radio-group :value="String(form.isPersonalMedicalHiCheck)" @change="radioChange('isPersonalMedicalHiCheck',$event)" direction="horizontal" shape="dot" custom-class="field-radio-group">
              <van-radio use-icon-slot name="0" >
                <view :class="[form.isPersonalMedicalHiCheck?'radioIcon':'radioIconCheck']"
                      slot="icon"></view>
                无
              </van-radio>
              <van-radio use-icon-slot name="1">
                <view :class="[!form.isPersonalMedicalHiCheck?'radioIcon':'radioIconCheck']"
                      slot="icon"></view>
                有
              </van-radio>
            </van-radio-group>
          </view>
        </view>
        <view v-if="form.isPersonalMedicalHiCheck" class="box">
          <view v-for="(item,index) in isPersonalMedicalHi_list"
                :class="['button', item.check?'check':'']"
                :key="index"
                @click="OptionClick(isPersonalMedicalHi_list,index)"
          >
            {{ item.name }}
          </view>
        </view>
        <!-- 自定义下划线 -->
        <view class="custom-underline"></view>
      </view>
      <view class="custom-field">
        <view class="field-edit">
          <view class="field-label">家族病史</view>
          <view class="field-content">
            <van-radio-group :value="String(form.isHomeMedicalHiCheck)" @change="radioChange('isHomeMedicalHiCheck',$event)" direction="horizontal" shape="dot" custom-class="field-radio-group">
              <van-radio use-icon-slot name="0" >
                <view :class="[form.isHomeMedicalHiCheck?'radioIcon':'radioIconCheck']"
                      slot="icon"></view>
                无
              </van-radio>
              <van-radio use-icon-slot name="1">
                <view :class="[!form.isHomeMedicalHiCheck?'radioIcon':'radioIconCheck']"
                      slot="icon"></view>
                有
              </van-radio>
            </van-radio-group>
          </view>
        </view>
        <view v-if="form.isHomeMedicalHiCheck" class="box">
          <view v-for="(item,index) in isHomeMedicalHi_list"
                :class="['button', item.check?'check':'']"
                :key="index"
                @click="OptionClick(isHomeMedicalHi_list,index)"
          >
            {{ item.name }}
          </view>
        </view>
        <!-- 自定义下划线 -->
        <view class="custom-underline"></view>
      </view>
      <view class="custom-field" style="padding: 12rpx 0 24rpx 0;">
        <view class="field-edit">
          <view class="field-label" style="width: unset">备孕、妊娠、哺乳</view>
          <view class="field-content">
            <van-radio-group :value="String(form.isPreparePregnant)" @change="radioChange('isPreparePregnant',$event)" direction="horizontal" shape="dot" custom-class="field-radio-group">
              <van-radio use-icon-slot name="0" >
                <view :class="[form.isPreparePregnant?'radioIcon':'radioIconCheck']"
                      slot="icon"></view>
                无
              </van-radio>
              <van-radio use-icon-slot name="1">
                <view :class="[!form.isPreparePregnant?'radioIcon':'radioIconCheck']"
                      slot="icon"></view>
                有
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
  <view class="footer">
    <van-button
        @click="handleSubmit"
        round
        block
        custom-style="background: #1677FF;
          font-weight: 500;
          font-size: 32rpx;
          color: #FFFFFF;
          line-height: 40rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;"
    >保存</van-button>
  </view>
  <ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
</template>

<script lang="ts" setup>
import {ref, nextTick} from "vue";
import { onLoad } from "@dcloudio/uni-app";
import { timeTransform } from "@/utils/dateUtil";
import { userCustomerListData } from "@/hooks/userCustomerListData";
import women from "@/static/images/prescription/women.png"
import womenCheck from "@/static/images/prescription/womenCheck.png"
import men from "@/static/images/prescription/men.png"
import menCheck from "@/static/images/prescription/menCheck.png"
import ToastBanner from "@/components/ToastBanner/index.vue";
import {useSystemStoreWithoutSetup} from "@/stores/modules/system";
const { getCustomerDrugDetails, handleCustomerDrug, customerList, parseIdCard,
  isAllergyHi_list, isHomeMedicalHi_list, isPersonalMedicalHi_list } = userCustomerListData();
const systemStore = useSystemStoreWithoutSetup();
const drugUserId = ref<string>("");
const drugUserType = ref<string>("add");
const relationShow = ref<boolean>(false);
const birthdayShow = ref<boolean>(false);
const form_static = ref<boolean>(true);
const gender = ref<string>('');
const showGenderPicker = ref<boolean>(false);
const userEdit = ref<boolean>(false)
const messageRef = ref({
  msg:'',
  show:false,
})
// 表单信息
const form = ref({
  // 用药人id
  id:"",
  // 用药人身份证
  idNo: "",
  // 用药人手机号
  mobile: "",
  // 用药人真实姓名
  name: "",
  // 与您关系：1=本人、2=子女、3=父母、4=配偶、5=其他
  relation: 1,
  // 出生日
  birthday: "",
  // 是否过敏史：0=无，1=有
  isAllergyHiCheck:0,
  // 过敏史
  isAllergyHi:'',
  // 是否家族病史：0=无，1=有
  isHomeMedicalHiCheck: 0,
  // 家族病史
  isHomeMedicalHi:'',
  // 肾功能：0=无，1=有
  isKidney: 0,
  // 肝功能：0=无，1=有
  isLiver: 0,
  // 是否有个人病史：0=无，1=有
  isPersonalMedicalHiCheck: 0,
  // 个人病史
  isPersonalMedicalHi:'',
  // 是否备孕、妊娠、哺乳
  isPreparePregnant: 0,
  // 性别
  gender:0,
  isAddIdNo:0 // 是否必填身份证
});
const columns = ["本人", "子女", "父母", "配偶", "其他"];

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
    if (errors[key] && key == 'idNo'){
      const {birthDate, gender} = parseIdCard(form.value.idNo)
      form.value.birthday = birthDate
      currentDate.value = new Date(form.value.birthday).getTime()
      form.value.gender = gender == '男'?0:1
    }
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
  if (userEdit.value){
    messageRef.value.msg = '已实名信息不支持修改'
    messageRef.value.show = true
  }else {
    birthdayShow.value = true;
  }
}
const handleBirthdayFinish = (event) => {
  form.value.birthday = timeTransform(event.detail);
  currentDate.value = event.detail;
  handleClose();
};

const radioChange = (key: string | number, e: { detail: any; }) => {
  form.value[key] = Number(e.detail)
}
function OptionClick(option,index) {
  option[index].check = !option[index].check
  // 至少选择一项
  if (option.filter((e)=> e.check).length<1){
    option[index].check = true
    messageRef.value.msg = '已有病史请至少选择一项'
    messageRef.value.show = true
  }
}

function editClick() {
  if (userEdit.value){
    messageRef.value.msg = '已实名信息不支持修改'
    messageRef.value.show = true
  }
}

function sexClick(sex:number) {
  if (userEdit.value){
    messageRef.value.msg = '已实名信息不支持修改'
    messageRef.value.show = true
  }else {
    form.value.gender = sex
  }
}
function btnBoxInit() {
  if (form.value.isAllergyHiCheck){
    form.value.isAllergyHi = isAllergyHi_list.value.filter(item => item.check)
        .map(item => item.name)
        .join(',');
  }else {
    form.value.isAllergyHi = ''
  }
  if (form.value.isHomeMedicalHiCheck){
    form.value.isHomeMedicalHi = isHomeMedicalHi_list.value.filter(item => item.check)
        .map(item => item.name)
        .join(',');
  }else {
    form.value.isHomeMedicalHi = ''
  }
  if (form.value.isPersonalMedicalHiCheck){
    form.value.isPersonalMedicalHi = isPersonalMedicalHi_list.value.filter(item => item.check)
        .map(item => item.name)
        .join(',');
  }else {
    form.value.isPersonalMedicalHi = ''
  }
}
// 提交
async function handleSubmit() {
  if (!form.value.name || (!form.value.idNo && systemStore.isAddIdNo) || !form.value.mobile) {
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
  if (form.value.relation == 1){
    if (customerList.value.filter(item=>item.relation==1 && item.id !== form.value.id).length>0){
      messageRef.value.msg = '本人信息已存在，不能重复添加'
      messageRef.value.show = true
      return
    }
  }
  debugger
  if (customerList.value.filter(item=> (item.idNo==form.value.idNo && systemStore.isAddIdNo) && item.id !== form.value.id).length>0){
    messageRef.value.msg = '患者信息已存在，不能重复添加'
    messageRef.value.show = true
    return
  }
  btnBoxInit()
  await handleCustomerDrug(form.value, drugUserType.value, drugUserId.value);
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
    userEdit.value = true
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
    form.value.gender = res.gender=='女'?1:0
    const isAllergyHi = form.value.isAllergyHi.split(',')
    const isHomeMedicalHi = form.value.isHomeMedicalHi.split(',')
    const isPersonalMedicalHi = form.value.isPersonalMedicalHi.split(',')
    form.value.isAllergyHiCheck = form.value.isAllergyHi!=='无'&&form.value.isAllergyHi?1:0
    form.value.isHomeMedicalHiCheck = form.value.isHomeMedicalHi!=='无'&&form.value.isHomeMedicalHi?1:0
    form.value.isPersonalMedicalHiCheck = form.value.isPersonalMedicalHi!=='无'&&form.value.isPersonalMedicalHi?1:0
    if (form.value.isAllergyHiCheck){
      isAllergyHi_list.value[0].check = false
    }
    if (form.value.isHomeMedicalHiCheck){
      isHomeMedicalHi_list.value[0].check = false
    }
    if (form.value.isPersonalMedicalHiCheck){
      isPersonalMedicalHi_list.value[0].check = false
    }
    debugger
    isAllergyHi_list.value.forEach(item => {
      if (isAllergyHi.includes(item.name)) {
        item.check = true;
      }
    });
    isHomeMedicalHi_list.value.forEach(item => {
      if (isHomeMedicalHi.includes(item.name)) {
        item.check = true;
      }
    });
    isPersonalMedicalHi_list.value.forEach(item => {
      if (isPersonalMedicalHi.includes(item.name)) {
        item.check = true;
      }
    });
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
  position: relative;
  color: #646566;
  .field-edit{
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 28rpx;
    padding: 20rpx 0;
    line-height: 48rpx;
    .field-label {
      width: 80px;
      font-size: 14px;
      color: #333;
    }
    .field-content {
      .sex-group{
        display: flex;
        .sex-btn{
          display: flex;
          justify-content: space-evenly;
          width: 128rpx;
          height: 56rpx;
          border-radius: 198rpx 198rpx 198rpx 198rpx;
          align-items: center;
          font-weight: 400;
          font-size: 28rpx;
          border: 2rpx solid #EEEEEE;
          color: #333333;
          background: #FFFFFF;
          line-height: 32rpx;
          text-align: left;
          font-style: normal;
          text-transform: none;
          .sex-icon{
            width: 28rpx;
            height: 28rpx;
          }
        }
        .sex-check{
          background: #ECF5FF;
          color: #1677FF;
          border: 2rpx solid #1677FF;
        }
        .sex-edit{
          background: #FFFFFF;
          color:  #999999;
          border: 2rpx solid  #999999;
        }
      }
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
    padding: 0 0 28rpx 0;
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

.footer {
  box-sizing: border-box;
  width: 100%;
  position: fixed;
  bottom: 0;
  height: 180rpx;
  background-color: #ffffff;
  padding: 24rpx;
}
</style>
