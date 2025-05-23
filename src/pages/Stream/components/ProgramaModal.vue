<template>
    <van-popup v-model:show="_show" position="center" teleport="body" round :safe-area-inset-bottom="true">
        <div class="popup-container">
            <div class="container-header">
                <div class="header-label">
                    切换栏目
                </div>
            </div>
            <scroll-view class="container-content" scroll-y>
                <view class="content-box">
                    <div class="info" v-for="item in wxappList" :key="item.id" @click="handleClick(item)">
                        <!-- <image class="info-img" :src="item.img" mode="aspectFill"></image> -->
                        <view class="info-name">{{ item.name }}</view>
                        <van-icon name="arrow" size="28rpx" />
                    </div>
                </view>
                <LoadLoading :show="loading" />
            </scroll-view>
            <div class="close-icon" @click="handleClose">
                <van-icon name="close" size="64rpx" color="#fff" />
            </div>
        </div>
    </van-popup>
</template>

<script setup lang="ts">
import { ref, computed, watch, reactive, onMounted ,type StyleValue } from 'vue';
import LoadLoading from "@/components/LoadLoading/index.vue";
interface Props {
    show: boolean;
    wxappList: any[]
}
const props = withDefaults(defineProps<Props>(), {
    show: false,
    wxappList:()=>([])
});
const emits = defineEmits<{
    (e: 'update:show', value: boolean): void;
    (e: 'change', value: any): void;
}>();
const _show = computed({
    get: () => props.show,
    set: (val) => emits('update:show', val),
});
const handleClose = () => {
    _show.value = false;
};
const handleClick = (item) => {
    emits('change', item)
    handleClose()
}
watch(() => props.show, (val) => {
    if (val) {
        getWxData()
    }
})
</script>

<style scoped lang="scss">
.popup-container {
    width: 80vw;
    padding: 20px 0;
    position: relative;

    .container-header {
        display: flex;
        justify-content: center;
    }

    .container-content {
        padding:12px 30px;
        box-sizing: border-box;
        height: 350rpx;

        .content-box {
            .info {
                display: flex;
                align-items: center;
                overflow: hidden;
                margin-bottom: 20rpx;

                .info-name {
                    font-size: 28rpx;
                    flex: 1;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap
                }

                .info-img {
                    width: 48rpx;
                    height: 48rpx;
                    border-radius: 8rpx;
                    margin-right: 24rpx;
                }
            }
        }
    }
    .close-icon{
        position: absolute;
        right: 50%;
        transform: translateX(50%);
        bottom: -100rpx;
    }

    .container-footer {}
}
</style>