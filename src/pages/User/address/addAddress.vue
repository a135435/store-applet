<template>
    <view class="verify">
        <view class="form">
            <van-field @change="onChange('name', $event)" label="收件人" title-width="150rpx" required :border="false"
                :value="form.name" :error-message="errors.name">
                <input type="text" slot="input" v-model="form.name" placeholder="输入姓名">
            </van-field>
            <van-field :border="false" :value="form.mobile" label="手机号码" title-width="150rpx" required placeholder="输入号码"
                :error-message="errors.mobile">
                <view slot="input" class="phoneInput">
                    <view>+86</view>
                    <input type="text" placeholder="输入号码" v-model="form.mobile">
                </view>
            </van-field>
            <van-field :border="false" label="所在地区" title-width="150rpx" required @click-input="showPopupFn">
                <view slot="right-icon"><van-icon name="arrow" /></view>
                <view slot="input" class="selectAddress">
                    <input type="text" disabled="false"  placeholder="省、市、区、街道">
                </view>
            </van-field>
            <van-field class="detailAddress" :border="false" label="详细地址" required title-width="150rpx"
                :value="form.address" type="textarea" :autosize="{ minHeight: 82 }" placeholder="输入地址"
                :error-message="errors.address">
            </van-field>
            <view class="defaultSet">
                <view>设为默认地址</view>
                <van-switch :checked="form.isDefault===1" @change="defaultSetFn" size="24px" active-color="#FF4D00" />
            </view>
        </view>

        <view class="footerBtn">
            <buttonGroup title="保存" @cancel="onCancel" @confirm="confirm" />
        </view>

        <van-popup :show="popupShow" round closeable close-icon="close" position="bottom" @close="popupClose">
            <view class="popup-box">
                <view class="popup-heard">
                    <view class="heard-title" >选择所在地区</view>
                    <view class="popup-steps">
                        <van-steps :steps="steps" :active="steps.length - 1 > 1 ? steps.length - 1 : 1" active-icon="circle"
                            direction="vertical" active-color="#FF4D00" @click-step="clickStep" />
                    </view>
                </view>
                <view class="popup-content">
                    <view class="popup-selectAddress">
                        <view class="selectAddress-title">选择地址</view>
                        <!-- <view class="selectAddress-content" v-for="(item, index) in cnToSpell(addressJson)" :key="index">
                            {{ item.letter }}
                        </view> -->
                    </view>
                </view>
                <view class="popup-footer">
                    <view class="leftBtn">
                        <van-button color="#F8F8F8" round type="default">重置</van-button>
                    </view>
                    <view class="rightBtn">
                        <van-button type="primary" round block>确定</van-button>
                    </view>
                </view>
            </view>
        </van-popup>
    </view>
</template>

<script lang="ts" setup>
import { ref, reactive } from 'vue'
import buttonGroup from "../components/buttonGroup.vue"
import { onLoad } from '@dcloudio/uni-app';
import { cnToSpell } from '../hooks'
import { AddressTypeEnum } from '../userTypeEnum';
import { addAddress , editAddress } from '@/services/api/user'

onLoad((e) => {
    Object.assign(form, JSON.parse(e.data))
    if (e.type == AddressTypeEnum.edit) {
        uni.setNavigationBarTitle({
            title: '编辑收货地址'
        })
    } else {
        uni.setNavigationBarTitle({
            title: '新增收货地址'
        })
    }
})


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
    "town": "dolor",
    "address": "",
    "customerId": "",
    "isDefault": 1,
    "id": ""
})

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

// 根据传入的key值修改对应的form值
const onChange = (key: string, e) => {
    form[key] = e.detail;
}

const defaultSetFn = (e) => {
    form.isDefault = e.detail
}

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
const steps = reactive([
    {
        text: '选择省份',
    },
    {
        text: '选择城市',
    }
])
const ansAddress = reactive({
    province: {
        code: '',
        name: ''
    },
    city: {
        code: '',
        name: ''
    },
    area: {
        code: '',
        name: ''
    },
    town: {
        code: '',
        name: ''
    }
})
// 点击步骤条
const clickStep = (e) => {
    console.log(e.detail);
}

const onCancel = () => {
    console.log('取消');
}
const confirm = () => {
    console.log('认证');
}
</script>

<style scoped lang="scss" >
.verify {
    padding-left: 20rpx;

    // popup样式
    .popup-box {
        padding: 20rpx ;
        box-sizing: border-box;
        height: 1008rpx;
        position: relative;
        .popup-heard {
            .heard-title{
                height: 60rpx;
                line-height: 60rpx;
                text-align: center;
                font-weight: 600;
                font-size: 32rpx;
                padding-bottom: 20rpx;
            }
            .popup-steps {
                border-bottom: 1px solid #EEEEEE;
                padding-bottom: 20rpx;
                min-height: 100rpx;

                ::v-deep .van-step--vertical:after {
                    border-bottom-width: 0rpx; // 清除vant组件的下边框
                }

                ::v-deep .van-step__title {
                    color: black !important;

                    &::after {
                        content: "";
                        display: block;
                        width: 20rpx;
                        height: 20rpx;
                        background: url("@/static/images/user/rightArrow.png") no-repeat center center;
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
        }

        .popup-footer {
            display: flex;
            justify-content: space-between;
            padding-top: 20rpx;
            height: 120rpx;
            background: #ffffff;
            position: fixed;
            bottom: 0rpx;
            width: calc(100% - 40rpx);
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

        view {
            margin-right: 20rpx;
        }

        input {
            line-height: 80rpx !important;
            height: 80rpx;
        }
    }

    .detailAddress {
        ::v-deep .van-field__body--textarea {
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
        color: #FF4D00;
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
    padding: 0rpx 0rpx 20rpx 0rpx;
    position: fixed;
    bottom: 0px;
    left: 0rpx;
}</style>