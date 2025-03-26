<template>
    <view>
        <van-popup 
            :show="props.show"
            round 
            :close-on-click-overlay="false"
        >
        <view style="width:80vw" >
            <van-form  ref='validatorRef' style="padding-top:10px;">
            <van-cell-group inset>
                <van-field
                    :value="info.mobile"
                    type="tel"
                    name="validator"
                    clearable
                    required
                    label="手机号"
                    placeholder="请输入手机号"
                    :error-message="errors.mobile"
                    @change="inputChange('mobile',$event)"
                />
                <van-field 
                    :value="info.sms"
                    type="number"  
                    name="smsvalidator"
                    clearable
                    placeholder="请输入验证码"
                    :disabled='isLoadingRef'
                    required
                    @change="inputChange('sms',$event)"
                    :error-message="errors.sms"
                >
                    <template #button>
                        <a 
                            :style="{
                                color:disabled?'#969799':'#1677ff',
                                'pointerEvents':disabled?'none':'all',
                            }"
                            @click="getSms" 
                        >
                            {{smsText}}
                        </a>
                    </template>
                </van-field>
                <!-- <van-field
                    v-model="sms"
                    center
                    name="smsvalidator"
                    clearable
                    label="验证码"
                    placeholder="请输入验证码"
                    :rules="[{required: true, message: '请填写验证码' }]"
                >
                    <template #button>
                        <a 
                            :style="{
                                color:disabled?'#969799':'#1677ff',
                                'pointerEvents':disabled?'none':'all',
                            }"
                            @click="getSms" 
                        >
                            {{smsText}}
                        </a>
                    </template>
                </van-field> -->
                </van-cell-group>
                <view style="margin: 16px;">
                    <van-button round block type="primary" @click="onSubmit"  :loading="isLoadingRef">
                     确定
                    </van-button>
                </view>
            </van-form>
        </view>
            
        </van-popup>
    </view>
</template>
<script setup lang="ts">
import { ref ,watch, reactive  } from 'vue';
import {useMessages} from "@/hooks/S/useMessage"
import { sendSms,savePhone } from '@/services/api/S/stream';
import { useUserStore } from '@/stores/S/user';

const {createMessageError,createMessageSuccess} = useMessages()
const disabled = ref(false)
const validatorRef=ref()
const isLoadingRef = ref(false)
const smsText = ref("获取验证码")
const countDown = ref(59);
const userStore = useUserStore()
const validator = (val) => /^1[123456789]\d{9}$/.test(val);
type JPopupMobileProps = {
    show: boolean,
    isCanClose:boolean,
}
const props = withDefaults(
    defineProps<JPopupMobileProps>(),
    {
        show: false,
        isCanClose:false,
    }
)
const emits = defineEmits<{
    (e:'update:show',value:boolean):void
}>()

function closePopup(){
    emits('update:show',false)
}

function startCountdown (){  
    let timerId = null;
    timerId = setInterval(() => {  
        if (countDown.value > 0) {  
            countDown.value--;  
        } else {  
            clearInterval(timerId);
        }  
    }, 1000); 
}
    watch(() => countDown.value, (newVal) => {  
        smsText.value = "重新获取"+'(' + countDown.value + '秒)'
    if(newVal === 0){
        smsText.value = "重新获取"
    }
});
let timer
async function getSms(){
    const isMobile = validationRules.mobile.test(info.mobile)
    errors.mobile = isMobile ? '' : '手机号格式错误'
    
    if(!isMobile){
        console.log('手机号格式错误');
        return
    } else {  
        if(timer){
            clearTimeout(timer)
        }
        try{
            disabled.value = true
            countDown.value = 59
            startCountdown()
            const mobile = info.mobile
            await sendSms(mobile,'attendClassPhoneVerify',userStore.userInfo.dealerId as string)
        }
        catch(e){
            createMessageError(e)
        }
        finally{
            timer = setTimeout(() => {  
               disabled.value = false
            }, 59000);
        } 
      } 
}

// 输入框校验
const validationRules = {
    /** 手机号 */
	mobile: /^1[3456789]\d{9}$/,
    /** 验证码(非空就行) */
    sms: /.+/,
};
const inputChange = (key: string | number, e: { detail: any }) => {
	console.log(key,'+++++');
    
    info[key] = e.detail;
    // 存在空格再次赋值清空格触发视图更新
    if (e.detail.indexOf(" ") != -1) info[key] = e.detail.replace(/\s+/g, "");
	
	// 校验各信息是否有无
	if (validationRules[key]) {
        console.log(validationRules[key],'+++++');
        
        if(key == 'mobile'){
            errors.mobile = validationRules[key].test(info[key]) ? '' : '手机号格式错误'
        }else{
            errors.sms = validationRules[key].test(info[key]) ? '' : '验证码格式错误'
        }
	}
};


const info = reactive({
    mobile: '',
    sms: ''
})

// 错误信息
const errors = reactive({
    mobile: '',
    sms: '',
})

// 重新校验所有信息
const validateAll = () => {
    return validationRules['mobile'].test(info.mobile) && validationRules['sms'].test(info.sms)
};

async function onSubmit(){
    const isValidate = validateAll()
    
    if(!isValidate){
        uni.showToast({
            title: '请填写正确信息',
            icon: 'none',
            mask: true,
        })
        return
    }
    const params={
        mobile:info.mobile,
        code:info.sms,
        dealerId:userStore.userInfo.dealerId
    }
    try{
        isLoadingRef.value = true
        await savePhone(params)
        const _userinfoCache = userStore.userInfo
        _userinfoCache.mobile = info.mobile
        userStore.setUserInfo(_userinfoCache)
        createMessageSuccess('会员手机号保存成功!')
        closePopup()
    }
    catch(e){
        createMessageError(e)
    }
    finally{
        isLoadingRef.value = false
    }
} 
</script>
