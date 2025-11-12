<template>
    <web-view 
        :src="srcRef" 
        :webview-styles="webviewStyles"
        @message="handleWebViewMessage"
    ></web-view>
</template>

<script setup lang="ts">
import { onLoad } from "@dcloudio/uni-app";
import { ref, reactive } from "vue";

const srcRef = ref<string>('');
const webviewStyles = reactive({
    progress: {
        color: '#FF6B35'
    }
});

onLoad((options) => {
    initializeWebView(options);
});

/**
 * 初始化 WebView
 */
const initializeWebView = (options: AnyObject) => {
    const url = options.src || '';
    const title = options.title || '文档';
    
    // 验证并设置 URL
    if (url) {
        srcRef.value = decodeURIComponent(url);
    } else {
        handleEmptyUrl();
        return;
    }
    
    // 设置页面标题
    setNavigationTitle(title);
};

/**
 * 设置导航栏标题
 */
const setNavigationTitle = (title: string) => {
    uni.setNavigationBarTitle({
        title: title
    });
};

/**
 * 处理空 URL 的情况
 */
const handleEmptyUrl = () => {
    uni.showToast({
        title: '链接地址无效',
        icon: 'none',
        duration: 2000
    });
    
    // 延迟返回上一页
    setTimeout(() => {
        uni.navigateBack();
    }, 1500);
};

/**
 * 处理 WebView 消息
 */
const handleWebViewMessage = (event: any) => {
    console.log('收到 WebView 消息:', event.detail);
    // 可以在这里处理与 H5 页面的通信
};
</script>

<style scoped></style>