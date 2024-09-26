<template>
    <view class="buttonGroup" :style="customStyle" >
        <view class="btnLeft"><van-button color="#F8F8F8" round type="default" @click="$emit('cancel')">取消</van-button>
        </view>
        <view class="btnRight">
            <van-button  
                @click="$emit('confirm')"
                type="primary"
                round 
                block >{{ title }}
            </van-button>
        </view>
    </view>
</template>

<script lang="ts" setup >
import userRectInfo from "@/hooks/useRectInfo"
import { computed, defineProps } from 'vue'
const { getRectSizeInfo, rectInfo } = userRectInfo()
getRectSizeInfo()

// 距离底部距离
const customStyle = computed(() => {
    return {
        marginBottom: `${rectInfo.value.mBSize}px`,
    }
})

const props = defineProps<{
    title: string;
}>()

</script>

<style lang="scss" >
.buttonGroup {
    display: grid;
    grid-template-columns: 2fr 7fr;
    background: #fff;
    padding: 10rpx;
    box-sizing: border-box;

    .btnLeft {
        ::v-deep button {
            width: 100%;
            color: #000 !important;
        }
    }

    .btnRight {
        margin-left: 10rpx;

        ::v-deep button {
            width: 100%;
            color: #fff !important;
        }
    }
}
</style>