<template>
  <view class="app-pay">
    <van-nav-bar title="订单支付" left-arrow @click-left="goHome" />
    <view class="pay-body" v-if="orderData">
      <!-- 商品信息（内联，避免主包引用分包组件） -->
      <view class="details-message">
        <view class="details-title">商品信息</view>
        <view class="details-list">
          <view class="details-item" v-for="(item, index) in orderData.orderItemDTOList" :key="index">
            <view class="details-item-left">
              <image class="details-img" mode="aspectFill" :src="item.productImgPath" />
            </view>
            <view class="details-item-middle">
              <text class="details-name no-break">{{ productStr(item) }}</text>
              <text class="details-spec no-break">{{ item.specName }}</text>
            </view>
            <view class="details-item-right">
              <view class="details-price-row">
                <text class="price-symbol">¥</text>
                <text class="price-int">{{ formatPriceInt(item) }}</text>
                <text class="price-decimal">.{{ formatPriceDec(item) }}</text>
              </view>
              <text class="details-count">x{{ item.count }}</text>
            </view>
          </view>
        </view>
        <view class="details-total">
          <text class="total-label" v-if="orderData.status === OrderStatusEnum.Unpaid">待付款</text>
          <text class="total-label" v-else-if="orderData.status === OrderStatusEnum.Cancel">合计</text>
          <text class="total-label" v-else>实付款</text>
          <view class="total-amount">
            <text class="total-symbol">¥</text>
            <text class="total-int">{{ formatTotalInt() }}</text>
            <text class="total-decimal">.{{ formatTotalDec() }}</text>
          </view>
        </view>
      </view>
      <view class="pay-action">
        <van-button v-if="!paySuccess" custom-style="background: #4D9CFD; border: none; border-radius: 24rpx; height: 100rpx; font-size: 36rpx; font-weight: 500;" type="primary" block @click="showPayPopup = true">立即支付</van-button>
        <button v-if="paySuccess" open-type="launchApp" app-parameter="from=app-pay&action=back" class="back-app-btn">返回APP</button>
      </view>
    </view>
    <view v-else class="loading">
      <van-loading size="48rpx" color="#1989fa">加载中...</van-loading>
    </view>

   <!-- 支付弹窗 -->
    <van-popup v-if="!paySuccess" :show="showPayPopup" round position="bottom" closeable @close="onPopupClose">
      <view class="pay-popup">
        <view class="popup-header">
          <text class="popup-title">确认支付</text>
        </view>
        <view class="popup-body">
          <view class="popup-amount-row">
            <text class="popup-amount-symbol">¥</text>
            <text class="popup-amount-number">{{ payAmountText }}</text>
          </view>
          <text class="popup-tip">请使用微信完成支付</text>
        </view>
        <view class="popup-footer">
          <van-button custom-style="background: #4D9CFD; color: #FFFFFF; border: none; border-radius: 24rpx; height: 100rpx; font-size: 36rpx; font-weight: 600;" block :loading="paying" @click="doPay">立即支付</van-button>
        </view>
      </view>
    </van-popup>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad, onBackPress } from '@dcloudio/uni-app'
import { GetOrder } from '@/services/api/Order'
import { WXPay, GetRequestNo } from '@/services/api/payment'
import { userInfoStore } from '@/stores/modules/user'

/** 订单状态枚举（内联，避免主包引用分包模块） */
const OrderStatusEnum = {
  Unpaid: 1,
  WaitDeliver: 2,
  WaitForReceiving: 3,
  Finished: 4,
  Cancel: 5,
} as const

/** 拼接商品名称（内联自 Order/hooks/order.ts 的 productStr） */
const productStr = (item: any) => {
  if (!item.productFrontName) {
    return item.productName
  } else {
    if (item.type == 1) {
      return `[${item.productFrontName}]${item.productName}${item.specName}`
    } else {
      return item.productFrontName
    }
  }
}

/** 格式化商品价格 - 整数部分 */
const formatPriceInt = (item: any): string => {
  const price = (item.couponAfterPrice || item.price || 0) / 100
  return Math.floor(price).toString()
}

/** 格式化商品价格 - 小数部分 */
const formatPriceDec = (item: any): string => {
  const price = (item.couponAfterPrice || item.price || 0) / 100
  return price.toFixed(2).split('.')[1]
}

/** 格式化总金额 - 整数部分 */
const formatTotalInt = (): string => {
  const money = orderData.value?.money || 0
  return Math.floor(money / 100).toString()
}

/** 格式化总金额 - 小数部分 */
const formatTotalDec = (): string => {
  const money = orderData.value?.money || 0
  return (money / 100).toFixed(2).split('.')[1]
}

/**
 * App 支付中转页（被 packages/store App 端 launchMiniProgram 拉起）
 *
 * 方案2：app-pay 自调 WXPay，规避 appid 绑定。
 * 流程：onLoad 收 orderCode/amount/payType/isIntegral/token → setToken → GetOrder 展示订单
 *      → 支付弹窗 → WXPay 自取 paySign → requestPayment → navigateBackMiniProgram 回传
 * App 侧 OrderDetails onShow 延迟轮询支付状态（queryPayStatusOnly）。
 */
