<template>
    <view class="medicinal-box">
        <view class="content-list">
            <view class="content" v-for="(item, index) in tempList" :key="index">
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
                <view class="content" v-for="(item, index) in list" :key="index">
                    <view class="content-left">{{ item.label }}</view>
                    <view class="content-right">
                        <view class="right-text" v-if="!item.isShowDropdown">
                            {{ item.value }}
                        </view>
                        <view class="right-text" v-else>
                            {{ !item.isAll ? item.value.slice(0, 50) : item.value }}
                        </view>
                        <template v-if="item.isShowDropdown">
                            <view class="opt-more" v-if="!item.isAll" @click="handleDropdown(item)">
                                展开全文
                            </view>
                            <view class="opt-more_in" v-else @click="handleDropdown(item)">
                                收起
                            </view>
                        </template>
                    </view>
                </view>
            </view>
        </view>
    </van-popup>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { isObject,isString } from "@/utils/isUtils";
const props = withDefaults(defineProps<{
    state: any
}>(), {
    state: () => ({})
})
const emits = defineEmits<{
    (e: 'update:show', val: boolean): void;
}>()
const show = ref<boolean>(false)
const topicalMap = {
    0: "否",
    1: "是",
}
const originMap = {
    1: "国产",
    2: "进口",
}
const list = ref<any[]>([
    {
        key: "name",
        label: "药品通用名",
        value: "",
    },
    {
        key: "frontName",
        label: "商品名",
        value: "",
    },
    {
        key: "manufacturer",
        label: "生产厂家",
        value: "",
    },
    {
        key: "brandName",
        label: "品牌",
        value: "",
    },
    {
        key: "uses",
        label: "功能主治",
        value: "",
    },
    {
        key: "dosage",
        label: "用法用量",
        value: "",
    },
    {
        key: "adverseReaction",
        label: "不良反应",
        value: "",
    },
    {
        key: "contraindications",
        label: "禁忌",
        value: "",
    },
    {
        key: "precautions",
        label: "注意事项",
        value: "",
    },
    {
        key: "drugInteraction",
        label: "药物互相作用",
        value: "",
    },
    {
        key: "storage",
        label: "贮藏",
        value: "",
    },
    {
        key: "topical",
        label: "是否外用",
        value: "",
    },
    {
        key: "composition",
        label: "成份",
        value: "",
    },
    {
        key: "description",
        label: "性状",
        value: "",
    },
    {
        key: "unitDose",
        label: "剂型",
        value: "",
    },
    {
        key: "drugPackage",
        label: "包装",
        value: "",
    },
    {
        key: "validity",
        label: "有效期",
        value: "",
    },
    {
        key: "origin",
        label: "产地类型",
        value: "",
    },
    {
        key: "approvalNumber",
        label: "批准文号",
        value: "",
    },
    {
        key: "executiveStandard",
        label: "执行标准",
        value: "",
    },
    {
        key: "reminder",
        label: "温馨提示",
        value: "",
    },
])
const tempList = computed(() => {
    return list.value.slice(0, 3)
})
const onClose = () => {
    show.value = false
}
const onOpen = () => {
    show.value = true
}
const handleDropdown = (item: any) => {
    item.isAll = !item.isAll
}
watch(() => props.state, () => {
    if (isObject(props.state)) {
        list.value.forEach(item => {
            if (item.key === "origin") {
                item.value = originMap[props.state[item.key]]
            } else if (item.key === 'topical') {
                item.value = topicalMap[props.state[item.key]]
            } else {
                item.value = props.state[item.key]
            }
            if(isString(item.value) && item.value.length>50){
                item.isShowDropdown = true
                item.isAll = false
            }else{
                item.isShowDropdown = false
                item.isAll = true
            }
        })
    }
}, {
    deep: true,
})
</script>

<style scoped lang="scss">
.content {
    margin-bottom: 20rpx;
    display: flex;
    font-size: 24rpx;

    .content-left {
        min-width: 150rpx;
        text-align: left;
        color: #666;
        margin-right: 20rpx;
    }

    .content-right {

        .opt-more_in,
        .opt-more {
            font-weight: bold
        }

        .opt-more {
            color: var(--primary-color);
        }

        .opt-more_in {}
    }
}

.medicinal-box {
    color: #666;
    font-size: 24rpx;

    .content-list {}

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
        max-height: 75vh;
        overflow-y: scroll;
    }
}
</style>