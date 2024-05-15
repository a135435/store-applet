<template>
    <BannerContainer custom-style="margin-bottom:20rpx;" :title="item.label" v-for="item in list" :key="item.key">
       <view class="banner-t">
        {{ state[item.key] || "" }}
       </view>
    </BannerContainer>
</template>

<script setup lang="ts">
import { ref,watch } from "vue";
import BannerContainer from "@/pages/Home/components/BannerContainer.vue";
import { isObject } from "@/utils/isUtils";
const props = withDefaults(defineProps<{
    state:any
}>(),{
    state:()=>({})
})
const list = ref<any[]>([
    {
        key:"uses",
        label:"功能主治",
        value:"",
    },
    {
        key:"dosage",
        label:"服用/使用方式",
        value:"",
    },
    {
        key:"appropriateCrowd",
        label:"适宜人群",
        value:"",
    },
    {
        key:"contraindications",
        label:"禁忌人群",
        value:"",
    },
    {
        key:"combination",
        label:"方解/配搭优势",
        value:"",
    },
    {
        key:"remark",
        label:"备注",
        value:"",
    },
])
</script>

<style scoped lang="scss">
.banner-t {
	font-size: 24rpx;
	color: #666;
}
</style>