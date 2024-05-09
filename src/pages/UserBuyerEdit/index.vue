<template>
    <view class="drug-user">
        <view class="user-card">
          <view class="title" style="font-size: 32rpx;color: #333333;line-height: 40rpx;font-weight: bold;padding: 0 24rpx">
            <text>
              用药人信息
            </text>
          </view>
          <!-- <van-form>
            <van-cell-group> -->
                <van-field v-model="form.name"  name="真实姓名" label="真实姓名" placeholder="请输入真实姓名"
                    @input="inputChange('name',$event)"
                    :error-message="(form_static && !form.name) || (errors.name && form.name)?'':'请输入正确的姓名'"
                ></van-field>
                <van-field  v-model="form.relationName" label="与你关系"  name="relationName" placeholder="点击选择关系"
                    @click-input="handleRelationShow" 
                    @click-icon="handleRelationShow"
                >
                    <view slot="right-icon"><van-icon name="arrow" /></view>
                    <view slot="input" class="relationInput">
                      <input type="text" :value="form.relationName" disabled placeholder="本人">
                    </view>
                </van-field>
                <van-field v-model="form.idNo" name="idNo" label="身份证号码" placeholder="请填写身份证号码"
                    @input="inputChange('idNo',$event)"
                    :error-message="(form_static && !form.idNo) || (errors.idNo && form.idNo)?'':'请输入正确的身份证号码'"
                >
                </van-field>
                <van-field label="手机号码" v-model="form.mobile"
                    :error-message="(form_static && !form.mobile) || (errors.mobile && form.mobile)?'':'请输入正确的手机号码'"
                    @input="inputChange('mobile',$event)"
                    placeholder="输入手机号码">
                </van-field>
                <van-field  v-model="form.relationName" label="出生日期"  name="relationName" placeholder="点击选择出生日期"
                    @click-input="handleBirthdayShow" 
                    @click-icon="handleBirthdayShow"
                >
                    <view slot="right-icon"><van-icon name="arrow" /></view>
                </van-field>
            <!-- </van-cell-group>
        </van-form> -->
      </view>
    </view>
    <van-popup  v-model:show="relationShow" round position="bottom" :zIndex="999" :close="handleClose">
      <van-picker :columns="columns" @confirm="handleRelationFinish" @cancel="handleClose" show-toolbar="true" title="请选择关系"/>
    </van-popup>
    <van-popup  v-model:show="birthdayShow" round position="bottom" :zIndex="999" :close="handleClose">
      <van-date-picker v-model="currentDate" title="选择日期" show-toolbar="true" :min-date="minDate" :max-date="maxDate"
        @cancel="handleClose" @confirm="handleBirthdayFinish"
      />
    </van-popup>
    <FooterBtn :title="'保存'" :handle-submit="handleSubmit"></FooterBtn>
</template>

<script lang="ts" setup>
import { ref, reactive, computed } from 'vue';
import { onLoad } from "@dcloudio/uni-app";
import FooterBtn from "./components/footerBtn.vue";
import { customerDrugDetails,customerDrugAdd } from '@/services/api/drugUser';

const drugUserId = ref<string>('')
const relationShow = ref<boolean>(false)
const birthdayShow = ref<boolean>(false)
const form_static = ref(true)
// 表单信息
const form = ref({
  idNo: '',         // 用药人身份证
  mobile: '',       // 用药人手机号
  name: '',         // 用药人真实姓名
  relation:1,       // 与您关系：1=本人、2=子女、3=父母、4=配偶、5=其他
  birthday:['2021', '01', '01'],      // 出生日
  relationName:''   // 关系
})
const columns = [
    '本人',
    '子女',
    '父母',
    '配偶',
    '其他',
]
const minDate = new Date(2020, 0, 1)
const maxDate = new Date(2025, 5, 1)
const currentDate = ref(['2021', '01', '01']);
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
// 错误信息
const errors = {
  name:true,
  idNo:true,
  mobile:true,
}
function handleRelationShow(){
    relationShow.value = true
}
const handleRelationFinish = (event) => {
  const { value, index } = event.detail;
  console.log(value, index);
  
  form.value.relationName = value
  form.value.relation = index + 1
  relationShow.value = false
}
function handleBirthdayShow(){
    birthdayShow.value = true
}
const handleBirthdayFinish = (event)=>{
    const { value, index } = event.detail;
}
async function handleSubmit() {
    console.log('handleSubmit');
    try {
      const param = {
        data:{
          name:form.value.name,
          mobile:form.value.mobile,
          idNo:form.value.idNo,
          relation:form.value.relation,
        }
      }
      console.log(param);
      
		const res = await customerDrugAdd(param)
	} catch (e) {
		uni.showToast({
			title: `保存失败：${e}`,
			icon: 'none',
			mask: true
		})
	}
}
function handleClose(){
    relationShow.value = false
    birthdayShow.value = false
}


onLoad(async (e) => {
    // drugUserId.value = e.id
    // // 查询
    // if(e.id){
    //     customerDrugDetails(drugUserId.value)
    // }
})
</script>
<style scoped lang="scss" >
.drug-user{
    height: 100vh;
    padding: 24rpx;
    background: #F8F8F8;
    box-sizing: border-box;
    .user-card{
        // height: 472rpx;
        background: #FFFFFF;
        border-radius: 16rpx;
        padding: 20px 0;
    }
    .relationInput {
        width: 100%;
        view {
            margin-right: 20rpx;
        }
        input {
            line-height: 80rpx !important;
            height: 80rpx;
        }
  }
}
.footer {
        box-sizing: border-box;
        width: 100%;
        position: fixed;
        bottom: 0;
        height: 180rpx;
        background-color: #FFFFFF;
        padding: 24rpx;
    }

</style>