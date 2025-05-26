<template>
    <view class="buttonGroup" :style="customStyle" >
        <view class="btnLeft"><van-button color="#F8F8F8" round type="default" @click="$emit('cancel')">取消</van-button>
        </view>
        <view class="btnRight">
            <van-button  
            color="linear-gradient(90deg, #FF8A00 0%, #FF4D00 100%)"
                @click="$emit('confirm')"
                type="primary"
                round 
                block >{{ title }}
            </van-button>
        </view>
    </view>
</template>

<script lang="ts" setup >
import { computed, defineProps } from 'vue'

// 距离底部距离
const customStyle = computed(() => {
    return {
        marginBottom: `0px`,
    }
})

const props = defineProps<{
    title: string;
}>()

</script>

<style lang="scss" scoped>
.buttonGroup {
    display: grid;
    grid-template-columns: 2fr 7fr;
    background: #fff;
    padding: 10rpx 20rpx;
    box-sizing: border-box;

    .btnLeft {
        :deep(.van-button--round){
            width: 100% !important;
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