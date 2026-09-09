<template>
    <div class="j-loading-wrapper">
        <van-config-provider :theme-vars="themeVars">
            <van-overlay :show="props.show">
                <view class="loading-wrapper">
                    <!-- 429 限流重试提示：由调用方把倒计时数据经 retryTip 传入 -->
                    <view  class="retry-card" :class="{show:showRetryTip}">
                        <view class="retry-card__spinner" />
                        <view class="retry-card__title">{{ retryTip?.title }}</view>
                        <view v-if="retryTip?.remainSeconds > 0" class="retry-card__count-line">
                            <text class="retry-card__count-label">预计还需</text>
                            <text class="retry-card__count-num">{{ retryTip?.remainSeconds }}</text>
                            <text class="retry-card__count-label">秒</text>
                        </view>
                        <view v-else class="retry-card__count-line retry-card__count-line--auto">
                            <text class="retry-card__auto-text">正在为您自动重试，请稍候…</text>
                        </view>
                    </view>
                    <view  class="spinner-holder" :class="{show:showLoading}">
                        <van-loading color="#1677FF" :size="46" />
                    </view>
                </view>
            </van-overlay>
        </van-config-provider>
        <div :class="[{'content-opacity':props.show},'j-loading-wrapper-content']" :id="props.contentId">
            <slot></slot>
        </div> 
    </div>
</template>
<script setup lang="ts">
import { reactive, computed } from 'vue';

/** 429 限流重试等待数据（配合 van-overlay 展示于 loading 层） */
export interface RetryTipData {
    /** 主标题文案 */
    title: string;
    /** 剩余秒数，逐秒递减 */
    remainSeconds: number;
}

type JLoadingWrapperProps = {
    show: boolean;
    contentId?: string;
    /** 传入后，loading 期间展示 429 重试文案 + 倒计时，取代普通 spinner */
    retryTip?: RetryTipData | null;
};

const props = withDefaults(
    defineProps<JLoadingWrapperProps>(),
    {
        show: false,
        retryTip: null
    }
);
const themeVars = reactive({
    overlayBackground: "rgba(0, 0, 0, 0.15)"
});
const retryTip = computed<RetryTipData | null>(() => props.retryTip ?? null);
const showRetryTip = computed(() => props.show && !!retryTip.value);
const showLoading = computed(() => props.show && !retryTip.value);
</script>
<style lang="less" scoped>
    .j-loading-wrapper{
        height:100%;
        width:100%;
    }
    .loading-wrapper{
        height:100%;
        width:100%;
        display: flex;
        justify-content: center;
        align-items: center;
    }

    /* 承载卡片：白底一次只声明 elevation（柔和投影），不再叠加描边 */
    .spinner-holder,
    .retry-card{
        background: #ffffff;
    }

    /* 普通 loading：与重试卡同族的白色小方卡承载主色 spinner，任意内容底色上均可读 */
    .spinner-holder{
        width: 176rpx;
        height: 176rpx;
        border-radius: 28rpx;
        display: none;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4rpx 12rpx rgba(15, 23, 42, 0.06), 0 16rpx 40rpx rgba(15, 23, 42, 0.18);
        animation: jlw-card-in 0.22s cubic-bezier(0.16, 1, 0.3, 1) both;
        &.show{
           display: flex;
        }
    }

    .retry-card{
        display: none;
        flex-direction: column;
        align-items: center;
        min-width: 420rpx;
        padding: 60rpx 56rpx 56rpx;
        box-sizing: border-box;
        border-radius: 32rpx;
        box-shadow: 0 2rpx 8rpx rgba(15, 23, 42, 0.04), 0 12rpx 32rpx rgba(15, 23, 42, 0.1), 0 32rpx 80rpx rgba(15, 23, 42, 0.18);
        animation: jlw-card-in 0.24s cubic-bezier(0.16, 1, 0.3, 1) both;
        &.show{
           display: flex;
        }
    }
    /* 指示器：3/4 品牌橙渐隐弧 + 中性槽位，旋转时呈现柔和拖尾，替代生硬单色粗环 */
    .retry-card__spinner{
        width: 56rpx;
        height: 56rpx;
        border-radius: 50%;
        border: 5rpx solid #eef1f5;
        border-top-color: #ff4d00;
        border-right-color: rgba(255, 77, 0, 0.45);
        border-left-color: rgba(255, 77, 0, 0.16);
        animation: jlw-spin 0.9s linear infinite;
    }
    .retry-card__title{
        margin-top: 36rpx;
        font-size: 30rpx;
        line-height: 1.55;
        font-weight: 600;
        color: #1f2430;
        text-align: center;
    }
    /* 时长行预留固定高度，倒计时归零切换为「自动重试」文案时卡片不跳高 */
    .retry-card__count-line{
        margin-top: 18rpx;
        min-height: 56rpx;
        display: flex;
        align-items: baseline;
        justify-content: center;
    }
    .retry-card__count-label{
        font-size: 26rpx;
        color: #6b7280;
    }
    .retry-card__count-num{
        margin: 0 8rpx;
        font-size: 48rpx;
        font-weight: 700;
        line-height: 1.2;
        color: #ff4d00;
        font-variant-numeric: tabular-nums;
    }
    /* 归零后重试中：次级文案缓慢呼吸，示意请求仍在推进 */
    .retry-card__auto-text{
        font-size: 26rpx;
        color: #6b7280;
        line-height: 56rpx;
        animation: jlw-breathe 1.8s ease-in-out infinite;
    }
    @keyframes jlw-breathe {
        0%,
        100% {
            opacity: 0.55;
        }
        50% {
            opacity: 1;
        }
    }

    /* 一次出现的入场：卡片缩放淡入，指数缓出 */
    @keyframes jlw-card-in {
        from {
            opacity: 0;
            transform: scale(0.94);
        }
        to {
            opacity: 1;
            transform: scale(1);
        }
    }
    @keyframes jlw-spin {
        from {
            transform: rotate(0deg);
        }
        to {
            transform: rotate(360deg);
        }
    }

    .j-loading-wrapper-content{
        position: relative;
        height:100%;
        width:100%;
        opacity:1;
        transition:opacity 0.3s linear;
        overflow: auto;
        &.content-opacity{
            opacity: 0.3;
        }
    }

</style>
