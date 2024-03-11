<template>
    <view class="verify">
        <view class="form">
            <van-field  @change="onChange('name', $event)" :border="false" :value="form.name"
                placeholder="输入姓名" :error-message="errors.name">
                <view slot="label" class="label"> <text class="requiredIcon">*</text> 收件人</view>
            </van-field>
            <van-field  :border="false" :value="form.phone" placeholder="输入号码"
                :error-message="errors.phone">
                <view slot="label" class="label"> <text class="requiredIcon">*</text> 手机号码</view>
                <view slot="input" class="phoneInput">
                    <view>+86</view>
                    <input type="text" placeholder="输入号码" v-model="form.phone">
                </view>
            </van-field>
            <van-field  :border="false" :value="form.phone" :error-message="errors.phone">
                <view slot="label" class="label"> <text class="requiredIcon">*</text> 所在地区</view>
                <view slot="right-icon"><van-icon name="arrow" /></view>
                <view slot="input" class="phoneInput">
                    <input type="text" placeholder="省、市、区、街道">
                </view>
            </van-field>
            <van-field class="detailAddress"   :border="false"
                :value="form.detail" type="textarea" :autosize="{minHeight:82}" placeholder="输入地址" :error-message="errors.detail">
                <view slot="label" class="label"> <text class="requiredIcon">*</text> 详细地址</view>
            </van-field>
            <view class="defaultSet" >
                <view>设为默认地址</view>
                <van-switch :checked="form.default" @change="defaultSetFn" size="24px" active-color="#FF4D00" />
            </view>
        </view>

        <view class="footerBtn">
            <buttonGroup title="保存" @cancel="onCancel" @confirm="confirm" />
        </view>
    </view>
</template>

<script lang="ts" setup>
import { ref, reactive } from 'vue'
import buttonGroup from "../components/buttonGroup.vue"
import { onLoad } from '@dcloudio/uni-app';
onLoad((e) => {
    if (e.type=='edit') {
        uni.setNavigationBarTitle({
            title: '编辑收货地址'
        })
        console.log(e.data);
        
    }else{
        uni.setNavigationBarTitle({
            title: '新增收货地址'
        })
    }
})

// 地址信息
const form = reactive({
    name: '',
    phone: '',
    address: '',
    province: '',
    city: '',
    area: '',
    detail: '',
    default: false
})
interface Errors {
    rulesName: string,
    rulesCardId: string
}
// 错误信息
const errors = reactive({
    name: '',
    phone: '',
    address: '',
    province: '',
    city: '',
    area: '',
    detail: '',
})

// 根据传入的key值修改对应的form值
const onChange = (key: string, e) => {
    form[key] = e.detail;
}

const defaultSetFn = (e) => {
    form.default = e.detail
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
    padding: 0rpx 20rpx 20rpx 20rpx;
    position: fixed;
    bottom: 0px;
}</style>