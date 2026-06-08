<template>
  <view class="user-page">
    <!-- 顶部渐变区域 -->
    <view class="header-bg" :style="customStyle">
      <view class="header-card" @click="loginFn">
        <!-- 头像 -->
        <view class="avatar-wrap">
          <van-image
            round
            width="128rpx"
            height="128rpx"
            :src="userInfo.img ? userInfo.img : defaultAvatar"
          >
            <van-loading slot="loading" type="spinner" size="20" vertical />
          </van-image>
        </view>
        <!-- 昵称 -->
        <view class="nickname">{{ userInfo.nickname ? userInfo.nickname : "点击登录" }}</view>
        <!-- 客服按钮 -->
        <button class="contact-btn" open-type="contact">
          <image :src="contact" mode="scaleToFill" />
          <text>客服</text>
        </button>
      </view>
    </view>

    <!-- 等级 -->
    <view v-if="isUseLevel" class="level-wrap">
      <userLevel :presentLevel="presentLevel" />
    </view>

    <!-- 内容卡片区 -->
    <view class="content-cards">
      <!-- 我的订单 -->
      <view class="card">
        <view class="card-header" @click="jumpTo(RouteName.Order, { active: 0 })">
          <text class="card-title">我的订单</text>
          <view class="card-more">
            <text>全部</text>
            <van-icon name="arrow" color="#999" />
          </view>
        </view>
        <recipeHint />
        <view class="order-grid">
          <view
            v-for="(item, index) in orderItems"
            :key="index"
            class="order-item"
            @click="jumpTo(item.url, item.props)"
          >
            <view class="order-icon">
              <image :src="item.img" mode="scaleToFill" />
              <view v-if="item.count != 0" class="badge">{{ item.count }}</view>
            </view>
            <text class="order-label">{{ item.name }}</text>
          </view>
        </view>
      </view>

      <!-- 我的服务 -->
      <view class="card">
        <view class="card-header">
          <text class="card-title">我的服务</text>
        </view>
        <view class="service-grid">
          <view
            v-for="(item, index) in serviceItems"
            :key="index"
            class="service-item"
            @click="jumpTo(item.url, item.props)"
          >
            <view class="service-icon">
              <image :src="item.img" mode="scaleToFill" />
              <view v-if="item.count" class="badge">{{ item.count }}</view>
            </view>
            <text class="service-label">{{ item.name }}</text>
          </view>
        </view>
      </view>

      <!-- 更多功能（列表式） -->
      <view class="card more-card">
        <view
          v-for="(item, index) in moreItems"
          :key="index"
          class="more-item"
          @click="item.url ? jumpTo(item.url) : openPopup()"
        >
          <view class="more-left">
            <image class="more-icon" :src="item.img" mode="scaleToFill" />
            <text class="more-text">{{ item.name }}</text>
          </view>
          <van-icon name="arrow" color="#c9cdd4" />
        </view>
      </view>
    </view>

    <Tabbar />
  </view>

  <!-- 联系我们弹窗 -->
  <van-popup :show="showPopup" round position="bottom">
    <view class="popup-body">
      <view class="popup-phone" @click="callPhone">{{ phone }}</view>
      <view class="popup-cancel" @click="showPopup = false">取消</view>
    </view>
  </van-popup>
</template>

<script lang="ts" setup>
import { ref, reactive, computed, watch } from "vue";
import { onLoad, onShow } from "@dcloudio/uni-app";
import type { ItemInfo } from "./types";
import {
  getUserInfo,
  getPres,
  getCountMyOrders,
  getCountPrescribed,
} from "@/services/api/user";
import { getContactUs } from "@/services/api/system";
import { useUserInfoStoreWithoutSetup } from "@/stores/modules/user";
import defaultAvatar from "@/static/images/user/defaultAvatar.jpg";
import { navigateTo, switchTab } from "@/routes/utils/navigateUtils";
import { RouteName } from "@/routes/enums/routeNameEnum";
import { UserType, IsDistributor, isBindPhysType } from "@/enum/userTypeEnum";
import { storeToRefs } from "pinia";
import { systemStore } from "@/stores/modules/system";
import userLevel from "./components/userLevel.vue";
import { useLevel } from "@/pages/IntegralHome/hooks";
import { routesMap } from "@/routes/maps";
import Tabbar from "@/components/Tabbar/index.vue";
import recipeHint from "./components/recipeHint.vue";
import { useTabbar } from "@/components/Tabbar/hooks/useTabbar";
import contact from "@/static/images/user/contact.png";
import { StoreTypeEnum } from "@/enum/storeNamesEnum";
import { useMessages } from "@/hooks/S/useMessage";
import {useRectInfo} from "@/hooks";

