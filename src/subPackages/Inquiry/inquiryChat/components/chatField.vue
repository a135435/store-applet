<template>
    <view class="chat-field" :style="{paddingBottom: `${rectInfo.safeAreaBottom}rpx`}">
        <view class="chat-field-input">
            <view class="chat-field-input-textarea">
                <van-field
                    v-model:value="messageRef"
                    shape="round"
                    placeholder="描述病情1"
                    @change="onChange"
                    custom-style="background:#F8F8F8;border-radius:32rpx;"
                    @confirm="onConfirm"
                    autosize
                    confirm-type="send"
                    @focus="onFocus"
                    cursor-spacing="30"
                    confirm-hold
                />
            </view>

            <image :src="chatAddIcon" class="chat-field-input-icon" mode="widthFix" @click="computedIsOpenAddImage = !computedIsOpenAddImage" />
        </view>
        <view class="chat-field-add-container" :class="{'chat-field-add-container-show': computedIsOpenAddImage}">
            <view class="chat-field-add-container-item">
                <view class="chat-field-add-container-item-icon-container">
                    <image :src="photoIcon" class="chat-field-add-container-item-icon" mode="widthFix" />
                </view>
                <view class="chat-field-add-container-item-text">
                    照片
                </view>
            </view>
            <view class="chat-field-add-container-item">
                <view class="chat-field-add-container-item-icon-container">
                    <image :src="cameraIcon" class="chat-field-add-container-item-icon" mode="widthFix" />
                </view>
                <view class="chat-field-add-container-item-text">
                    拍摄
                </view>
            </view>
        </view>
    </view>
</template>
<script setup lang="ts">
import chatAddIcon from "@/static/images/inquiry/chatAddIcon.png";
import photoIcon from "@/static/images/inquiry/photoIcon.png";
import cameraIcon from "@/static/images/inquiry/cameraIcon.png";
import userRectInfo from "@/hooks/useRectInfo";
const { getRectSizeInfo, rectInfo } = userRectInfo();
import { ref, computed } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";

const props = defineProps({
    isOpenAddImage: {
        type: Boolean,
        default: false
    }
})


const emit = defineEmits(['update:isOpenAddImage', 'onInputFocus']);

const onFocus = (e: any) => {
    emit('onInputFocus', e);
}

const computedIsOpenAddImage = computed({
    get() {
        return props.isOpenAddImage;
    },
    set(newVal) {
        emit('update:isOpenAddImage', newVal);
    }
})

onShow(() => {
    getRectSizeInfo();
})

const messageRef = ref("");
const onChange = (e: any) => {
    messageRef.value = e.detail;
}

const onConfirm = (e: any) => {
    console.log(e);
}

</script>
<style lang="scss" scoped>
.chat-field{
    background: #FFFFFF;
    &-input{
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16rpx;
        box-sizing: border-box;
        height: 120rpx;
        gap: 16rpx;
        &-textarea{
            flex: 1;
        }
        &-icon{
            width: 56rpx;
            height: 56rpx;
            flex-shrink: 0;
        }
    }
    &-add-container{
        /** 高度过渡 */
        transition: all 0.2s ease-in-out;
        height: 0;
        overflow: hidden;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        &-show {
            height: 252rpx;
        }
        &-item{
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            &-icon-container{
                width: 128rpx;
                height: 128rpx;
                border-radius: 32rpx;
                background: #F3F3F3;
                display: flex;
                align-items: center;
                justify-content: center;
                .chat-field-add-container-item-icon{
                    width: 64rpx;
                    height: 64rpx;
                }
            }
            &-text{
                font-size: 24rpx;
                color: #666666;
                margin-top: 16rpx;
            }
        }
    }
}

</style>