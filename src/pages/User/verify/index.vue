<template>
    <view class="verify">
        <view class="form">
            <van-field  @change="nameChange" label="真实姓名" required :border="false" :value="form.name" placeholder="请输入姓名" :error-message="errors.rulesName" >
            </van-field>
            <van-field  @input="cardIdChange" label="身份证号码" required :border="false" :value="form.cardId" placeholder="请输入身份证号码" :error-message="errors.rulesCardId" >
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

.verify{
    padding-left: 20rpx;
    box-sizing: border-box;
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
        padding: 0rpx 20rpx 0rpx 0rpx;
        position: fixed;
        bottom: 0px;
        left: 0rpx;

    }
}
    
</style>