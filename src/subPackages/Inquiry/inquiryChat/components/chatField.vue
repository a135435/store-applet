<template>
    <view class="chat-field" :style="{paddingBottom: `${rectInfo.safeAreaBottom}rpx`}">
        <view class="chat-field-input">
            <view class="chat-field-input-textarea">
                <van-field
                    v-model:value="messageRef"
                    shape="round"
                    placeholder="描述病情"
                    @change="onChange"
                    custom-style="background:#F8F8F8;border-radius:32rpx;"
                    @confirm="onConfirm"
                    autosize
                    confirm-type="send"
                    @focus="onFocus"
                    cursor-spacing="30"
                    confirm-hold
                    maxlength="512"
                />
            </view>

            <image :src="chatAddIcon" class="chat-field-input-icon" mode="widthFix" @click="computedIsOpenAddImage = !computedIsOpenAddImage" />
        </view>
        <view class="chat-field-add-container" :class="{'chat-field-add-container-show': computedIsOpenAddImage}">
            <view class="chat-field-add-container-item" @click="handleImage({type: 'album'})" >
                <view class="chat-field-add-container-item-icon-container">
                    <image :src="photoIcon" class="chat-field-add-container-item-icon" mode="widthFix" />
                </view>
                <view class="chat-field-add-container-item-text">
                    照片
                </view>
            </view>
            <view class="chat-field-add-container-item" @click="handleImage({type: 'camera'})" >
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
import { uploadImg, uploadImgToCdn } from "@/services/api/upload";
const { getRectSizeInfo, rectInfo } = userRectInfo();
import { ref, computed } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import { useChat } from "@/hooks/useChat";
const { sendMessage } = useChat();
import { CustomMessageTypeEnum } from "@/enum/IM";
import { isEmpty } from "@/utils/isUtils";

const props = defineProps({
    isOpenAddImage: {
        type: Boolean,
        default: false
    }
})

interface handleImageType {
    type: 'album' | 'camera'
}

const imgList = ref([]);
/** 上传图片 */
const handleImage = (e: handleImageType) => {
    uni.showLoading({
        title: '图片上传中...',
        mask: true
    })
    uni.chooseImage({
        count: 9,
        sourceType: [`${e.type}`],
        mediaType:['image'],
        success: async (res) => {
            console.log(res,'res');
            const { tempFiles } = res;
            for (const item of tempFiles as Array<any>) {
                const { path } = item;
                const src = await uploadImgToCdn({
                    filePath: path,
                })
                console.log(src,'src');
                
                imgList.value.push(src);
            }
            sendImgMessage();
            uni.hideLoading();
        },
        fail: (err) => {
            if(err.errMsg.includes('cancel')){
                uni.hideLoading();
                return;
            };
            uni.showToast({
                title: `选择图片失败:${err.errMsg}`,
                icon: 'none'
            })
        }
    })
}

/** 发送图片消息 */
const sendImgMessage = () => {
    console.log(imgList.value,'imgList');
    for (const item of imgList.value) {
        sendMessage({
            orgin:item.path,
            orginCdn:item.cdnUrl,
        }, CustomMessageTypeEnum.IMG);
    }
    imgList.value = [];
}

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
    const messageText = messageRef.value.trim();
    if(isEmpty(messageText)){
        uni.showToast({
            title: '请输入内容',
            icon: 'none'
        })
        return;
    }
    sendMessage(messageText, CustomMessageTypeEnum.TEXT);
    messageRef.value = "";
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