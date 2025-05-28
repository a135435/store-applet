<template>
  <view class="prescription-box">
    <Header title="开方信息"></Header>
    <Step static=1></Step>
    <view class="prescription-subject" :style="customStyle">
      <view class="title">
        <text>
          用药人信息
        </text>
      </view>
      <view v-if="customerDrugUser">
        <van-cell custom-style="background-color: #ECF5FF;margin: 16rpx 24rpx 48rpx 16rpx;width:96%;border-radius: 16px;"
                  center :title="form.name" :label="ageStr" is-link @click="jumpTo"/>
      </view>
      <view v-else>
        <van-field :border="false" :value="form.name"
                   @input="inputChange('name',$event)"
                   :error-message="(form_static && !form.name) || (errors.name && form.name)?'':'请输入正确的姓名'"
                    placeholder="输入姓名">
          <view slot="label" class="label">
            <text class="requiredIcon">*</text> 真实姓名
          </view>
        </van-field>
        <van-field :border="false" :value="form.relationName">
          <view slot="label" class="label">
            <text class="requiredIcon">*</text> 与您关系
          </view>
          <view slot="right-icon"><van-icon name="arrow" @click="onClickshow(true)"/></view>
          <view slot="input" class="phoneInput">
            <input type="text" :value="form.relationName" disabled placeholder="本人" @click="onClickshow(true)">
          </view>
        </van-field>
        <van-field  :border="false"  :value="form.idNo"
                    @input="inputChange('idNo',$event)"
                    :error-message="(form_static && !form.idNo) || (errors.idNo && form.idNo)?'':'请输入正确的身份证号码'"
                    placeholder="输入身份证号码">
          <view slot="label" class="label">
            <text class="requiredIcon">*</text> 身份证号码
          </view>
        </van-field>
        <van-field  :border="false" :value="form.mobile"
                    :error-message="(form_static && !form.mobile) || (errors.mobile && form.mobile)?'':'请输入正确的手机号码'"
                    placeholder="输入手机号码">
          <view slot="label" class="label">
            <text class="requiredIcon">*</text> 手机号码
          </view>
          <view slot="input" class="phoneInput">
            <view>+86</view>
            <input v-bind:value="form.mobile" @input="inputChange('mobile',$event)" type="text" placeholder="输入手机号码">
          </view>
        </van-field>
      </view>
      <view class="title">
        <text>
          病史与当前阶段
        </text>
      </view>
      <view>
        <van-field :border="false">
          <view slot="label" class="label">
            <text class="requiredIcon">*</text> 疾病史
          </view>
          <view slot="right-icon"><van-icon name="arrow" @click="onClickshow(false)"/></view>
          <view slot="input" class="phoneInput">
            <input type="text" :value="form.MedicalHi" disabled @click="onClickshow(false)">
          </view>
        </van-field>
        <view class="field">
          <view class="label">
            <text class="requiredIcon">*</text> 当前阶段
            <view class="box">
              <view v-for="(item,index) in button_list"
                    class="button"
                    :key="index"
                    :class="{ 'check': item.isActive }"
                    @click="currentPeriodClick(item.num)">
                {{ item.name }}
              </view>
            </view>
          </view>
        </view>
      </view>
      <view v-if="form.productType==1">
        <view class="title">
          <text>
            线下已确诊疾病
          </text>
          <text style="color: #FF4D00;">*</text>
          <!--        <text style="font-size: 24rpx;color: #666666;font-weight: 400;line-height: 40rpx;">-->
          <!--          商品:{{cartList.length}}-->
          <!--        </text>-->
        </view>
        <view class="card"
              v-for="(card,card_index) in cartList"
              :key="card_index">
          <view class="card-top">
            <view class="card-left">
              <van-image width="128rpx" fit="fill" height="128rpx" :src="card.path" />
            </view>
            <view class="card-right">
              <view class="card-text">
                <view class="item-title" style="margin-right: auto">
                  <text>{{card.productName}}</text>
                </view>
              </view>
              <view class="card-text">
                <view class="item-desc" style="margin-right: auto">
                  <text>{{card.specName}}</text>
                </view>
              </view>
            </view>
          </view>
          <view class="box">
            <view v-for="(item,index) in card.productPresOptionList"
                  class="button"
                  :key="index"
                  :class="{ 'check': item.check }"
                  @click="OptionClick(card_index,index)">
              {{ item.option }}
            </view>
          </view>
          <!--        <view class="card-desc"-->
          <!--              :class="{'check':item.check}"-->
          <!--              v-for="(item,index) in card.productPresOptionList"-->
          <!--              :key="index"-->
          <!--              @click="OptionClick(card_index,index)"-->
          <!--        >-->
          <!--          {{item.option}}-->
          <!--        </view>-->
        </view>
      </view>
    </view>
    <view class="prescription-operation">
      <view class="prescription-bottom-msg">
        <van-checkbox v-bind:value="form.msg_active" @change="onChange" icon-size="28rpx">
          确认已在线下就诊，使用过所购买药品且无过敏或不良反应，当前病情稳定，我已阅读并同意
          <text style="color: #FF6864" @click="toAgreement">《互联网诊疗风险告知及知情同意书》</text>
        </van-checkbox>
      </view>
      <view class="prescription-button">
        <van-button round type="primary" @click="Add" :disabled="!form.name || !form.idNo || !form.mobile">提交开药</van-button>
      </view>
    </view>
    <van-popup :show="show1" round position="bottom" :zIndex="999" @close="onClose1">
      <van-picker :columns="columns" @confirm="onFinish1" @cancel="onClose1" show-toolbar="true" title="请选择关系"/>
    </van-popup>
    <van-action-sheet :show="show2" title="疾病史" :zIndex="999" @close="onClose2">
      <view  class="medical_history_box">
        <view class="box">
          <view class="left">过往病史</view>
          <view class="right">
            <van-radio-group direction="horizontal" :value="String(form.isMedicalHi)" @change="radioChange('isMedicalHi',$event)">
              <van-radio checked-color="#4DA4FF" name="1">有</van-radio>
              <van-radio checked-color="#4DA4FF" name="0">无</van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view class="left">过敏史</view>
          <view class="right">
            <van-radio-group direction="horizontal" :value="String(form.allergyHi)" @change="radioChange('allergyHi',$event)">
              <van-radio checked-color="#4DA4FF" name="1">有</van-radio>
              <van-radio checked-color="#4DA4FF" name="0">无</van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view class="left">家族病史</view>
          <view class="right">
            <van-radio-group direction="horizontal" :value="String(form.isHomeMedicalHi)" @change="radioChange('isHomeMedicalHi',$event)">
              <van-radio checked-color="#4DA4FF" name="1">有</van-radio>
              {{ String(form.isHomeMedicalHi) }}
              <van-radio checked-color="#4DA4FF" name="0">无</van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view class="left">肝功能</view>
          <view class="right">
            <van-radio-group direction="horizontal" :value="String(form.isLiver)" @change="radioChange('isLiver',$event)">
              <van-radio checked-color="#4DA4FF" name="1">有</van-radio>
              <van-radio checked-color="#4DA4FF" name="0">无</van-radio>
            </van-radio-group>
          </view>
        </view>
        <view class="box">
          <view class="left">肾功能</view>
          <view class="right">
            <van-radio-group direction="horizontal" :value="String(form.isKidney)" @change="radioChange('isKidney',$event)">
              <van-radio checked-color="#4DA4FF" name="1">有</van-radio>
              <van-radio checked-color="#4DA4FF" name="0">无</van-radio>
            </van-radio-group>
          </view>
        </view>
      </view>
    </van-action-sheet>
  </view>
  <TipDialog v-model:show="tipShow" @onConfirm="onConfirm"></TipDialog>
  <ToastBanner v-model:show="messageRef.show" :message="messageRef.msg"></ToastBanner>