const userStore = userInfoStore()
const orderCode = ref('')
const payType = ref<number>(0)
const amount = ref<string>('0.00')
const isIntegral = ref<string>('0')
const orderData = ref<any>(null)
const showPayPopup = ref(false)
const paying = ref(false)
const paySuccess = ref(false)
// 备份小程序原 token，支付完成恢复（避免污染小程序全局登录态）
let originalToken: string | null = null

const payAmountText = computed(() => {
  if (amount.value && amount.value !== '0.00') return amount.value
  return orderData.value?.money ? (orderData.value.money / 100).toFixed(2) : '0.00'
})

onLoad(async (options: any) => {
  orderCode.value = options?.orderCode || ''
  amount.value = options?.amount || '0.00'
  payType.value = Number(options?.payType) || 0
  isIntegral.value = options?.isIntegral || '0'
  // 备份原 token（支付完成恢复，避免污染小程序全局）
  originalToken = userStore.token
  // 替换 token：仅当 App 传入 token 与当前不一致时才写入（一致不处理）
  if (options?.token && options.token !== userStore.token) {
    userStore.setToken(options.token)
  }
  // 同步 App 用户信息（保持 store 一致）
  if (options?.userInfo) {
    try {
      userStore.setUserInfo(JSON.parse(options.userInfo))
    }
    catch (e) {
      console.error('[app-pay] userInfo 解析失败', e)
    }
  }
  await loadOrder()
  // 订单加载成功后再弹出支付确认（失败时不弹，避免空订单 + 弹窗）
  if (orderData.value) {
    showPayPopup.value = true
  }
})

/** 返回商城首页 */
const goHome = () => {
  uni.switchTab({ url: '/pages/Home/index' })
}

/**
 * 拦截返回操作（物理返回键/右滑手势）
 * - 已支付成功 → 直接回首页
 * - 未支付 → 弹确认框，确认后回首页，取消留在当前页
 * - 支付中 → 不拦截，避免打断支付流程
 */
onBackPress(() => {
  if (paying.value) return false // 支付中不拦截
  if (paySuccess.value) {
    goHome()
    return true
  }
  // 未支付：弹确认框
  uni.showModal({
    title: '提示',
    content: '当前支付未完成，是否退出支付？',
    confirmText: '退出',
    cancelText: '继续支付',
    success: (res) => {
      if (res.confirm) goHome()
    },
  })
  return true // 阻止默认返回行为，等用户确认
})

const loadOrder = async () => {
  if (!orderCode.value) return
  try {
    const res = await GetOrder({ orderCode: orderCode.value })
    orderData.value = res
  }
  catch (e: any) {
    uni.showToast({ title: `订单加载失败：${e?.message || e}`, icon: 'none' })
  }
}

const onPopupClose = () => {
  showPayPopup.value = false
  // 关闭弹窗视为取消，回传 App（App 订单详情保持待付款）
  backToApp('cancel')
}

const doPay = async () => {
  if (paying.value) return
  paying.value = true
  try {
    // 1. 获取幂等 requestNo
    const requestNo = await GetRequestNo()
    // 2. 调 WXPay 拿预支付参数（小程序后端用小程序 appid 下单）
    const res: any = await WXPay({ orderCode: orderCode.value, payType: payType.value }, requestNo)
    const payParams = res?.response
    if (!payParams?.paySign) {
      throw new Error('未获取到支付参数')
    }
    // 3. 调起微信支付（注意后端字段 packageVal → requestPayment 的 package）
    await new Promise<void>((resolve, reject) => {
      wx.requestPayment({
        timeStamp: payParams.timeStamp,
        nonceStr: payParams.nonceStr,
        package: payParams.packageVal,
        signType: payParams.signType,
        paySign: payParams.paySign,
        success: () => resolve(),
        fail: (err: any) => reject(err),
      })
    })
    uni.showToast({ title: '支付成功', icon: 'success' })
    backToApp('success')
  }
  catch (e: any) {
    console.error('[app-pay] 支付失败', e)
    const isCancel = e?.errMsg?.includes('cancel')
    if (isCancel) {
      // 用户取消微信支付，留在弹窗允许重试，不回传
      uni.showToast({ title: '已取消支付', icon: 'none' })
    }
    else {
      uni.showToast({ title: `支付失败：${e?.errMsg || e?.message || e}`, icon: 'none' })
      backToApp('fail')
    }
  }
  finally {
    paying.value = false
  }
}

/** 回传 App 并返回（App 主依赖 OrderDetails onShow 轮询，extraData 为辅） */
const backToApp = (payStatus: string) => {
  if (payStatus === 'success') {
    paySuccess.value = true
  }
  // 恢复小程序原 token（本次支付借用的 App token 不残留）
  if (originalToken) {
    userStore.setToken(originalToken)
  }
  // wx.navigateBackMiniProgram({
  //   extraData: { from: 'app-pay', payStatus, orderCode: orderCode.value },
  //   fail: () => {
  //     uni.showToast({ title: '请手动返回App', icon: 'none' })
  //   },
  // })
}
</script>

