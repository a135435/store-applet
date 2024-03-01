<template>
    <view class="verify">
        <view class="form">
            <van-field  @change="nameChange" :border="false" :value="form.name" placeholder="请输入姓名" :error-message="errors.rulesName" >
                <view slot="label" class="label" > <text class="requiredIcon" >*</text> 真实姓名</view>
            </van-field>
            <van-field  @input="cardIdChange" :border="false" :value="form.cardId" placeholder="请输入身份证号码" :error-message="errors.rulesCardId" >
                <view slot="label" class="label" > <text class="requiredIcon" >*</text> 身份证号码</view>
            </van-field>
        </view>
        <view class="footerBtn" >
            <buttonGroup title="认证" @cancel="onCancel" @confirm="confirm" />
        </view>
    </view>
</template>

<script lang="ts" setup>
    import { ref , reactive } from 'vue'
    import buttonGroup from "../components/buttonGroup.vue"
    const form = reactive({
        name: '',
        cardId: ''
    })
    interface Errors {
        rulesName: string,
        rulesCardId: string
    }
    const errors:Errors = reactive({
        rulesName: '',
        rulesCardId: ''
    })

    const nameChange = (e:any):void => {
        // 验证纯汉字
        const reg = /^[\u4E00-\u9FA5]{2,5}$/
        form.name = e.detail
        if (reg.test(e.detail)) {
            errors.rulesName = ''
        } else {
            errors.rulesName = '请输入真实姓名'
        }
    }
    const cardIdChange = (e:any):void => {
        // 验证身份证号码
        const reg = /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/
        form.cardId = e.detail
        if (reg.test(e.detail)) {
            errors.rulesCardId = ''
        } else {
            errors.rulesCardId = '请输入正确的身份证号码'
        }
    }

    const onCancel = () => {
        console.log('取消');
    }
    const confirm = () => {
        console.log('认证');
        // 跳转结果页面
        uni.navigateTo({
            url: '/pages/User/verify/result?type=success'
        })
    }
</script>

<style scoped lang="scss" >

.label{
    line-height: 80rpx;
    .requiredIcon{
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
    .footerBtn{
        width: 100%;
        box-sizing: border-box;
        padding: 0rpx 20rpx 20rpx 20rpx;
        position: fixed;
        bottom: 0px;
    }
</style>