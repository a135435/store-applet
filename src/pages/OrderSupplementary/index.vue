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
</template>

<script setup lang="ts">
import { ref } from "vue";
import BannerContainer from "@/components/BannerContainer/index.vue";
import radioNormal from "@/static/images/user/orderAgent/radioNormal.png";
import radioActive from "@/static/images/user/orderAgent/radioActive.png";
type TypeCard = 'member' | 'course' | 'goods'
const initParams = {
    memberName: '海阔天空',
    memeberId: '1',
    courseName: '啊大苏打实打实大苏打实打实大苏打实打实阿三大苏打的是',
    courseId: "1",
    goodsType: '1'
}
const modal = ref({ ...initParams })
const loading = ref<boolean>(false)
const goodsTypeMap = ref<Record<'1' | '2', '药品' | '疗法'>>(
    {
        '1': '药品',
        '2': '疗法'
    }
)
const handleClick = (type: TypeCard) => {
    switch (type) {
        case 'course':
            console.log('课程')
            break;
        case 'member':
            console.log('会员')
        default:
            break;
    }
}
const handleSave = ()=>{
    console.log('确定')
}
const onChange = (e) => {
    modal.value.goodsType = e.detail
}
</script>

<style scoped lang="scss">
:deep(.van-radio__icon-wrap) {
    display: flex;
    align-items: center;
}
:deep(.van-radio-group){
    height: 100%;
    align-items: center;
    justify-content: flex-end;
}
:deep(.van-cell__title){
    flex: none !important;
    padding-right: 20rpx;
}
.order-sup {
    width: 100vw;
    height: 100vh;
    box-sizing: border-box;
    padding: 20rpx;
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
    .radio-icon{
        width: 40rpx;
        height: 40rpx;
    }
    .footer-box{
        position: fixed;
        bottom: 0;
        left: 0;
		width: 100vw;
		padding: 20rpx 20rpx 30rpx;
		box-sizing: border-box;
    }
}
</style>