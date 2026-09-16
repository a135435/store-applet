<!--
 * @module components/store/StorePopup/pages/EditAddress
 * @description EditAddress 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * EditAddress 功能组件
 -->
<template>
    <view class="verify">
        <JLoadingWrapper :show="saveLoading" :retry-tip="retryTip">
            <view class="form">
                <van-field label="收件人" title-width="75px" required :border="false" :value="form.name"
                    @change="onChange('name', $event)" :error-message="errors.name" placeholder="输入收件人">
                </van-field>
                <!-- <van-field :border="false" :value="form.mobile" label="手机号码" title-width="150rpx" required
                placeholder="输入号码" :error-message="errors.mobile">
                <template #input>
                    <view class="phoneInput">
                        <view>+86</view>
                        <input type="number" placeholder="输入号码" v-model="form.mobile" @input="mobileBlur"
                            :maxlength="11">
                    </view>
                </template>
</van-field> -->
                <van-field :border="false" :value="form.mobile" label="手机号码" title-width="150rpx" required
                    placeholder="输入号码" :error-message="errors.mobile">
                    <view slot="input" class="phoneInput">
                        <view>+86</view>
                        <input type="number" placeholder="输入号码" v-model="form.mobile" @input="mobileBlur" maxlength="11">
                    </view>
                </van-field>
                <!-- <van-field :border="false" label="所在地区" title-width="150rpx" required @click-input="showPopupFn"
                @click-right-icon="showPopupFn">
                <template #right-icon><van-icon name="arrow" /></template>
                <template #input class="selectAddress">
                    <input type="text" readonly v-model="region" placeholder="省、市、区、街道">
                </template>
            </van-field> -->
                <van-field :border="false" label="所在地区" title-width="150rpx" required @click-input="showPopupFn"
                    @click-icon="showPopupFn">
                    <view slot="right-icon"><van-icon name="arrow" /></view>
                    <view slot="input" class="selectAddress">
                        <input type="text" disabled="false" v-model="region" placeholder="省、市、区、街道">
                    </view>
                </van-field>
                <van-field class="detailAddress" :border="false" label="详细地址" required title-width="75px"
                    :value="form.address" @change="onChange('address', $event)" type="textarea"
                    :autosize="{ minHeight: 82 }" placeholder="输入地址" :error-message="errors.address">
                </van-field>
                <view class="defaultSet" v-if="placeOrder != '1'">
                    <view>设为默认地址</view>
                    <van-switch :checked="form.isDefault === 1" @change="defaultSetFn" size="24px"
                        active-color="#4DA4FF" />
                </view>
            </view>
        </JLoadingWrapper>

        <!-- 保存按钮保持在 JLoadingWrapper 外层：
             JLoadingWrapper 内容容器带 overflow: auto，fixed 按钮包进去后
             会被滚动容器裁剪导致不显示，故恢复为 .verify 直接子级 -->
        <view class="footerBtn">
            <buttonGroup title="保存" @cancel="onCancel" @confirm="confirm" />
        </view>

        <van-popup v-model:show="popupShow" round closeable close-icon="close" position="bottom" @close="popupClose">
            <view class="popup-box" id="popup">
                <van-config-provider :theme-vars="{ overlayBackground: 'rgba(0, 0, 0, 0.1)' }">
                    <van-overlay :show="isLoading" teleport="#popup" :custom-style="{ position: 'absolute' }"
                        z-index="999">
                        <view class="loading-wrapper">
                            <van-loading color="#1677FF" :size="45" />
                        </view>
                    </van-overlay>
                </van-config-provider>
                <view class="popup-heard">
                    <view class="heard-title">选择所在地区</view>
                    <view class="popup-steps">
                        <van-steps v-if="stepsShow" :steps="steps" :active="steps.length - 1 > 1 ? steps.length - 1 : 1"
                            active-icon="circle" direction="vertical" active-color="#FF4D00" @click-step="clickStep">
                            <van-step v-for="(item, index) in steps" :key="index">{{ item.text }}</van-step>
                        </van-steps>
                    </view>
                </view>
                <view class="popup-content">
                    <view class="popup-selectAddress">
                        <view class="selectAddress-title">选择地址</view>
                        <view class="selectAddress-content" v-for="(classPy, index) in addressJson" :key="index">
                            <view class="content-flex">
                                <view class="address-py">{{ classPy.letter }}</view>
                                <view class="address-radio-group">
                                    <view class="address-radio" @click="radioClick(item)"
                                        :class="item.id === activeId ? 'active' : ''"
                                        v-for="(item, index) in classPy.items" :key="index"> {{ item.name }}
                                    </view>
                                </view>
                            </view>
                        </view>
                    </view>
                </view>
                <view class="popup-footer">
                    <van-button style="width: 48%;" @click="resetFn" round type="default" block>重置</van-button>
                    <van-button type="primary" style="width: 48%;" @click="confirmAddress" :disabled="disabled"
                        color="linear-gradient(90deg, #FF8A00 0%, #FF4D00 100%)" round block>确定</van-button>
                </view>
            </view>
        </van-popup>
    </view>
