<template>
    <view class="medicinal-box">
        <view class="content-list">
            <view class="content" v-for="(item,index) in tempList" :key="index">
                <view class="content-left">{{ item.label }}</view>
                <view class="content-right text-ellipsis">{{ item.value }}</view>
            </view>
        </view>
        <view class="opt-btn" @click="onOpen">
            查看更多
        </view>
    </view>
    <van-popup round :show="show" closeable close-icon="close" position="bottom" @close="onClose"
        :safe-area-inset-bottom='true' lock-scroll>
        <view class="popup-container">
            <view class="popup-header">说明书</view>
            <view class="popup-content">
                <view class="content" v-for="(item,index) in list" :key="index">
                    <view class="content-left">{{ item.label }}</view>
                    <view class="content-right">
                        <view class="right-text">
                            {{ item.value }}
                        </view>
                        <view class="opt-more">
                            展开全文
                        </view>
                        <view class="opt-more_in">
                            收起
                        </view>
                    </view>
                </view>
            </view>
        </view>
    </van-popup>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
const props = withDefaults(defineProps<{
    list: any[];
}>(), {
    list: () => ([])
})
const emits = defineEmits<{
    (e: 'update:show', val: boolean): void;
}>()
const show = ref<boolean>(false)
const list = ref([
    {
        label: "药品通用名",
        value: "前列斯通胶囊",
    },
    {
        label: "商品名",
        value: "步长制药",
    },
    {
        label: "生产单位",
        value: "湖南步长制药股份有限公司",
    },
    {
        label: "功能主治",
        value: "清凉散热、提醒洗脑、止痒止疼，用于伤暑引起的头痛、晕车、蚊虫叮咬、狂躁不安、狂躁不安、狂躁不安、狂躁清凉散热、提醒洗脑、止痒止疼，用于伤暑引起的头痛、晕车、蚊虫叮咬、狂躁不安、狂躁不安、狂躁不安、狂躁",
    },
    {
        label: "注意事项",
        value: "只能用于清凉散热、提醒洗脑、止痒止疼，用于伤暑引起的头痛、晕车、蚊虫叮咬狂躁不安，如有不适请立即就医，请咨询医生或药师使用本药物。",
    },
])
const tempList = ref([
    {
        label: "药品通用名",
        value: "前列斯通胶囊",
    },
    {
        label: "商品名",
        value: "步长制药",
    },
    {
        label: "生产单位",
        value: "湖南步长制药股份有限公司",
    },
])
const onClose = () => {
    show.value = false
}
const onOpen = () => {
    show.value = true
}
</script>

<style scoped lang="scss">
.content {
    margin-bottom: 20rpx;
    display: flex;
    font-size: 24rpx;

    .content-left {
        min-width:150rpx;
        text-align: left;
        color: #666;
        margin-right: 20rpx;
    }
    .content-right{
        .opt-more_in,.opt-more{
           font-weight: bold
        }
        .opt-more{
            color: var(--primary-color);
        }
        .opt-more_in{
            
        }
    }
}

.medicinal-box {
    color: #666;
    font-size: 24rpx;
    .content-list {

    }

    .opt-btn {
        padding: 20rpx 0;
        text-align: center;
    }
}

.popup-container {
    font-size: 28rpx;
    padding: 30rpx 20rpx 10rpx;
    box-sizing: border-box;
    position: relative;
    height: 100%;

    .popup-header {
        font-size: 32rpx;
        display: flex;
        width: 100%;
        justify-content: center;
        align-items: center;
        margin-bottom: 20rpx;
    }

    .popup-content {
        
    }
}
</style>