const { createMessageError, createMessageWarning } = useMessages();
const { setSelectedTabKey, setTabbarDisplay } = useTabbar();
const { presentLevel, isUseLevel } = useLevel();
const userStore = useUserInfoStoreWithoutSetup();
const { info: _userInfo, token } = storeToRefs(userStore);
const { getStoreType, isUsingDistribution, storeType, isAfterSaleEnabled, isMedicalModuleShow } = storeToRefs(systemStore());
const { getRectSizeInfo, rectInfo } = useRectInfo();
const userInfo = reactive({ nickname: "", id: "", img: "" });

onLoad(() => { getRectSizeInfo(); });

onShow(() => {
  if (userStore.token) {
    getUserInfoFn();
    getOrderCount();
  } else {
    userInfo.nickname = "点此登录";
  }
  setSelectedTabKey(routesMap[RouteName.User].path);
  setTabbarDisplay(true);
});

const getUserInfoFn = () => {
  getUserInfo().then((res) => {
    userInfo.nickname = res.nickname;
    userInfo.id = res.id;
    userInfo.img = res.img;
    userStore.setUserInfo(res);
  }).catch((err) => {
    uni.showToast({ title: err.data?.message || "获取个人信息失败", icon: "none" });
  });
};

const customStyle = computed(() => ({
  marginTop: `${rectInfo.value.mTSize + rectInfo.value.rectbtnHeight}px`,
}));

const orderCount = reactive({
  pendingPaymentCount: 0,
  toBeShippedCount: 0,
  toBeReceivedCount: 0,
  afterSale: 0,
});

const getOrderCount = () => {
  getCountMyOrders().then((res) => {
    Object.assign(orderCount, res);
  }).catch((err) => {
    uni.showToast({ title: err.data?.message || "获取订单数量失败", icon: "none" });
  });
};

const orderItems = computed((): ItemInfo[] => [
  { img: "../../static/images/user/waitPay.png", name: "待付款", url: RouteName.Order, props: { active: 1 }, count: orderCount.pendingPaymentCount, isShow: true },
  { img: "../../static/images/user/waitConsign.png", name: "待发货", url: RouteName.Order, props: { active: 2 }, count: orderCount.toBeShippedCount, isShow: true },
  { img: "../../static/images/user/waitGather.png", name: "待收货", url: RouteName.Order, props: { active: 3 }, count: orderCount.toBeReceivedCount, isShow: true },
  { img: "../../static/images/user/afterSale.png", name: "退款/售后", url: RouteName.Order, props: { active: 4 }, count: orderCount.afterSale, isShow: isAfterSaleEnabled.value },
]);

const serviceItems = computed(() => [
 { img: "../../static/images/user/setting.png", name: "设置", url: RouteName.UserSettings, count: 0, isShow: true },
]);
const moreItems = computed(() => [
  { img: "../../static/images/user/organization.png", name: "经营资质", url: RouteName.BusinessQualification, isShow: true },
  { img: "../../static/images/user/AboutUs.png", name: "联系我们", isShow: true },
  { img: "../../static/images/user/relation.png", name: "关于我们", url: RouteName.AboutUs, isShow: true },
  { img: "../../static/images/user/complaint.png", name: "投诉", url: RouteName.Complaint, isShow: true },
]);

const jumpTo = (url: RouteName | "toast", props?: Record<string, string | number>): void => {
  if (url !== "toast") {
    if (url == RouteName.IntegralHome) { switchTab({ url }); return; }
    navigateTo({ url, props });
  } else {
    uni.showToast({ title: "开发中...", icon: "none" });
  }
};

const loginFn = () => {
  if (!userStore.token) navigateTo({ url: RouteName.Login });
};

const showPopup = ref(false);
const phone = ref("");
const openPopup = async () => {
  try {
    const res = await getContactUs();
    if (Boolean(res) && res !== "0") { phone.value = res; }
    else { return createMessageWarning("暂未配置联系方式"); }
  } catch (error) { createMessageError(error); }
  showPopup.value = true;
};
const callPhone = () => { wx.makePhoneCall({ phoneNumber: phone.value }); };

watch(() => _userInfo.value.type, () => {
  serviceItems.value.forEach((item) => {
    if (item.name == "代下单") item.isShow = _userInfo.value.type == UserType.GroupMgr;
  });
});
watch(() => getStoreType.value, (val) => {
  serviceItems.value.forEach((item) => {
    if (item.name == "用药人") item.isShow = val;
  });
});
watch(() => token.value, (newV) => {
  const targer = serviceItems.value.find((item) => item.name === "积分");
  targer.url = newV ? RouteName.IntegralHome : RouteName.Login;
}, { immediate: true });
</script>

