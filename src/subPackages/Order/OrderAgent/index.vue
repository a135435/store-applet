<template>
    <Navigation @arrowLeftHander="arrowLeftHander" >
        <template #center>代下单</template>
    </Navigation>
    <view class="order-agent" :style="customStyle">
        
        <!-- <BannerContainer :isShowTitle="false" custom-style="margin-bottom: 16rpx;">
            <view class="group-warp">
                <view class="group-header">
                    <view class="header-left">群管id：{{ groupInfo.id }}</view>
                    <view class="header-right" @click="showGroupModal = true">
                        <view class="btn-text">切换</view>
                        <van-icon name="arrow" />
                    </view>
                </view>
                <view class="group-footer">
                    <view class="footer-info">
                        公众号名称：{{ groupInfo.webapp }}
                    </view>
                    <view class="footer-line"></view>
                    <view class="footer-info">
                        上级经销商：{{ groupInfo.dealer }}
                    </view>
                </view>
            </view>
        </BannerContainer> -->
        <BannerContainer :isShowTitle="false">
            <view class="order-banner" @click="handleNav">
                <image :src="order_null" mode="aspectFit"></image>
                <view class="banner-btn" v-if="_token">
                    <text>+</text>
                    <text>创建订单</text>
                </view>
                <view class="banner-btn" v-else>
                    登陆创建订单
                </view>
            </view>
        </BannerContainer>
        <view class="footer-box" v-if="_token">
            <template v-for="(item, index) in btnList" :key="item.key">
                <view v-if="item.isShow" class="btn" :style="{ backgroundImage: item.bgColor }" 
                    @click="jumpToUrl(item.key, { placeOrder: 1 })">
                    <view class="btn-label">{{ item.label }}</view>
                    <image :src="item.icon" mode="aspectFit" class="btn-icon"></image>
                </view>
            </template>
        </view>
        <GroupModal @refresh="getGroupInfo" :selectKey="groupInfo.id" v-model:show="showGroupModal"></GroupModal>
    </view>
</template>

<script setup lang="ts">
import { ref, watch, computed } from "vue";
import { onLoad } from "@dcloudio/uni-app";
import BannerContainer from "@/components/BannerContainer/index.vue";
import presIcon from "@/static/images/user/orderAgent/pres.png";
import historyIcon from "@/static/images/user/orderAgent/history.png";
import order_null from "@/static/images/order/order_null.png";
import { useCommon } from "@/hooks";
import { userInfoStore } from "@/stores/modules/user";
import GroupModal from "./components/GroupModal/index.vue";
import type { GroupInfo } from "./components/GroupModal/index.vue";
import { storeToRefs } from "pinia";
import { systemStore } from "@/stores/modules/system";
import { StoreTypeEnum } from "@/enum/storeNamesEnum";
import Navigation from "@/components/Navigation/index.vue"
import { useRectInfo } from "@/hooks"
import { switchTab } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";

const { rectInfo } = useRectInfo();
const customStyle = computed(() => {
    const { mBSize, rectbtnHeight, mTSize } = rectInfo.value
    return {
        paddingTop: `${mBSize + rectbtnHeight + mTSize}px`,
    }
})
interface BtnItem {
    label: string,
    icon: string,
    key: 'Order' | 'PrescriptionList',
    bgColor: string,
    isShow: boolean,
}
const { info: userInfo, _token } = storeToRefs(userInfoStore())
const { storeType } = storeToRefs(systemStore())
const { jumpToUrl } = useCommon()
const btnList = ref<BtnItem[]>([
    {
        key: 'Order',
        label: "下单记录",
        icon: historyIcon,
        isShow: true,
        bgColor: "linear-gradient(to right,#FFF4EF 0%, #FFDCD6 100%)",
    },
    {
        key: 'PrescriptionList',
        label: "处方药",
        icon: presIcon,
        isShow: storeType.value == StoreTypeEnum.medicine,
        bgColor: "linear-gradient(to right,#EDF6FF 0%, #CDE5FF 100%)",
    }
])
const initGroupParams = {
    id: "",
    webapp: '',
    dealer: '',
    name: '',
}
const groupInfo = ref<GroupInfo>({ ...initGroupParams })
const showGroupModal = ref<boolean>(false)
const getGroupInfo = (info: GroupInfo) => {
    if (info?.id) {
        groupInfo.value = { ...info }
        return
    }
    groupInfo.value = { ...initGroupParams }
}
const handleNav = () => {
    if (_token.value) {
        jumpToUrl('OrderSupplementary')
    } else {
        jumpToUrl('Login')
    }
}
watch(() => storeType.value, (val) => {
    btnList.value.forEach(item => {
        if (item.key == 'PrescriptionList') {
            if (val == StoreTypeEnum.medicine) {
                item.isShow = true
            } else {
                item.isShow = false
            }
        }
    })
})

const arrowLeftHander = () => {
    switchTab({
        url:RouteName.User
    })
}
</script>

<style scoped lang="scss">
.order-agent {
    width: 100vw;
    height: 100vh;
    box-sizing: border-box;
    padding: 20rpx;
    margin-top: 20rpx;
    background-color: #f5f5f5;

    .group-warp {
        .group-header {
            display: flex;
            align-items: center;
            margin-bottom: 8rpx;
            color: #333333;
            justify-content: space-between;
            font-size: 28rpx;

            .header-right {
                display: flex;
                align-items: center;

                .btn-text {
                    color: #999999;
                }
            }
        }

        .group-footer {
            font-size: 24rpx;
            color: #666666;
            display: flex;
            flex-wrap: wrap;
            align-items: center;

            .footer-info {
                word-break: break-all;
            }

            .footer-line {
                width: 2rpx;
                height: 8rpx;
                background-color: #EEEEEE;
                margin: 0 4rpx;
            }
        }
    }

    .order-banner {
        border-radius: 20rpx;
        border: 2rpx dashed var(--primary-color);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;

        image {
            width: 520rpx;
            height: 520rpx;
        }

        .banner-btn {
            text-align: center;
            color: var(--primary-color);
            font-size: 28rpx;
            margin-bottom: 30rpx;
        }
    }

    .footer-box {
        margin-top: 16rpx;
        width: 100%;
        display: flex;
        justify-content: space-between;
        gap: 16rpx;

        .btn {
            font-weight: bold;
            color: #666;
            font-size: 32rpx;
            padding: 24rpx 40rpx;
            display: flex;
            align-items: center;
            justify-content: space-between;
            border-radius: 20rpx;
            //width: 343rpx;
            flex: 1;

            image {
                width: 96rpx;
                height: 96rpx;
            }
        }
    }
}
</style>