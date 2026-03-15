<template>
    <view class="complaint-page">
        <view class="label" style="font-size: 24rpx;margin-bottom: 24rpx;">此投诉为本小程序自有投诉渠道，非微信官方投诉渠道</view>
        <!-- 联系方式 -->
        <view class="form-item">
            <view class="label">联系方式：</view>
            <input type="text" :value="form.contactInfo" @input="onChange('contactInfo', $event)"
                placeholder="请留下您的联系方式，方便与您反馈内容。" class="input-field" :maxlength="40" />
        </view>

        <!-- 建议内容 -->
        <view class="form-item">
            <view class="label">建议内容：</view>
            <textarea :value="form.suggestionContent" @input="onChange('suggestionContent', $event)"
                placeholder="请输入您对我们产品的建议，我们将做的更好。" class="textarea-field" :maxlength="300"></textarea>
        </view>
        <view class="footer">
            <!-- 提交按钮 -->
            <van-button type="primary" round block :loading="isLoading" @click="submitForm">提交</van-button>
        </view>


    </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useMessages } from "@/hooks/S/useMessage"
import { addComplaint } from "@/services/api/system";
import { navigateBack, navigateTo } from '@/routes/utils/navigateUtils';
import { RouteName } from '@/routes/enums/routeNameEnum';
const { createMessageError, createMessageSuccess, createMessageWarning } = useMessages()
const isLoading = ref(false);
// 表单数据
const form = ref({
    contactInfo: '',
    suggestionContent: '',
});

// 错误信息
const errors = reactive({
    contactInfo: '请输入您的联系方式',
    suggestionContent: '请输入您的建议内容',
});
const resetForm = () => {
    form.value = {
        contactInfo: '',
        suggestionContent: '',
    };
};
const onChange = (key: string, e) => {
    let value = e.detail.value;
    // 手动截断逻辑
    if (key === 'contactInfo' && value.length > 40) {
        value = value.slice(0, 40);
    } else if (key === 'suggestionContent' && value.length > 300) {
        value = value.slice(0, 300);
    }
    form.value[key] = value;
};

// 提交表单
const submitForm = async () => {
    if (!form.value.contactInfo.trim()) {
        createMessageWarning(errors.contactInfo)
        return;
    }
    if (!form.value.suggestionContent.trim()) {
        createMessageWarning(errors.suggestionContent)
        return;
    }
    try {
        isLoading.value = true;
        await addComplaint(form.value);
        resetForm();
        createMessageSuccess('提交成功！')
        // 延迟2秒后返回
        setTimeout(() => {
            isLoading.value = false;
            navigateBack();
        }, 1000);
    } catch (error) {
        createMessageError(error)
        isLoading.value = false;
    }

};
</script>

<style lang="scss" scoped>
.complaint-page {
    width: 100%;
    height: 100%;
    padding: 30rpx;
    box-sizing: border-box;

    .form-item {
        width: 100%;
        margin-bottom: 60rpx;

        .label {
            font-size: 32rpx;
            color: #333;
            margin-bottom: 20rpx;
        }

        .input-field,
        .textarea-field {
            width: 100%;
            border-radius: 10rpx;
            background: #F8F8F8;
            font-size: 28rpx;
            box-sizing: border-box;

            &::placeholder {
                color: #999;
            }
        }

        .input-field {
            height: 80rpx;
            padding: 0 20rpx;
        }

        .textarea-field {
            height: 480rpx;
            padding: 20rpx;
            line-height: 40rpx;
            text-align: left;
        }
    }

    .footer {
        width: calc(100% - 60rpx);
        height: 112rpx;
        position: fixed;
        bottom: 0;
    }
}
</style>