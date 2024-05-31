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
                    <van-radio :name="key" use-icon-slot v-for="(value, key) in goodsTypeMap" :key="key">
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
import { ref } from "vue";
import BannerContainer from "@/components/BannerContainer/index.vue";
import MemberModal, { type MemberInfo } from "./components/MemberModal/index.vue";
import CourseModal, { type CourseInfo } from "./components/CourseModal/index.vue";
import radioNormal from "@/static/images/user/orderAgent/radioNormal.png";
import radioActive from "@/static/images/user/orderAgent/radioActive.png";
import { confirmCustomer } from "@/services/api/placeOrder";
import { useCommon } from '@/hooks'
type TypeCard = 'member' | 'course' | 'goods'
const { jumpToUrl } = useCommon()
const initParams = {
    memberName: '请选择',
    memeberId: null,
    courseName: '请选择',
    courseId: null,
    goodsType: '1'
}
const modal = ref({ ...initParams })
const showMember = ref<boolean>(false)
const showCourse = ref<boolean>(false)
const goodsTypeMap = ref<Record<'1' | '2', '药品' | '疗法'>>(
    {
        '1': '药品',
        '2': '疗法'
    }
)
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
        modal.value.memberName = info.nickName
    } else {
        modal.value.memberName = '请选择'
    }
    modal.value.memeberId = info.id
}
const handleCourseRefresh = (info: CourseInfo) => {
    console.log(info)
    if (info.id) {
        modal.value.courseName = info.name
    } else {
        modal.value.courseName = '请选择'
    }
    modal.value.courseId = info.id
}
const handleCheck = () => {
    if (!modal.value.memeberId) {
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
    
            }
        }
        uni.showLoading()
        await confirmCustomer(params)
        uni.hideLoading()
        uni.showToast({
            title: "保存成功",
            complete: () => {
                setTimeout(() => {
                    const urlKey = modal.value.goodsType === '1' ? 'Cate' : 'Therapy'
                    jumpToUrl(urlKey, {
                        placeOrder: 1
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
</script>

<style scoped lang="scss">
:deep .van-search {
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