<!--
 * @module components/store/StorePopup/components/MedicinalExplian.vue
 * @description MedicinalExplian 组件
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * MedicinalExplian 功能组件
 -->
<template>
    <view class="medicinal-box">
        <view class="header-box">
            <view class="header-title">
                说明书
            </view>
            <view class="header-btn" @click="onOpen">
                <view class="text">查看更多</view>
                <van-icon name="arrow" size="24rpx" />
            </view>
        </view>
        <view class="content-list">
            <view class="content content-warp" v-for="(item, index) in list.slice(0, 3)" :key="index">
                <view class="content-left">{{ item.label }}</view>
                <view class="content-right text-ellipsis">{{ item.value }}</view>
            </view>
        </view>
    </view>
    <van-popup round :show="show" position="bottom" @close="onClose" :safe-area-inset-bottom='true' lock-scroll>
        <view class="popup-container">
            <view class="popup-header">说明书</view>
            <view class="close-icon" @click="onClose">
                <van-icon name="close" color="#999999" size="18px" />
            </view>
            <view class="popup-content">
                <template v-for="(item, index) in list" :key="item.key">
                    <view class="content" v-if="!isNullOrUnDef(item.value)">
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
                </template>
            </view>
        </view>
    </van-popup>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { isObject, isString, isNullOrUnDef } from "@/utils/isUtils";
import { queryDosageForm } from "@/services/api/product";
import { storeToRefs } from "pinia";
import { userInfoStore } from "@/stores/modules/user";
const { token } = storeToRefs(userInfoStore())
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
const dosageMap = ref<Record<number, string>>({})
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
const onClose = () => {
    show.value = false
}
const onOpen = () => {
    show.value = true
}
const handleDropdown = (item: any) => {
    item.isAll = !item.isAll
}
const getDosageData = async () => {
    try {
        const res = await queryDosageForm()
        dosageMap.value = res
    } catch (error) {
        uni.showToast({
            title: `获取失败：${error}`,
            icon: 'none',
            mask: true,
        })
    }
}
watch(() => [props.state, dosageMap], () => {
    if (isObject(props.state)) {
        list.value.forEach(item => {
            if (item.key === "origin") {
                item.value = originMap[props.state[item.key]]
            } else if (item.key === 'topical') {
                item.value = topicalMap[props.state[item.key]]
            } else if (item.key === 'unitDose') {
                item.value = dosageMap.value[props.state[item.key]]
            } else {
                item.value = props.state[item.key]
            }
            if (isString(item.value) && item.value.length > 50) {
                item.isShowDropdown = true
                item.isAll = false
            } else {
                item.isShowDropdown = false
                item.isAll = true
            }
        })
    }
}, {
    deep: true,
    immediate: true
})
watch(() => token.value, () => {
    getDosageData()
})
onMounted(() => {
    if (token.value) {
        getDosageData()
    }
})
</script>

<style scoped lang="scss">
.content {
    width: 100%;
    margin-bottom: 16rpx;
    display: flex;
    font-size: 28rpx;

    .content-left {
        min-width: 140rpx;
        text-align: left;
        color: #666;
        margin-right: 20rpx;
    }
}

.medicinal-box {
    color: #666;
    font-size: 24rpx;
    width: 100%;

    .header-box {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom:16rpx;

        .header-title {
            color: #333333;
            font-weight: bold;
            font-size: 28rpx;
        }

        .header-btn {
            display: flex;
            align-items: center;

            .text {
                color: #666666;
                font-size: 24rpx;
                margin-right: 8rpx;
            }
        }
    }

    .content-list {
        background-color: #f8f8f8;
        border-radius: 16rpx;
        padding: 8rpx 16rpx;
        box-sizing: border-box;
        .content-warp{
            border-bottom: 2rpx solid #EEEEEE;
            padding: 24rpx 0;
            margin: 0;
            &:last-child{
               border-bottom: none;
            }
        }
    }
}

.popup-container {
    width: 100%;
    height: 100%;
    font-size: 28rpx;
    padding: 20rpx 24rpx 10rpx;
    box-sizing: border-box;
    position: relative;

    .popup-header {
        font-size: 32rpx;
        display: flex;
        width: 100%;
        justify-content: center;
        align-items: center;
        margin-bottom: 24rpx;
        padding-bottom: 20rpx;
    }

    .close-icon {
        width: min-content;
        position: absolute;
        top: 24rpx;
        right: 24rpx;
        cursor: pointer;
    }

    .popup-content {
        max-height: 75vh;
        overflow-y: scroll;

        .content-right {
            .right-text {
                color: #333333;
                word-break: break-all;
            }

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
}
</style>
