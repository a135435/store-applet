<template>
    <div class="verify">
        <div class="form">
            <van-field  label="收件人" title-width="75px" required :border="false"
                v-model="form.name" :error-message="errors.name" placeholder="输入收件人" >
            </van-field>
            <van-field :border="false" :value="form.mobile" label="手机号码" title-width="75px" required placeholder="输入号码"
                :error-message="errors.mobile"  >
                <template #input class="phoneInput">
                    <div>+86</div>
                    <input type="number" placeholder="输入号码" v-model="form.mobile" @input="mobileBlur" :maxlength="11" >
                </template>
            </van-field>
            <van-field :border="false" label="所在地区" title-width="75px" required  @click-input="showPopupFn" @click-right-icon="showPopupFn" >
                <template #right-icon><van-icon name="arrow" /></template>
                <template #input class="selectAddress" >
                    <input type="text" readonly v-model="region" placeholder="省、市、区、街道">
                </template>
            </van-field>
            <van-field class="detailAddress" :border="false" label="详细地址" required
                title-width="75px" v-model="form.address" type="textarea" :autosize="{ minHeight: 82 }" placeholder="输入地址"
                :error-message="errors.address">
            </van-field>
            <div class="defaultSet" v-if="placeOrder != '1'" >
                <div>设为默认地址</div>
                <van-switch v-model="isDefaultCom" @change="defaultSetFn" size="24px" active-color="#FF4D00" />
            </div>
        </div>

        <div class="footerBtn">
            <buttonGroup title="保存" @cancel="onCancel"  @confirm="confirm" />
        </div>

        <van-popup v-model:show="popupShow" round closeable close-icon="close" position="bottom" @close="popupClose">
            
            <div class="popup-box" id="popup" >
                <van-config-provider :theme-vars="{overlayBackground:'rgba(0, 0, 0, 0.1)'}">
                    <van-overlay :show="isLoading" teleport="#popup" :custom-style="{position:'absolute'}" z-index="999" >
                        <div class="loading-wrapper">
                            <van-loading color="#1677FF" :size="45"/>
                        </div>
                    </van-overlay>
                </van-config-provider>
                <div class="popup-heard">
                    <div class="heard-title">选择所在地区</div>
                    <div class="popup-steps">
                        <van-steps v-if="stepsShow" :steps="steps" :active="steps.length - 1 > 1 ? steps.length - 1 : 1"
                            active-icon="circle" direction="vertical" active-color="#FF4D00" @click-step="clickStep" >
                            <van-step v-for="(item,index) in steps" :key="index" >{{ item.text }}</van-step>
                        </van-steps>
                    </div>
                </div>
                <div class="popup-content">
                    <div class="popup-selectAddress">
                        <div class="selectAddress-title">选择地址</div>
                        <div class="selectAddress-content" v-for="(classPy, index) in addressJson" :key="index">
                            <div class="content-flex">
                                <div class="address-py">{{ classPy.letter }}</div>
                                <div class="address-radio-group">
                                    <div class="address-radio" @click="radioClick(item)"
                                        :class="item.id === activeId ? 'active' : ''"
                                        v-for="(item, index) in classPy.items" :key="index"> {{ item.name }}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="popup-footer">
                    <div class="leftBtn">
                        <van-button color="#F8F8F8" @click="resetFn" round type="default">重置</van-button>
                    </div>
                    <div class="rightBtn">
                        <van-button type="primary" @click="confirmAddress" :disabled="disabled" color="linear-gradient(90deg, #FF8A00 0%, #FF4D00 100%)" round block>确定</van-button>
                    </div>
                </div>
            </div>
        </van-popup>
    </div>
</template>