<style scoped lang="scss">
@import "@/components/Tabbar/style.scss";

.user-page {
  height: calc(100vh - $tabber-height);
  overflow-y: auto;
  background: #f5f6fa;
}

/* ===== 顶部渐变背景 ===== */
.header-bg {
  background: linear-gradient(135deg, #4bb0ff 0%, #3388ee 60%, #2266cc 100%);
  padding: 32rpx 32rpx 80rpx;
  position: relative;
  .header-card {
    display: flex;
    align-items: center;
    background: #fff;
    border-radius: 24rpx;
    padding: 32rpx;
    box-shadow: 0 8rpx 32rpx rgba(0, 0, 0, 0.08);
    position: relative;
    .avatar-wrap {
      flex-shrink: 0;
      margin-right: 24rpx;
    }
    .nickname {
      flex: 1;
      font-size: 34rpx;
      font-weight: bold;
      color: #333;
    }
    .contact-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      background: transparent;
      border: none;
      padding: 0;
      margin: 0;
      font-size: 22rpx;
      color: #666;
      line-height: 1.3;
      &::after { border: none; }
      image {
        width: 44rpx;
        height: 44rpx;
      }
    }
  }
}

/* ===== 等级 ===== */
.level-wrap {
  padding: 0 32rpx;
  margin-top: -40rpx;
  position: relative;
  z-index: 2;
}

/* ===== 内容卡片区 ===== */
.content-cards {
  padding: 20rpx 32rpx;
  padding-bottom: calc(24rpx + env(safe-area-inset-bottom));
}

.card {
  background: #fff;
  border-radius: 20rpx;
  padding: 28rpx 0;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.04);
  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 28rpx 20rpx;
    border-bottom: 1rpx solid #f5f5f5;
    .card-title {
      font-size: 30rpx;
      font-weight: bold;
      color: #333;
    }
    .card-more {
      display: flex;
      align-items: center;
      text {
        font-size: 26rpx;
        color: #999;
        margin-right: 4rpx;
      }
    }
  }
}

/* ===== 订单网格 ===== */
.order-grid {
  display: flex;
  justify-content: space-around;
  padding: 24rpx 12rpx 8rpx;
  .order-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 25%;
    .order-icon {
      position: relative;
      width: 56rpx;
      height: 56rpx;
      image { width: 100%; height: 100%; }
      .badge {
        position: absolute;
        top: -10rpx;
        right: -16rpx;
        min-width: 28rpx;
        height: 28rpx;
        line-height: 28rpx;
        padding: 0 6rpx;
        background: #ee0a24;
        color: #fff;
        font-size: 20rpx;
        border-radius: 28rpx;
        text-align: center;
      }
    }
    .order-label {
      font-size: 24rpx;
      color: #333;
      margin-top: 8rpx;
    }
  }
}

/* ===== 服务网格 ===== */
.service-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  padding: 20rpx 12rpx 8rpx;
  .service-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 12rpx 0;
    .service-icon {
      position: relative;
      width: 56rpx;
      height: 56rpx;
      image { width: 100%; height: 100%; }
      .badge {
        position: absolute;
        top: -10rpx;
        right: -16rpx;
        min-width: 28rpx;
        height: 28rpx;
        line-height: 28rpx;
        padding: 0 6rpx;
        background: #ee0a24;
        color: #fff;
        font-size: 20rpx;
        border-radius: 28rpx;
        text-align: center;
      }
    }
    .service-label {
      font-size: 24rpx;
      color: #333;
      margin-top: 8rpx;
      text-align: center;
    }
  }
}

/* ===== 更多功能（列表式） ===== */
.more-card {
  padding: 8rpx 0;
  .more-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 24rpx 28rpx;
    border-bottom: 1rpx solid #f5f5f5;
    &:last-child { border-bottom: none; }
    .more-left {
      display: flex;
      align-items: center;
      .more-icon {
        width: 40rpx;
        height: 40rpx;
        margin-right: 20rpx;
        flex-shrink: 0;
      }
      .more-text {
        font-size: 28rpx;
        color: #333;
      }
    }
  }
}
</style>

<style lang="scss">
page {
  height: 100%;
  background: #f5f6fa;
}
.popup-body {
  padding: 24rpx;
  .popup-phone {
    height: 80rpx;
    line-height: 80rpx;
    text-align: center;
    font-size: 32rpx;
    color: #4bb0ff;
    border-bottom: 2rpx solid #eee;
  }
  .popup-cancel {
    height: 80rpx;
    line-height: 80rpx;
    text-align: center;
    font-size: 32rpx;
    color: #333;
  }
}
</style>