</template>

<script lang="ts" setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import buttonGroup from "./components/buttonGroup.vue"
import { AddressTypeEnum } from '../AddressList/type'
import { isEmpty, isNullOrUnDef } from '@/utils/isUtils'
import { addAddress, editAddress, addressData } from '@/services/api/S/address';
import userClassPinyin from './hooks/classPY';
import type { PageNums, PageType } from "../../types";
import { StorePageEnum } from "@/enum/goodsTypeEnum";
import JLoadingWrapper from "@/components/JLoadingWrapper/index.vue"
import { retryCountdownState } from "@/utils/retryCountdown";
import { retryOn429, RETRY_COUNTDOWN_SECONDS } from "@/utils/retryOn429";

interface Props {
    pageParams: {
        type: AddressTypeEnum,
        data: any,
        confirmParams: any
    }
}
const props = withDefaults(defineProps<Props>(), {})
const type = ref('')    // 新增or编辑
const placeOrder = ref(null) // 是否代下单
/** 保存地址请求中 */
const saveLoading = ref(false)
/** 429 限流重试中（visible=true）时，把文案与剩余秒数传给 JLoadingWrapper 展示 */
const retryTip = computed(() => {
    if (!retryCountdownState.visible) return null;
    return {
        title: retryCountdownState.title,
        remainSeconds: retryCountdownState.remainSeconds,
    }
})

const emits = defineEmits<{
    'closePopup': [],
    'jumpBack': [],
    'changeParams': [PageNums, any],
    'update:curPage': [any],
    'changeTitle': [PageType, string]
}>()