<style lang="scss" scoped>
.app-pay {
  min-height: 100vh;
  background: #f8f8f8;

  :deep(.van-nav-bar__arrow) {
    font-size: 40rpx !important;
    color: #000000 !important;
  }

  .pay-body {
    padding-top: 20rpx;
  }

  .pay-action {
    padding: 60rpx 30rpx;

    .back-app-btn {
      margin-top: 24rpx;
      height: 88rpx;
      line-height: 88rpx;
      text-align: center;
      font-size: 32rpx;
      color: #323233;
      background: #fff;
      border: 2rpx solid #ebedf0;
      border-radius: 8rpx;
    }
  }

  .loading {
    display: flex;
    justify-content: center;
    padding-top: 200rpx;
  }
}

.pay-popup {
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));

  .popup-header {
    text-align: center;
    padding-top: 40rpx;

    .popup-title {
      font-size: 36rpx;
      font-weight: 600;
      color: #2E3233;
      line-height: 50rpx;
    }
  }

  .popup-body {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 56rpx 30rpx 80rpx;

    .popup-amount-row {
      display: flex;
      align-items: baseline;
      justify-content: center;
    }

    .popup-amount-symbol {
      font-size: 56rpx;
      font-weight: 700;
      color: #2E3233;
      line-height: 72rpx;
    }

    .popup-amount-number {
      font-size: 112rpx;
      font-weight: 700;
      color: #2E3233;
      line-height: 112rpx;
    }

    .popup-tip {
      font-size: 32rpx;
      color: #5B6466;
      line-height: 44rpx;
      margin-top: 8rpx;
    }
  }

  .popup-footer {
    padding: 0 30rpx;
  }
}


/* 商品信息卡片（按设计稿重构） */
.details-message {
  background-color: #FFFFFF;
  border-radius: 24rpx;
  margin: 18rpx 30rpx;
  padding: 30rpx 24rpx;

  .details-title {
    font-size: 32rpx;
    font-weight: 500;
    color: #333333;
    line-height: 44rpx;
    margin-bottom: 20rpx;
  }

  .details-list {
    .details-item {
      display: flex;
      flex-direction: row;
      align-items: stretch;

      & + .details-item {
        margin-top: 20rpx;
        padding-top: 20rpx;
        border-top: 1rpx solid #f5f5f5;
      }
    }

    .details-item-left {
      flex-shrink: 0;
      margin-right: 20rpx;

      .details-img {
        width: 160rpx;
        height: 160rpx;
        border-radius: 12rpx;
      }
    }

    .details-item-middle {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
      padding: 4rpx 0;

      .details-name {
        font-size: 30rpx;
        font-weight: 500;
        color: #333333;
        line-height: 42rpx;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 1;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .details-spec {
        font-size: 28rpx;
        color: #999999;
        line-height: 40rpx;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 1;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .details-item-right {
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: flex-end;
      padding-left: 16rpx;
      padding: 4rpx 0;

      .details-price-row {
        display: flex;
        align-items: baseline;
        white-space: nowrap;

        .price-symbol {
          font-size: 28rpx;
          font-weight: 700;
          color: #333333;
          line-height: 36rpx;
          font-family: DIN Pro-Bold, sans-serif;
        }

        .price-int {
          font-size: 36rpx;
          font-weight: 700;
          color: #333333;
          line-height: 36rpx;
          font-family: DIN Pro-Bold, sans-serif;
        }

        .price-decimal {
          font-size: 28rpx;
          font-weight: 700;
          color: #333333;
          line-height: 36rpx;
          font-family: DIN Pro-Bold, sans-serif;
        }
      }

      .details-count {
        font-size: 28rpx;
        color: #999999;
        line-height: 40rpx;
      }
    }
  }

  .details-total {
    display: flex;
    justify-content: flex-end;
    align-items: baseline;
    margin-top: 20rpx;

    .total-label {
      font-size: 28rpx;
      color: #333333;
      line-height: 40rpx;
      margin-right: 12rpx;
    }

    .total-amount {
      display: flex;
      align-items: baseline;

      .total-symbol {
        font-size: 32rpx;
        font-weight: 700;
        color: #333333;
        line-height: 44rpx;
        font-family: DIN Pro-Bold, sans-serif;
      }

      .total-int {
        font-size: 44rpx;
        font-weight: 700;
        color: #333333;
        line-height: 44rpx;
        font-family: DIN Pro-Bold, sans-serif;
      }

      .total-decimal {
        font-size: 32rpx;
        font-weight: 700;
        color: #333333;
        line-height: 44rpx;
        font-family: DIN Pro-Bold, sans-serif;
      }
    }
  }
}

/* 文本省略通用 */
.no-break {
  word-break: break-all;
}
</style>