</template>
<script setup lang="ts">
import {computed, ref} from "vue"
import userRectInfo from '@/hooks/useRectInfo'
import Header from "@/subPackages/Prescription/components/Header.vue";
import Step from "@/subPackages/Prescription/components/Step.vue";
import {onLoad, onShow} from "@dcloudio/uni-app";
import {PrescriptionAdd, getTherapyOnlinePrescriptionConfig} from "@/services/api/prescription"
import {navigateTo, redirectTo} from '@/routes/utils/navigateUtils';
import {RouteName} from "@/routes/enums/routeNameEnum";
import {userCustomerListData} from '@/hooks/userCustomerListData'
import {SystemPDFKeyEnum} from "@/enum/systemConfigEnum";
import {presAdd} from "@/services/api/placeOrder";
import {previewDocumentByUrl} from "@/utils/fileUtils";
import {getAgreementByKey} from "@/services/api/system";
import ToastBanner from "@/components/ToastBanner/index.vue";
import { useDistributionStoreWithoutSetup } from "@/stores/modules/distribution"
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
import TipDialog from "@/subPackages/Prescription/components/TipDialog.vue";
import {placeTherapyPresConfirmOrder} from '@/services/api/placeOrder';
import {TherapyPres} from "@/services/api/Order";


const systemStore = useSystemStoreWithoutSetup();
const distributionStore = useDistributionStoreWithoutSetup();
const messageRef = ref({
  msg:'',
  show:false,
})
const {customerList, getCustomerDrugList, getCustomerDrugDetails, customerUserDate,customerType} =  userCustomerListData()
const { getRectSizeInfo, rectInfo } = userRectInfo()
// 表单校验状态
const form_static = ref(true)
// 是否拥有用药人信息
const customerDrugUser =ref<boolean>(false)
const people = {
  productType:1, // 1=药品;2=疗法
  customerDrugUserId:null,
  gender:"",
  age:18,
  allergyHi:0, // 是否过敏史：0=无，1=有
  cartItemIdList: [], // 购物项ID(数组格式)
  currentPeriod: 1, // 当前阶段：1=无、2=备孕、3=妊娠、4=哺乳
  idNo: '', // 用药人身份证
  isHomeMedicalHi: 0, // 是否家族病史：0=无，1=有
  isKidney: 0, // 肾功能：0=无，1=有
  isLiver: 0, // 肝功能：0=无，1=有
  isMedicalHi: 0, // 是否有病史：0=无，1=有
  mobile: '', // 用药人手机号
  name: '', // 用药人真实姓名
  presProductList: [], // 客户病症(数组格式)
  relation:1, // 与您关系：1=本人、2=子女、3=父母、4=配偶、5=其他
  relationName:'',
  MedicalHi:'过往病史:无、过敏史:无、家族病史:无、肝功能:无、肾功能:无、',
  active:1,
  msg_active:false,
  orderId:'',
  isPersonalMedicalHi:'',
  isAllergyHi:''
}
// 表单信息
const form = ref({
  ...people
})
const cartList = ref([
  {
    "id": 0,
    "createTime": "",
    "updateTime": "",
    "customerId": 0,
    "productId": 0,
    "specId": 0,
    "isPres": 0,
    "count": 0,
    "presId": 0,
    "productName": "",
    "path": "",
    "specName": "",
    "price": 0,
    "upper": 0,
    "isPublish": 0,
    "specNumber": 0,
    "productPresOptionList": [
      {
        "id": 0,
        "createTime": "",
        "updateTime": "",
        "productId": 0,
        "option": "",
        "check":false
      }
    ]
  }
])
// 当前阶段按钮
const button_list= ref<any>([
  {
    name:'无特殊情况',
    isActive:true,
    num:1
  },
  {
    name:'备孕',
    isActive:false,
    num:2
  },
  {
    name:'妊娠(怀孕中)',
    isActive:false,
    num:3
  },
  {
    name:'哺乳期',
    isActive:false,
    num:4
  }
])
// 关系
const columns = ref<any>([
    '本人',
    '子女',
    '父母',
    '配偶',
    '其他'
])
const placeOrder = ref<string>('')
const show1 = ref<boolean>(false)
const show2 = ref<boolean>(false)
// 错误信息
const errors = {
  name:true,
  idNo:true,
  mobile:true,
}
const onChange = () => {
  form.value.msg_active = !form.value.msg_active
}
const toAgreement = async () => {
  getAgreementByKey(SystemPDFKeyEnum.Consent).then(async res=> {
    const srcEndWith = res.value
    if (!srcEndWith) throw ('暂无内容');
    try{
      await previewDocumentByUrl(JSON.parse(srcEndWith).url)
    }catch(e){
      throw e
    }
  }).catch(e=>{
    messageRef.value.msg = e.errMsg || e
    messageRef.value.show = true
  })
}
const onClickshow = (e) => {
  if (e){
    show1.value = true
  }else {
    show2.value = true
  }

}
const ageStr = computed(() => {
  return `${form.value.gender} ${form.value.age}`
})
const onFinish1 = (event) => {
  const { picker, value, index } = event.detail;
  form.value.relationName = value
  form.value.relation = index + 1
  show1.value = false
}
// 关系选择弹窗
const onClose1 = () => {
  show1.value = false
}
// 病史选择弹窗
const onClose2 = () => {
  show2.value = false
  form.value.MedicalHi = `过往病史:${form.value.isMedicalHi?'有':'无'}、过敏史:${form.value.allergyHi?'有':'无'}、家族病史:${form.value.isHomeMedicalHi?'有':'无'}、肝功能:${form.value.isLiver?'有':'无'}、肾功能:${form.value.isKidney?'有':'无'}、`
}
// 病史change事件
const radioChange = (key: string | number, e: { detail: any; }) => {
  form.value[key] = Number(e.detail)
}
// 输入框校验
const inputChange = (key: string | number, e: { detail: any; })=>{
  form.value[key] = e.detail?.value??e.detail
  // 校验各信息是否有无
  if (key == 'idNo'){
    // 验证身份证号码
    const reg = /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/
    errors.idNo = reg.test(form.value[key]);
  }else if (key == 'mobile'){
    const phoneReg = /^1[3456789]\d{9}$/
    errors.mobile = phoneReg.test(form.value[key]);
  }else if (key == 'name'){
    const name = /^[\u4E00-\u9FA5]{2,5}$/
    errors.name = name.test(form.value[key]);
  }
}
// 当前阶段选择
const currentPeriodClick = (num) => {
    button_list.value.forEach(e=>{
      e.isActive = false
    })
    form.value.currentPeriod = num
    button_list.value[num-1].isActive = true
}
// 病症选择
const OptionClick = (card_index:any,index:any) =>{
  cartList.value[card_index].productPresOptionList[index]['check'] = !cartList.value[card_index].productPresOptionList[index]['check']
  // 至少选择一项
  // if (cartList.value[card_index].productPresOptionList.filter((e)=> e.check).length<1){
  //   cartList.value[card_index].productPresOptionList[index]['check'] = true
  // }
}
function jumpTo() {
  uni.setStorageSync('needRefresh', true);
  navigateTo({
    url:RouteName.UserBuyerList,
    props:{
      type:'prescription',
      customerType:placeOrder.value == '1'?'1':'customer'
    }
  })
}