onMounted(() => {
    type.value = props.pageParams.type
    if (props.pageParams.type == AddressTypeEnum.edit) {
        emits('changeTitle', 'EditAddress', '编辑收货地址')
        const data = props.pageParams.data
        delete data.createTime
        delete data.updateTime
        Object.assign(form, data)
    } else {
        emits('changeTitle', 'EditAddress', '新增收货地址')
    }
    getAddressData("0", 1)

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


const region = computed(() => {
    return form.province + form.cityName + form.area + form.town
})

const isLoading = ref<boolean>(false)
// 获取级联数据
const addressJson = ref([])
// 获取地址数据
const getAddressData = (code: string, cateType: number) => {
    isLoading.value = true
    addressJson.value = []
    addressData({ code, cateType }).then((res) => {
        if (!isNullOrUnDef(res)) {
            addressJson.value = userClassPinyin(res)
        }
    }).catch((err) => {
        uni.showToast({
            title: '获取级联地址失败',
            icon: 'none'
        })

    }).finally(() => {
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
            getAddressData(item.code, item.cateType + 1)
            break;
        case 2:
            changeSteps(2, textMap[2], item)
            getAddressData(item.code, item.cateType + 1)
            break;
        case 3:
            changeSteps(3, textMap[3], item)
            getAddressData(item.code, item.cateType + 1)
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
    getAddressData("0", 1)
    // 重置后需禁用确定按钮，直到重新选满3级（区县）
    disabled.value = true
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
    form.isDefault = e.detail ? 1 : 0;
}

const isDefaultCom = ref(form.isDefault === 1);
watch(() => form.isDefault, (newV) => {
    isDefaultCom.value = newV == 1
}, { immediate: true })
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
    steps.value = steps.value.slice(0, e.detail)
    steps.value.push({
        text: textMap[e.detail] || '选择街道',
        code: ''
    });
    const code = e.detail == "0" ? "0" : steps.value[e.detail - 1].code
    getAddressData(code, e.detail + 1)
    // 重新选择后，需重新校验是否已选满3级（区县），未选满则禁用确定按钮
    disabled.value = !!!steps.value[2]?.code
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
const confirm = async () => {
    // 判断必须条件
    if (isEmpty(form.name) || isEmpty(form.mobile) || isEmpty(form.province) || isEmpty(form.address)) {
        uni.showToast({
            title: '请填写完整信息',
            icon: 'none',
        })
        return
    }
    if(saveLoading.value) return
    saveLoading.value = true
    try {
        if (type.value != AddressTypeEnum.edit) {
            const data = Object.assign({ customerId: '' }, form)
            const res = await retryOn429(() => addAddress(data), {
                countdownSeconds: RETRY_COUNTDOWN_SECONDS,
            })
            if (type.value == AddressTypeEnum.orderAdd) {
                delete (res.createTime)
                props.pageParams.confirmParams.orderInfo.customerAddressDTO = res
                emits('changeParams', StorePageEnum.CONFIRMORDER, props.pageParams.confirmParams)
            }
        } else {
            await retryOn429(() => editAddress(form), {
                countdownSeconds: RETRY_COUNTDOWN_SECONDS,
            })
        }
        emits('jumpBack')
    } catch (err) {
        uni.showToast({
            title: err.data?.message || '保存失败',
            icon: 'none',
        })
    } finally {
        saveLoading.value = false
    }
}
</script>

<style scoped lang="scss">
:deep(.van-field__body) {
    height: 80rpx;
    background: #F8F8F8;
    padding: 20rpx;
    box-sizing: border-box;

    input {
        border: none;
        background-color: #f8f8f8;
        width: 100%;
    }
}

.verify {
    padding-left: 20rpx;

    .form {
        .selectAddress {
            // z-index: -1;
            width: 100%;
        }
    }

    // popup样式
    .popup-box {
        padding: 20rpx;
        box-sizing: border-box;
        height: 1008rpx;
        position: relative;

        .loading-wrapper {
            height: 100%;
            width: 100%;
            display: flex;
            justify-content: center;
            align-items: center;
        }

        .popup-heard {
            .heard-title {
                height: 60rpx;
                line-height: 60rpx;
                text-align: center;
                font-weight: 600;
                font-size: 32rpx;
                padding-bottom: 20rpx;
            }

            .popup-steps {
                border-bottom: 2rpx solid #EEEEEE;
                padding-bottom: 20rpx;
                min-height: 100rpx;

                ::v-deep .van-step--vertical:after {
                    border-bottom-width: 0px; // 清除vant组件的下边框
                }

                ::v-deep .van-step__title {
                    color: black !important;

                    &::after {
                        content: "";
                        display: block;
                        width: 20rpx;
                        height: 20rpx;
                        background: url("@/static/images/cart/address/rightArrow.png") no-repeat center center;
                        background-size: 150% 150%;
                        position: absolute;
                        right: 20rpx;
                        top: calc(50% - 10rpx);
                    }
                }
            }
        }

        .popup-content {
            padding-bottom: 140rpx;

            // // overflow: auto;
            .popup-selectAddress {
                .selectAddress-title {
                    padding: 20rpx 0px;
                    font-weight: 600;
                    font-size: 28rpx;
                    color: #333333;
                    line-height: 33rpx;
                }

                .selectAddress-content {
                    font-size: 28rpx;

                    .content-flex {
                        display: flex;

                        .address-py {
                            width: 50rpx;
                            text-align: center;
                            line-height: 70rpx;
                            // font-size: 12px;
                            color: #666666;
                        }

                        .address-radio-group {
                            width: 100%;

                            .address-radio {
                                line-height: 70rpx;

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
            padding-top: 20rpx;
            height: 120rpx;
            background: #ffffff;
            position: fixed;
            bottom: 0px;
            width: calc(100% - 40rpx);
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
        :deep(.van-field__body) {
            height: 200rpx;
            background: #F8F8F8;
            padding: 20rpx;
        }
    }

    .defaultSet {
        font-size: 28rpx;
        display: flex;
        justify-content: space-between;
        padding: 20rpx;
    }
}

.label {
    line-height: 80rpx;

    .requiredIcon {
        color: var(--primary-color);
    }
}

::v-deep .van-field__body--text {
    height: 80rpx;
    background: #F8F8F8;
    padding: 20rpx;
    box-sizing: border-box;
}

::v-deep .van-field__label {
    line-height: 80rpx !important;
}

.footerBtn {
    width: 100%;
    box-sizing: border-box;
    padding: 0px 0px 68rpx;
    position: fixed;
    bottom: 0px;
    left: 0px;
}
</style>
