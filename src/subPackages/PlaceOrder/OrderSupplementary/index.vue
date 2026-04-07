<template>
    <view class="order-sup">
        <BannerContainer :is-show-title="false">
            <van-cell is-link @click="handleClick('member')">
                <template #title>
                    <view class="title-warp">
                        <view class="text">下单会员</view>
                        <view class="requied">*</view>
                    </view>
                </template>
                <view class="content-warp text-ellipsis">
                    {{ modal.memberName }}
                </view>
            </van-cell>
            <van-cell title="关联课程" is-link @click="handleClick('course')">
                <view class="content-warp text-ellipsis">
                    {{ modal.courseName }}
                </view>
            </van-cell>
            <van-cell title="购买商品" :is-link="false">
                <van-radio-group :value="modal.goodsType" @change="onChange" direction="horizontal">
                    <van-radio label-class="radio-label" :name="key" use-icon-slot v-for="(value, key) in goodsTypeMap"
                        :key="key">
                        {{ value }}
                        <template #icon>
                            <image class="radio-icon" :src="modal.goodsType == key ? radioActive : radioNormal" />
                        </template>
                    </van-radio>
                </van-radio-group>
            </van-cell>
        </BannerContainer>
        <view class="footer-box isIPhoneXRegexBottom">
            <van-button type="primary" round @click="handleSave" custom-style='width:100%;'
                :disabled="false">确定</van-button>
        </view>
    </view>
    <MemberModal v-model:show="showMember" @refresh="handleMemberRefresh"></MemberModal>
    <CourseModal v-model:show="showCourse" @refresh="handleCourseRefresh"></CourseModal>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import BannerContainer from "@/components/BannerContainer/index.vue";
import MemberModal, { type MemberInfo } from "./components/MemberModal/index.vue";
import CourseModal, { type CourseInfo } from "./components/CourseModal/index.vue";
import radioNormal from "@/static/images/user/orderAgent/radioNormal.png";
import radioActive from "@/static/images/user/orderAgent/radioActive.png";
import { confirmCustomer } from "@/services/api/placeOrder";
import { useCommon } from '@/hooks'
import { storeToRefs } from "pinia";
import { systemStore } from "@/stores/modules/system";
import { StoreTypeEnum } from "@/enum/storeNamesEnum";
type GoodsTypes = 1 | 2 | 3
type GoodsNames = '药品' | '疗法' | '普通商品'
interface Params {
    memberName: string;
    memberInfo: MemberInfo;
    courseName: string;
    courseInfo: CourseInfo;
    goodsType: GoodsTypes;
}
type TypeCard = 'member' | 'course' | 'goods'
type StoreType = 'common' | 'medicine'
const { storeType } = storeToRefs(systemStore()) 
const { jumpLaunchUrl } = useCommon()
const initParams: Params = {
    memberName: '请选择',
    memberInfo: {
        id: "",
        name: "",
        nickname: "",
        unionId: "",
        img: "",
        groupMgrId: "",
        groupMgrName: "",
        dealerId: "",
        dealerName: "",
        wxAppld: "",
    },
    courseName: '请选择',
    courseInfo: {
        title: '',
        courseId: ''
    },
    goodsType: null
}
const modal = ref({ ...initParams })
const showMember = ref<boolean>(false)
const showCourse = ref<boolean>(false)
//医药商城
const typeMap: Record<StoreType, Record<number, GoodsNames>> = {
    'common': {
        '3': '普通商品'
    },
    'medicine': {
        '1': '药品',
        '2': '疗法',
        '3': '普通商品'
    }
}
const goodsTypeMap = ref<Record<number, GoodsNames>>({})
const handleClick = (type: TypeCard) => {
    switch (type) {
        case 'course':
            showCourse.value = true
            break;
        case 'member':
            showMember.value = true
        default:
            break;
    }
}
const handleMemberRefresh = (info: MemberInfo) => {
    if (info.id) {
        modal.value.memberInfo = info
        modal.value.memberName = info.nickname
    } else {
        modal.value.memberName = '请选择'
        modal.value.memberInfo = { ...initParams.memberInfo }
    }
}
const handleCourseRefresh = (info: CourseInfo) => {
    if (info.courseId) {
        modal.value.courseInfo = info
        modal.value.courseName = info.title
    } else {
        modal.value.courseName = '请选择'
        modal.value.courseInfo = { ...initParams.courseInfo }
    }
}
const handleCheck = () => {
    if (!modal.value.memberInfo.id) {
        uni.showToast({
            title: '请选择下单会员',
            icon: 'none',
            mask: true,
        })
        return false
    }
    return true
}
const handleSave = async () => {
    if (!handleCheck()) {
        return
    }
    try {
        const params = {
            data: {
                sgMemberEntityVO: {
                    ...modal.value.memberInfo
                },
                sgCourseEntityVO: {
                    ...modal.value.courseInfo
                }
            }
        }
        uni.showLoading()
        await confirmCustomer(params)
        uni.hideLoading()
        uni.showToast({
            title: "保存成功",
            icon: 'none',
            mask: true,
            complete: () => {
                setTimeout(() => {
                    const urlKey = modal.value.goodsType !== 2 ? 'Cate' : 'Therapy'
                    jumpLaunchUrl(urlKey, {
                        placeOrder: 1,
                        type: modal.value.goodsType,
                        backUrl:"OrderAgent"
                    })
                }, 1200)
            }
        })
    } catch (error) {
        uni.hideLoading()
        uni.showToast({
            title: `保存失败：${error}`,
            icon: 'none',
            mask: true,
        })
    }
}
const onChange = (e) => {
    modal.value.goodsType = e.detail
}
watch(()=>storeType.value,(val)=>{
  if(val == StoreTypeEnum.medicine){
    goodsTypeMap.value = {...typeMap.medicine}
    modal.value.goodsType = 1
    return
  }
  goodsTypeMap.value = {...typeMap.common}
  modal.value.goodsType = 3
},{
  immediate: true
})
</script>

<style scoped lang="scss">
:deep(.van-search) {
    padding: 0 !important;
}

:deep(.van-radio__icon-wrap) {
    display: flex;
    align-items: center;
}

:deep(.van-radio-group) {
    height: 100%;
    align-items: center;
    justify-content: flex-end;
}

:deep(.van-cell__title) {
    flex: none !important;
    padding-right: 20rpx;
}

:deep(.van-radio__label) {
    padding-left: 6rpx;
}

.order-sup {
    width: 100vw;
    height: 100vh;
    box-sizing: border-box;
    padding: 24rpx;
    background-color: #f5f5f5;
    font-size: 28rpx;

    .title-warp {
        display: flex;

        .text {}

        .requied {
            color: red;
            margin-bottom: 10rpx;
        }
    }

    .content-warp {
        color: #666;
        width: 100%;
    }

    .radio-icon {
        width: 40rpx;
        height: 40rpx;
    }

    .footer-box {
        position: fixed;
        bottom: 0;
        left: 0;
        width: 100vw;
        padding: 20rpx 20rpx 30rpx;
        box-sizing: border-box;
        background-color: #fff;
    }
}
</style>