const presId = ref<number>(null)
// 提交信息并开方
async function Add(){
  // 校验基本信息
  if (!errors.idNo || !errors.mobile || !errors.name) {
    await uni.showToast({
      title: `请输入正确的基本信息`,
      mask: true,
      icon: "none",
    });
    return
  }
  if (!form.value.msg_active) {
    await uni.showToast({
      title: `请阅读并同意《互联网诊疗风险告知及知情同意书》!`,
      mask: true,
      icon: "none",
    });
    return
  }
  if (form.value.productType == 1){
    // 获取病症集合
    form.value.presProductList = cartList.value.map(item=>{
      return {
        productId:item.productId,
        specId:item.specId,
        count:item.count,
        options: item.productPresOptionList.filter((e: { check: any; })=> e.check).map((e: { id: any; option: any; })=> {
          return {optionId:e.id,option:e.option}
        }),
      }
    })
    for (let i=0;i<form.value.presProductList.length; i++){
      if (form.value.presProductList[i].options.length<1){
        await uni.showToast({
          title: "请确认已线下就诊且药品无过敏等不适症!",
          mask: true,
          icon: "none",
        });
        return
      }
    }
  }
  await uni.showLoading({
    title: "正在提交开方信息...",
    mask: true,
  });
  try{
    if (placeOrder.value == '1'){
      await presAdd({
        data:form.value
      }).then(async res=>{
        if (form.value.productType == 2){
          /** 是否在线开方 */
          const isOnline = await getTherapyOnlinePrescriptionConfig();
          presId.value = res.id;
          if (!isOnline) {
            uni.hideLoading();
            tipShow.value = true;
            return
          }
        }
        uni.hideLoading();
        let id = res.id;
        redirectTo({
          url:RouteName.PrescriptionForm,
          props:{
            id:encodeURIComponent(id),
            placeOrderKey:'1'
          }
        })
      })
    }else {
      await PrescriptionAdd({
        data:{
          ...form.value,
          sharingInfo: distributionStore.isDistributionScene ? distributionStore.distributorId : systemStore.sharingInfoKey,
          sharingType:distributionStore.isDistributionScene ? 2 : 1
        }
      }).then(async res=>{
        if (form.value.productType == 2){
          /** 是否在线开方 */
          const isOnline = await getTherapyOnlinePrescriptionConfig();
          presId.value = res.id;
          if (!isOnline) {
            uni.hideLoading();
            tipShow.value = true;
            return
          }
        }
        
        uni.hideLoading();
        let id = res.id
        redirectTo({
          url:RouteName.PrescriptionForm,
          props:{
            id:encodeURIComponent(id)
          }
        })
      })
    }
  }
  catch(e){
    uni.hideLoading();
    messageRef.value.msg = `处方新增失败：${e}`
    messageRef.value.show = true
  }
}
const customStyle = computed(() => {
  return {
    top: `${rectInfo.value.mTSize + 248 + rectInfo.value.mBSize}rpx`,
  }
})
onLoad(async (e) => {
  console.log(e,'e');
  
  await wx.showLoading({
    title: '加载中',
  })
  placeOrder.value = e.placeOrder
  form.value.productType = e.type
  if (form.value.productType == 1){
    // 获取商品列表
    let list = JSON.parse(decodeURIComponent(e.orderInfo))
    console.log(list,'list');
    
    // list.forEach((e: { productPresOptionList: { [x: string]: boolean; }[]; })=>{
    //   e.productPresOptionList[0]['check'] = true
    // })
    cartList.value = list
    form.value.cartItemIdList = list.filter(e => e.id != null) .map((e: { id: number; })=>e.id)
    form.value.orderId = e.orderId
  }else {
    let data = JSON.parse(decodeURIComponent(e.orderInfo))
    form.value.presProductList = [{
      productId:data.productId,
      specId:data.specId,
      count:data.count
    }]
    // if (data.id){
    //   form.value.cartItemIdList.push(data.id)
    // }
  }
  customerType.value = placeOrder.value == '1'?'1':'customer'
  await getCustomerDrugList().then(async e => {
    if (customerList.value.length >= 1) {
      let res = await getCustomerDrugDetails(customerList.value[0].id)
      customerUserDate.value = res
      // 合并对象
      let keys = Object.keys(form.value)
      keys.forEach(e=>{
        form.value[e] = res[e]?res[e]:form.value[e]
      })
      form.value.customerDrugUserId = customerList.value[0].id
      customerDrugUser.value = true
    }
  })
  //获取头部信息
  getRectSizeInfo()
  form.value.isMedicalHi = form.value.isPersonalMedicalHi?1:0
  form.value.allergyHi = form.value.isAllergyHi?1:0
  form.value.isHomeMedicalHi = form.value.isHomeMedicalHi?1:0
  await wx.hideLoading()
})
onShow(() => {
  if (customerDrugUser.value && Object.keys(customerUserDate.value).length != 0){
    // 合并对象
    let keys = Object.keys(form.value)
    keys.forEach(e=>{
      form.value[e] = customerUserDate.value[e]?customerUserDate.value[e]:form.value[e]
    })
    form.value.customerDrugUserId = customerList.value[0].id
  }else if(customerDrugUser.value && Object.keys(customerUserDate.value).length == 0){
    form.value = {...people}
    customerDrugUser.value = false
    form.value.customerDrugUserId = null
  }
  form.value.isMedicalHi = form.value.isPersonalMedicalHi?1:0
  form.value.allergyHi = form.value.isAllergyHi?1:0
  form.value.isHomeMedicalHi = form.value.isHomeMedicalHi?1:0
})

