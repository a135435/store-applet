<template>
    <!-- 圆角弹窗（底部） -->
    <van-popup v-model:show="_show" round position="bottom" :style="{ height: '60%' }" :close-on-click-overlay="false" >
        <view class="container">
            <img :src="paystatus ? paySuccess : payError" alt="">
            <text class="text">{{ payText }}</text>
            <view class="btnGroup">
                <van-button type="primary" round block @click="closePopup">关闭</van-button>
                <wx-open-launch-weapp v-if="mallAppidRef && initJSSDKFlagRef " :appid="mallAppidRef"
                    :env-version="examSystemVarReactive.isOpenMallRelease ? 'release' : 'trial'"
                    :path="`pages/Order/Details/OrderDetails?orderCode=${props.orderCode}&isIntegral=${isIntegral?1:0}`" style="min-width: 100px;"
                    >
                    <view is='vue:script' type="text/wxtag-template">
                        <view style="color: #666666;text-align: center;">
                            查看订单{{ paystatus ? '':",继续支付"  }}
                        </view>
                    </view>
                </wx-open-launch-weapp>
            </view>
        </view>
    </van-popup>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted, computed } from 'vue';
import paySuccess from "@/assets/image/confirmOrder/paySuccess.png"
import payError from "@/assets/image/confirmOrder/payError.png";
import { isIOSEnv } from "@/utils/isUtils";
import { useSystemStoreWithoutSetup } from "@/stores/modules/system";
const systemStore = useSystemStoreWithoutSetup();
import { useRoute } from "vue-router";
const route = useRoute();
import { getJSSDKConfig } from "@/services/api/account";
import { createCacheStorage } from "@/utils/cache/storageCache";
import { CacheConfig } from "@/utils/cache/config";
import { wxSdkInit } from "@/utils/wxSDKUtils";
import { getMallAppId } from "@/services/api/points";
import { useExamSystemVar } from "@/views/Exam/hooks/useExamSystemVar";
const { examSystemVarReactive } = useExamSystemVar()
onMounted(() => {
    getSDKParmas();
    console.log('onMounted');
    
})
interface Props {
    showStatusPopup: boolean,
    isVirtualOrder: boolean,    // 是否虚拟商品
    paystatus: boolean,         // 支付状态
    orderCode:string,           // 订单编号
    isIntegral:boolean          // 是否积分订单
}
const props = withDefaults(defineProps<Props>(), {
    show: true,
    paystatus: true,
    isVirtualOrder: false,
    isIntegral:false
})
const emits = defineEmits<{
    'update:showStatusPopup': [boolean],
    'closePopup': [],
}>()

const _show = computed({
    get: () => props.showStatusPopup,
    set: (val) => emits('update:showStatusPopup', val),
});
const closePopup = () => {
    emits('closePopup');
    emits('update:showStatusPopup', false);
}
const payText = computed(() => {
    if (props.paystatus) {
        return props.isVirtualOrder ? "订单付款成功" : "订单已支付，等待商家发货"
    } else {
        return "订单支付失败"
    }
})


async function initJSSDK() {
    const _url = isIOSEnv() ? systemStore.entryUrl : `${window.location.origin}${route.fullPath}`
    try {
        const { signature, nonceStr, timestamp } = await getJSSDKConfig(_url)
        try {
            const stateCache = createCacheStorage(CacheConfig.State);
            const _stateInfo = stateCache.get();
            const JSSDK_Config_params = {
                debug: false,
                appId: _stateInfo.appId,
                timestamp, // 必填，生成签名的时间戳
                nonceStr, // 必填，生成签名的随机串
                signature,// 必填，签名
                jsApiList: [],
                openTagList: ['wx-open-launch-weapp']
            }
            try {
                try {
                    await wxSdkInit(JSSDK_Config_params)
                    return true
                }
                catch (err) {
                    console.log('Init WeChat JSSDK error:', err);
                    return false
                }
            }
            catch (err) {
                console.log('Init WeChat JSSDK error:', err);
                return false
            }
        }
        catch (err) {
            console.log('getJSSDKConfig:', err);
        }
    }
    catch (e) {

    }
}
const initialTimestamp = ref(new Date().valueOf())
const mallAppidRef = ref('');
const initJSSDKFlagRef = ref(false)
const getSDKParmas = async () => {
    mallAppidRef.value = await getMallAppId()
    initialTimestamp.value = new Date().valueOf();
    initJSSDKFlagRef.value = await initJSSDK()
    console.log(mallAppidRef.value,'mallAppidRef',initJSSDKFlagRef.value,'initJSSDKFlagRef');
    
}

</script>
<style scoped lang="less">
.container {
    // border: 1px solid red;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 160rpx 96rpx;
    box-sizing: border-box;
    justify-content: space-around;

    img {
        width: 290rpx;
        height: 100px;
    }

    .text {
        // margin-top: 32px;
        width: 384rpx;
        height: 48rpx;
        font-weight: 400;
        font-size: 16px;
        color: #666666;
        line-height: 48rpx;
        text-align: center;
    }

    .btnGroup {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 32rpx;
        :deep(.van-button--primary) {
            background: linear-gradient(90deg, #FF8A00 0%, #FF4D00 100%);
            border: #FF4D00;
        }
    }
}
</style>