<script lang="ts" setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import buttonGroup from "./components/buttonGroup.vue"
import { AddressTypeEnum } from '../../Pages/AddressList/type'
import { isEmpty , isNullOrUnDef } from '@/utils/isUtils'
import { addAddress, editAddress, addressData } from '@/services/api/address';
import userClassPinyin from './hooks/classPY';
import type { PageNums , PageType } from "../../types";
import { StorePageEnum } from "@/enums/storeGoods";
import { useMessages } from "@/hooks/useMessage";
const message = useMessages();

interface Props{
    pageParams:{
        type:AddressTypeEnum,
        data:any,
        confirmParams:any
    }
}
const props = withDefaults(defineProps<Props>(), {})
const type = ref('')    // 新增or编辑
const placeOrder = ref(null) // 是否代下单

const emits = defineEmits<{
	'closePopup': [],
    'jumpBack': [],
    'changeParams': [PageNums, any],
    'update:curPage': [any],
    'changeTitle':[PageType,string]
}>()

onMounted(()=>{
    type.value = props.pageParams.type
    if (props.pageParams.type == AddressTypeEnum.edit) {
        emits('changeTitle' , 'EditAddress' , '编辑收货地址' )
        const data = props.pageParams.data
        delete data.createTime
        delete data.updateTime
        Object.assign(form, data)
    } else {
        emits('changeTitle' , 'EditAddress' , '新增收货地址' )
    }
    getAddressData("0",1)
    
})

const textMap: string[] = ['选择省份', '选择城市', '选择区县', '选择街道']

const mobileBlur = (e: any) => {
    if (isEmpty(form.mobile)) {
        errors.mobile = '手机号码不能为空'
    } else if (!/^1[3456789]\d{9}$/.test(form.mobile)) {
        errors.mobile = '手机号码格式不正确'
    } else {
        errors.mobile = ''
    }
}


// 进入页面获取省级地址数据
// onShow(() => {
//     getAddressData("0",1)
// })

// 地址信息
const form = reactive({
    "name": "",
    "mobile": "",
    "companyId": "",
    "company": "",
    "provinceId": "",
    "province": "",
    "cityId": "",
    "cityName": "",
    "areaId": "",
    "area": "",
    "townId": "",
    "town": "",
    "address": "",
    "isDefault": 1,
    "id": ""
})


const addressChangeFn = (e) => {
    form.address = e.detail
}

const region = computed(() => {
    return form.province + form.cityName + form.area + form.town
})

const isLoading = ref<boolean>(false)
// 获取级联数据
const addressJson = ref([])
// 获取地址数据
const getAddressData = (code:string,cateType:number) => {
    isLoading.value = true
    addressJson.value = []
    addressData({ code , cateType }).then((res) => {
        if(!isNullOrUnDef(res)){
            addressJson.value = userClassPinyin(res)
        }
    }).catch((err) => {
        message.createMessageError('获取级联地址失败'+err)
        
    }).finally(()=>{
        isLoading.value = false
    })
}
const stepsShow = ref(true)
const disabled = ref(true)

const activeId = ref("0")
// 级联地址点击事件
const radioClick = (item) => {  
    activeId.value = item.id
    
    switch (steps.value.length) {
        case 1:
            changeSteps(1, textMap[1], item)
            getAddressData(item.code,item.cateType + 1)
            break;
        case 2:
            changeSteps(2, textMap[2], item)
            getAddressData(item.code,item.cateType + 1)
            break;
        case 3:
            changeSteps(3, textMap[3], item)
            getAddressData(item.code,item.cateType + 1)
            break;
        case 4:
            stepsShow.value = false
            steps.value[3].text = item.name
            steps.value[3].code = item.code
            setTimeout(() => {
                stepsShow.value = true
            }, 2);
            break;
        default:
            break;
    }
    disabled.value = !!!steps.value[2]?.code
}

// 修改步骤条并且获取地址数据
const changeSteps = (num: number, text: string, item) => {
    stepsShow.value = false
    steps.value[num - 1].text = item.name
    steps.value[num - 1].code = item.code
    steps.value.push({
        text,
        code: ''
    })
    setTimeout(() => {
        stepsShow.value = true
    }, 2);
}