/** 提示弹窗 */
const tipShow = ref<boolean>(false)

const onConfirm = async() => {
  uni.showLoading({
    mask: true,
  });
  try{
    let res = null
    if(placeOrder.value == '1'){
      res = await placeTherapyPresConfirmOrder(presId.value);
    }else {
      res= await TherapyPres(presId.value);
    }
    const orderInfo = encodeURIComponent(JSON.stringify(res));
    await redirectTo({
      url: RouteName.OrderConfirm,
      props:{
        orderInfo:orderInfo,
        placeOrder:placeOrder.value,
        isUnOnlinePres:1
      }
    })
    uni.hideLoading();
  }
  catch (e) {
    uni.hideLoading();
    messageRef.value.msg = `处方单确认失败：${e}`
    messageRef.value.show = true
  }
}
</script>

<style lang="scss" scoped>
$bot:108rpx;
$top:90rpx;
::v-deep .bar-index--van-nav-bar{
  background-color: transparent;
}
.prescription-box{
  width: 100vw;
  height: 100vh;
  z-index: -999;
  background-image: linear-gradient(to bottom, #D3E6FF, #F8F8F8);
}

.prescription-operation{
  z-index: 200;
  position: fixed;
  width: 100vw;
  bottom: 0;
  background: #fff;
  .prescription-bottom-msg{
    position: fixed;
    left: 0;
    bottom: 0;
    padding: 32rpx 24rpx 140rpx 24rpx;
    font-weight: 400;
    font-size: 28rpx;
    color: #666666;
    line-height: 33rpx;
    font-style: normal;
    text-transform: none;
  }
  .prescription-button{
    position: fixed;
    left: 0;
    bottom: 0;
    width: 100%;
    box-sizing: border-box;
    padding:20rpx;
    ::v-deep button{
      width: 100%;
      height: 80rpx;
      color: #fff !important;
    }
  }
}
.commodity-message{
  background-color: #FFFFFF;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;
}
.commodity-message view{
  margin: 10rpx 0;
  padding: 12rpx 0;
}
.prescription-message{
  display: flex;
  align-items: center; /* 垂直居中 */
  justify-content: center; /* 水平居中（如果需要） */
  background-color: #FFFFFF;
  color: #333333;
  font-size: 24rpx;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;
}


.red-icon{
  width: 16rpx;
  height: 16rpx;
  margin-left: 6rpx;
  background: #FF4D00;
  border-radius: 16rpx;
}
.label {
  line-height: 80rpx;
  .requiredIcon {
    color: #FF4D00;
  }
}
.prescription-subject{
  position: fixed;
  background: #FFFFFF;
  border-radius: 32rpx 32rpx 0 0;
  width: 100vw;
  height: calc(100% - 628rpx);
  padding: 24rpx 0 30rpx 0;
  overflow: auto;
  z-index: 200;
  .title{
    font-size: 32rpx;
    color: #333333;
    line-height: 40rpx;
    font-weight: bold;
    padding: 0 24rpx
  }
  .field{
    padding: 20rpx 32rpx;
    line-height: 40px;
    font-size: 28rpx;
    .box{
      display: flex;
      .button{
        font-size: 24rpx;
        padding: 14rpx 24rpx;
        line-height: 32rpx;
        margin-right: 16rpx;
        background: #F8F8F8;
        color: #333333;
        font-weight: 400;
        border-radius: 8rpx;
      }
    }
  }
  .phoneInput {
    display: flex;
    align-items: center;
    view {
      margin-right: 20rpx;
    }
    input {
      line-height: 80rpx !important;
      height: 80rpx;
    }
  }
  .detailAddress {
    ::v-deep textarea{
      line-height: 80rpx;
      background: #F8F8F8;
      padding: 20rpx;

    }
  }
  .defaultSet{
    font-size: 28rpx;
    display: flex;
    justify-content: space-between;
    padding: 20rpx;

  }
  ::v-deep .van-field__body--text {
    height: 80rpx;
    background: #F8F8F8;
    padding: 20rpx;
    box-sizing: border-box;
  }

  ::v-deep .van-field__label {
    width: 100%;
    line-height: 80rpx !important;
  }
  ::v-deep .phoneInput{
    width: 100%;
    input{
      width: 100%;
    }
  }
  ::v-deep .van-cell-index--van-cell{
    padding: unset;
    padding: 20rpx 0rpx;
  }
}
.medical_history_box{
  width: 90%;
  padding: 0 5%;
  .box{
    width: 100%;
    height: 48rpx;
    margin: 48rpx 0;
    color: #333333 ;
    .left{
      float: left;
    }
    .right{
      float: right;
    }
  }
}
.card{
  display: flex;
  flex-direction: column;
  margin: 10rpx 24rpx;
  .card-top{
    display: flex;
    justify-content: space-between;
    margin: 10rpx 12rpx;
    width: 100%;
    .card-right{
      display: flex;
      width: 80%;
      flex-direction: column;
      .card-text{
        width:100%;
        margin-bottom: 10rpx;
        display: flex;
        justify-content: space-between;
      }
      .item-title{
        font-size: 26rpx;
        font-weight: 600;
      }
      .item-desc{
        font-size: 22rpx;
        font-weight: 600;
        color: #C4C4C4;
      }
    }
    .card-left{
      display: flex;
      width: 20%;
      flex-direction: column;
    }
  }
  .box{
    display: flex;
    flex-wrap: wrap;
    .button{
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 600rpx;
      flex: 0 0 auto;
      font-size: 24rpx;
      padding: 14rpx 24rpx;
      line-height: 32rpx;
      margin-bottom: 16rpx;
      margin-right: 16rpx;
      background: #F8F8F8;
      color: #333333;
      font-weight: 400;
      border-radius: 8rpx;
    }
  }
  //.card-desc{
  //  margin: 8rpx 0;
  //  padding: 14rpx 24rpx;
  //  background: #F8F8F8;
  //  border-radius: 8rpx;
  //  color: #333333;
  //  font-size: 24rpx;
  //  word-break: break-all;
  //  font-weight: 400;
  //  display: -webkit-box;
  //  -webkit-line-clamp: 3;
  //  -webkit-box-orient: vertical;
  //  overflow: hidden;
  //}
}
.check{
  background-color: #ECF5FF !important;
  color: #4DA4FF !important;
  border: 1rpx solid #4DA4FF;
}
</style>