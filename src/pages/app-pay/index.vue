<template>
  <view class="app-pay">
    <van-nav-bar title="订单支付" />
    <view class="pay-body" v-if="orderData">
      <!-- 商品信息（内联，避免主包引用分包组件） -->
      <view class="details-message">
        <view class="details-title" style="margin-bottom: 20rpx">商品信息</view>
        <van-row v-for="(item, index) in orderData.orderItemDTOList" :key="index">
          <van-col span="5">
            <van-image radius="16rpx" width="112rpx" fit="contain" height="112rpx" :src="item.productImgPath" />
          </van-col>
          <van-col span="19">
            <van-row>
              <van-col :span="isIntegral == '1' ? 14 : 18">
                <text class="details-top-r no-break">{{ productStr(item) }}</text>
              </van-col>
              <van-col :span="isIntegral == '1' ? 10 : 6" style="text-align: right;">
                <text v-if="isIntegral == '1'" class="details-top-l" style="white-space: nowrap;">{{ (item.exchangePoints || 0) + (item.exchangePrice ? '积分+￥' + item.exchangePrice / 100 : '积分') }}</text>
                <text v-else class="details-top-l">￥{{ (item.couponAfterPrice || item.price) / 100 }}</text>
              </van-col>
            </van-row>
            <van-row>
              <van-col span="18">
                <text class="details-desc no-break">{{ item.specName }}</text>
              </van-col>
              <van-col span="6" style="float: right">
                <text class="details-desc">X{{ item.count }}</text>
              </van-col>
            </van-row>
          </van-col>
        </van-row>
        <van-row>
          <van-col span="24">
            <view v-if="orderData.status === OrderStatusEnum.Unpaid" class="details-price" style="float: right">待付款￥{{ orderData.money / 100 }}</view>
            <view v-else-if="orderData.status === OrderStatusEnum.Cancel" class="details-price" style="float: right">合计￥{{ orderData.money / 100 }}</view>
            <view v-else class="details-price" style="float: right;">实付款￥{{ orderData.money / 100 }}</view>
          </van-col>
        </van-row>
      </view>
      <view class="pay-action">
        <van-button type="primary" block @click="showPayPopup = true">立即支付</van-button>
      </view>
    </view>
    <view v-else class="loading">
      <van-loading size="48rpx" color="#1989fa">加载中...</van-loading>
    </view>

    <!-- 支付弹窗 -->
    <van-popup :show="showPayPopup" round position="bottom" closeable @close="onPopupClose">
      <view class="pay-popup">
        <view class="popup-title">确认支付</view>
        <view class="popup-amount">￥{{ payAmountText }}</view>
        <view class="popup-tip">请使用微信完成支付</view>
        <van-button type="primary" block :loading="paying" @click="doPay">立即支付</van-button>
      </view>
    </van-popup>
  </view>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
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
  // 恢复小程序原 token（本次支付借用的 App token 不残留）
  if (originalToken) {
    userStore.setToken(originalToken)
  }
  wx.navigateBackMiniProgram({
    extraData: { from: 'app-pay', payStatus, orderCode: orderCode.value },
    fail: () => {
      uni.showToast({ title: '请手动返回App', icon: 'none' })
    },
  })
}
</script>

<style lang="scss" scoped>
.app-pay {
  min-height: 100vh;
  background: #f8f8f8;
  padding-bottom: 40rpx;

  .pay-body {
    padding-top: 20rpx;
  }

  .pay-action {
    padding: 40rpx 24rpx;
  }

  .loading {
    display: flex;
    justify-content: center;
    padding-top: 200rpx;
  }
}

.pay-popup {
  padding: 48rpx 32rpx 60rpx;
  text-align: center;

  .popup-title {
    font-size: 32rpx;
    font-weight: bold;
    color: #333;
    margin-bottom: 32rpx;
  }

  .popup-amount {
    font-size: 64rpx;
    font-weight: bold;
    color: #ff4d00;
    margin-bottom: 16rpx;
  }

  .popup-tip {
    font-size: 24rpx;
    color: #999;
    margin-bottom: 40rpx;
  }
}

/* 商品信息（内联自 OrderGoodsList） */
.details-message {
  background-color: #FFFFFF;
  border-radius: 20rpx;
  padding: 16rpx 24rpx;
  margin: 20rpx 24rpx;

  .details-title {
    font-weight: bold;
    font-size: 32rpx;
    color: #333333;
    line-height: 40rpx;
  }

  .details-top-r {
    font-weight: bold;
    font-size: 24rpx;
    color: #333333;
    line-height: 28rpx;
  }

  .details-top-l {
    font-weight: bold;
    font-size: 24rpx;
    color: #333333;
    line-height: 28rpx;
  }

  .details-desc {
    font-weight: 400;
    font-size: 24rpx;
    color: #999999;
    line-height: 28rpx;
  }

  .details-price {
    font-weight: bold;
    font-size: 28rpx;
    color: #333333;
    line-height: 33rpx;
  }
}
</style>