// 重置
const resetFn = () => {
    steps.value = [
        {
            text: textMap[0],
            code: ''
        },
    ]
    getAddressData("0",1)
}
// 确定地址
const confirmAddress = () => {
    
    const addressInfo = [{
        text: 'province',
        code: 'provinceId'
    }, {
        text: 'cityName',
        code: 'cityId'
    }, {
        text: 'area',
        code: 'areaId'
    }, {
        text: 'town',
        code: 'townId'
    }]
    // 先清空form中的地址信息
    addressInfo.forEach(element => {
        form[element.text] = ''
        form[element.code] = ''
    });
    // 根据步骤条的值修改form中的地址信息
    for (let i = 0; i < steps.value.length; i++) {
        if (steps.value[i].code == '') continue
        form[addressInfo[i].text] = steps.value[i].text
        form[addressInfo[i].code] = steps.value[i].code
    }
    popupClose()
}

// 根据传入的key值修改对应的form值
const onChange = (key: string, e) => {
    form[key] = e.detail;
}

const defaultSetFn = (e) => {
    form.isDefault = e ? 1 : 0;
}

const isDefaultCom = ref(form.isDefault === 1);
watch(()=>form.isDefault,(newV)=>{
    isDefaultCom.value = newV==1
},{immediate:true})
const popupShow = ref(false)
// 显示popup
const showPopupFn = () => {
    
    popupShow.value = true
}
// 关闭popup
const popupClose = () => {
    popupShow.value = false
}
// 地址步骤条数据
const steps = ref([
    {
        text: textMap[0],
        code: ''
    },
])


// 点击步骤条
const clickStep = (e) => {
    activeId.value = "0"
    // 重新选择当前步骤的地址
    steps.value = steps.value.slice(0, e)
    steps.value.push({
        text: textMap[e] || '选择街道',
        code: ''
    });
    const code = e == "0" ? "0" : steps.value[e - 1].code
    getAddressData(code,e+1)

}

interface Errors {
    rulesName: string,
    rulesCardId: string
}
// 错误信息
const errors = reactive({
    name: '',
    mobile: '',
    address: '',
    province: '',
    city: '',
    area: '',
})
// 取消
const onCancel = () => {
    // navigateBack()
    emits('jumpBack')
}
// 保存
const confirm = () => {
    // 判断必须条件
    if (isEmpty(form.name) || isEmpty(form.mobile) || isEmpty(form.province) || isEmpty(form.address) ) {
        // uni.showToast({
        //     title: '请填写完整信息',
        //     icon: 'none',
        // })
        message.createMessageWarning('请填写完整信息')
        return
    }
    if (type.value != AddressTypeEnum.edit) {
        // const addAddressApi = placeOrder.value == '1' ? addPlaceOrderAddress : addAddress
        const data = Object.assign({customerId:''}, form)
        addAddress(data).then((res) => {
            if (type.value == AddressTypeEnum.orderAdd) {
                // uni.$emit('getAddress', res)
                // navigateBack()
                delete( res.createTime)
                props.pageParams.confirmParams.orderInfo.customerAddressDTO = res
                emits('changeParams',StorePageEnum.CONFIRMORDER,props.pageParams.confirmParams )
                emits('jumpBack')
            } else {
                // navigateBack()
                emits('jumpBack')
            }
        }).catch((err) => {
            // uni.showToast({
            //     title: err.data.message,
            //     icon: 'none',
            // })
            message.createMessageError(err)
        })
    } else {
        // const editAddressApi = placeOrder.value == '1' ? editPlaceOrderAddress : editAddress
        editAddress(form).then((res) => {
            emits('jumpBack')
        }).catch((err) => {
            // uni.showToast({
            //     title: err.data.message,
            //     icon: 'none',
            // })
            message.createMessageError(err)

        })
    }
}
</script>

