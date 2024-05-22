<template>
    <template v-for="item in list" :key="item.key">
        <BannerContainer custom-style="margin-bottom:20rpx;" v-if="item.isShow" :title="item.label">
            <view class="banner-t">
                {{ item.value }}
            </view>
        </BannerContainer>
    </template>
</template>

<script setup lang="ts">
import { ref, watch, computed } from "vue";
import BannerContainer from "@/pages/Home/components/BannerContainer.vue";
import { isObject } from "@/utils/isUtils";
const props = withDefaults(defineProps<{
    state: any
}>(), {
    state: () => ({})
})
const excludeKeys = ["remark"]
const list = ref([
    {
        key: "uses",
        label: "功能主治",
        value: "",
        isShow: true,
    },
    {
        key: "dosage",
        label: "服用/使用方式",
        value: "",
        isShow: true,
    },
    {
        key: "appropriateCrowd",
        label: "适宜人群",
        value: "",
        isShow: true,
    },
    {
        key: "contraindications",
        label: "禁忌人群",
        value: "",
        isShow: true,
    },
    {
        key: "combination",
        label: "方解/配搭优势",
        value: "",
        isShow: true,
    },
    {
        key: "remark",
        label: "备注",
        value: "",
        isShow: true,
    },
])
watch(() => props.state, (newVal) => {
    if (isObject(newVal)) {
        list.value.forEach(item => {
            item.value = newVal[item.key] || ''
            if (!excludeKeys.includes(item.key) && !item.value) {
                item.isShow = false
            }
        })
    }
}, { deep: true })
</script>

<style scoped lang="scss">
.banner-t {
    font-size: 24rpx;
    color: #666;
}
</style>