<style scoped lang="less" >
:deep(.van-field__body){
    height: 40px;
    background: #F8F8F8;
    padding: 10px;
    box-sizing: border-box;
    input{
        border: none;
        background-color: #f8f8f8;
        width: 100%;
    }
}
.verify {
    padding-left: 10px;
    // background: #f8f8f8;
    .form {
        .selectAddress {
            z-index: -1;
            width: 100%;
        }
    }

    // popup样式
    .popup-box {
        padding: 10px;
        box-sizing: border-box;
        height: 504px;
        position: relative;
        .loading-wrapper{
            height:100%;
            width:100%;
            display: flex;
            justify-content: center;
            align-items: center;
        }
        .popup-heard {
            .heard-title {
                height: 30px;
                line-height: 30px;
                text-align: center;
                font-weight: 600;
                font-size: 16px;
                padding-bottom: 10px;
            }

            .popup-steps {
                border-bottom: 1px solid #EEEEEE;
                padding-bottom: 10px;
                min-height: 50px;

                ::v-deep .van-step--vertical:after {
                    border-bottom-width: 0px; // 清除vant组件的下边框
                }

                ::v-deep .van-step__title {
                    color: black !important;

                    &::after {
                        content: "";
                        display: block;
                        width: 10px;
                        height: 10px;
                        background: url("@/assets/image/address/rightArrow.png") no-repeat center center;
                        background-size: 150% 150%;
                        position: absolute;
                        right: 10px;
                        top: calc(50% - 5px);
                    }
                }
            }
        }

        .popup-content {
            padding-bottom: 70px;
            // // overflow: auto;
            .popup-selectAddress {
                .selectAddress-title {
                    padding: 10px 0px;
                    font-weight: 600;
                    font-size: 14px;
                    color: #333333;
                    line-height: 16.5px;
                }

                .selectAddress-content {
                    // border: 1px solid black;
                    font-size: 14px;

                    .content-flex {
                        display: flex;

                        .address-py {
                            width: 25px;
                            text-align: center;
                            line-height: 35px;
                            // font-size: 12px;
                            color: #666666;
                        }

                        .address-radio-group {
                            width: 100%;
                            .address-radio {
                                line-height: 35px;
                                // border: 1px solid red;
                                &:hover {
                                    background: #f8f8f8;
                                }
                            }

                            .active {
                                color: #FF4D00;
                            }
                        }
                    }
                }
            }
        }

        .popup-footer {
            display: flex;
            justify-content: space-between;
            padding-top: 10px;
            height: 60px;
            background: #ffffff;
            position: fixed;
            bottom: 0px;
            width: calc(100% - 20px);

            .leftBtn,
            .rightBtn {
                width: 48%;
            }

            .leftBtn {
                ::v-deep button {
                    width: 100%;
                    color: #000 !important;
                }
            }
        }
    }

    .phoneInput {
        display: flex;
        align-items: center;

        div {
            margin-right: 10px;
        }

        input {
            line-height: 40px !important;
            height: 40px;
            
        }
    }

    .detailAddress {
        :deep(.van-field__body)  {
            height: 100px;
            background: #F8F8F8;
            padding: 10px;
        }
    }

    .defaultSet {
        font-size: 14px;
        display: flex;
        justify-content: space-between;
        padding: 10px;
    }
}

.label {
    line-height: 40px;

    .requiredIcon {
        color: var(--primary-color);
    }
}

::v-deep .van-field__body--text {
    height: 40px;
    background: #F8F8F8;
    padding: 10px;
    box-sizing: border-box;
}

::v-deep .van-field__label {
    line-height: 40px !important;
}

.footerBtn {
    width: 100%;
    box-sizing: border-box;
    padding: 0px 0px 10px 0px;
    position: fixed;
    bottom: 0px;
    left: 0px;
}</style>