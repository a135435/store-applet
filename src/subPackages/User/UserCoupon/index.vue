<template>
	<view class="coupon-page">
		<van-tabs
			:active="active"
			line-width="24rpx"
			color="#fb4e5f"
			title-active-color="#333333"
			title-inactive-color="#999999"
			line-height="4rpx"
			@change="onChange"
		>
			<van-tab v-for="tab in tabs" :key="tab.status" :title="tab.title">
				<scroll-view
					v-if="token && couponList.length"
					scroll-y
					class="coupon-scroll"
					@scrolltolower="handleLoad"
				>
					<view class="coupon-list">
						<view v-for="(item, index) in couponList" :key="item.customerCouponId || item.id || index" class="coupon-wrapper">
							<view class="coupon-card" :class="{ disabled: isDisabledCard }">
								<view class="coupon-tag">{{ getTagText(item) }}</view>
								<view class="coupon-left">
									<view class="amount-wrap">
										<text class="symbol">¥</text>
										<text class="amount">{{ formatDiscountAmount(item) }}</text>
									</view>
									<view class="scope">{{ getScopeText(item) }}</view>
								</view>
								<view class="coupon-holes">
									<view class="hole hole-top"></view>
									<view class="hole-line"></view>
									<view class="hole hole-bottom"></view>
								</view>
								<view class="coupon-right">
									<view class="info">
										<text class="name">{{ formatCouponName(item) }}</text>
										<text class="date">有效期至 {{ formatDateOnly(item.effectiveEndDate) }}</text>
										<text class="desc">{{ formatDesc(item) }}</text>
									</view>
									<image v-if="statusStamp" class="status-stamp" :src="statusStamp" mode="widthFix" />
								</view>
							</view>
						</view>
					</view>
					<view class="coupon-footer" v-if="showNoMore">
						<text class="no-more">没有更多券了</text>
						<view class="rule" @click="onClickRule">
							<text class="rule-text">优惠券规则</text>
							<van-icon name="info-o" size="12px" color="#fb4e5f" />
						</view>
					</view>
				</scroll-view>
				<view v-else class="empty">
					<view v-if="loading">
						<van-loading size="18px">加载中...</van-loading>
					</view>
					<van-empty v-else-if="token" description="暂无优惠券" :image="couponEmpty" />
					<view v-else class="login-empty">
						<van-empty description="登录后查看优惠券" :image="couponEmpty" />
						<van-button custom-style="padding:0 60rpx" round type="primary" @click="jumpToUrl('Login')">
							登录
						</van-button>
					</view>
				</view>
			</van-tab>
		</van-tabs>
		<CouponRulePopup v-model:show="showRulePopup" :rule-list="ruleList" />
	</view>
</template>

<script setup lang="ts">
import couponExpired from '@/static/images/user/couponExpired.png'
import couponUsed from '@/static/images/user/couponUsed.png'
import couponEmpty from '@/static/images/user/couponEmpty.png'
import CouponRulePopup from './components/couponRulePopup.vue'
import { CouponUseStatusEnum } from '@/enum/userTypeEnum'
import { getUserCoupons } from '@/services/api/user'

import { computed, reactive, ref } from 'vue'
import { onShow, onReachBottom } from '@dcloudio/uni-app'
import { storeToRefs } from 'pinia'
import { userInfoStore } from '@/stores/modules/user'
import { useCommon } from '@/hooks'

type CouponRecord = Record<string, any>

const { token } = storeToRefs(userInfoStore())
const { jumpToUrl } = useCommon()

const tabs = [
	{ title: '可使用', status: CouponUseStatusEnum.NotUsed },
	{ title: '已使用', status: CouponUseStatusEnum.Used },
	{ title: '已过期', status: CouponUseStatusEnum.Expired },
]

const active = ref<number>(0)
const loading = ref<boolean>(false)
const couponList = ref<CouponRecord[]>([])

const pageVO = reactive({
	current: 1,
	size: 20,
	total: 0,
})

const currentStatus = computed<CouponUseStatusEnum>(() => {
	return tabs[active.value]?.status ?? CouponUseStatusEnum.NotUsed
})

const isDisabledCard = computed(() => {
	return currentStatus.value !== CouponUseStatusEnum.NotUsed
})

const statusStamp = computed(() => {
	if (currentStatus.value === CouponUseStatusEnum.Used) return couponUsed
	if (currentStatus.value === CouponUseStatusEnum.Expired) return couponExpired
	return ''
})

const hasMore = computed(() => {
	const total = Number(pageVO.total || 0)
	if (total <= 0) return false
	return couponList.value.length < total
})

const showNoMore = computed(() => {
	return !loading.value && couponList.value.length > 0 && !hasMore.value
})

const showRulePopup = ref<boolean>(false)
const ruleList = [
	'优惠券仅能在使用时间中使用，过期优惠券不允许再使用。',
	'优惠券用于订单后，订单部分退款时，不退优惠券，只有全额退款时，才会退还优惠券。',
	'优惠券的现金抵扣金额以实际为准，面值及名称仅起到优惠券标识作用。',
	'优惠券均由本商城发放使用权及规则解释权均为本商城所有。',
]

onShow(() => {
	onRefresh()
})

onReachBottom(() => {
	handleLoad()
})

function onChange(e: any) {
	active.value = Number(e?.detail?.index ?? 0)
	onRefresh()
}

async function onRefresh() {
	pageVO.current = 1
	pageVO.total = 0
	couponList.value = []
	if (!token.value) return
	await fetchCoupons()
}

async function fetchCoupons() {
	if (loading.value) return
	loading.value = true
	try {
		const resp: any = await getUserCoupons({
			data: {
				useStatus: currentStatus.value,
			},
			pageVO: {
				current: pageVO.current,
				size: pageVO.size,
				total: pageVO.total,
			},
		})

		const records: CouponRecord[] = Array.isArray(resp?.records) ? resp.records : []
		couponList.value = [...couponList.value, ...records]
		pageVO.current = Number(resp?.current ?? pageVO.current)
		pageVO.size = Number(resp?.size ?? pageVO.size)
		pageVO.total = Number(resp?.total ?? pageVO.total)
	} catch (e: any) {
		await uni.showToast({
			title: `获取优惠券失败${e}`,
			icon: 'none',
			duration: 3000,
		})
	} finally {
		loading.value = false
	}
}

function handleLoad() {
	if (!token.value) return
	const currentSize = pageVO.current * pageVO.size
	const shouldIncrement = currentSize < pageVO.total
	if (shouldIncrement) {
		pageVO.current++
		fetchCoupons()
	}
}

function onClickRule() {
	showRulePopup.value = true
}

function formatDiscountAmount(item: CouponRecord) {
	const cents = Number(item?.discountAmount || 0)
	const str = (cents / 100).toFixed(2)
	return str.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')
}

function getTagText(item: CouponRecord) {
	const thresholdCents = Number(item?.useThreshold || 0)
	return thresholdCents > 0 ? '满减' : '直减'
}

function getScopeText(item: CouponRecord) {
	if (item?.applyScope === 1 || !item?.applyScope) return '全部商品可用'
	return '指定商品可用'
}

function formatCouponName(item: CouponRecord) {
	if (item?.couponName) return item.couponName
	const thresholdCents = Number(item?.useThreshold || 0)
	const thresholdStr = (thresholdCents / 100).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')
	const discountStr = formatDiscountAmount(item)
	return thresholdCents > 0 ? `满${thresholdStr}-${discountStr} 优惠券` : `${discountStr}元优惠券`
}

function formatDesc(item: CouponRecord) {
	return item?.desc || item?.description || item?.remark || '本次现金抵扣额度以实际为准'
}

function formatDateOnly(input: any) {
	if (!input) return ''
	const s = String(input)
	const m = s.match(/\d{4}-\d{2}-\d{2}/)
	if (m) return m[0]
	const d = new Date(s)
	if (Number.isNaN(d.getTime())) return s
	const y = d.getFullYear()
	const mo = String(d.getMonth() + 1).padStart(2, '0')
	const da = String(d.getDate()).padStart(2, '0')
	return `${y}-${mo}-${da}`
}
</script>

<style lang="scss" scoped>
	.coupon-page {
		width: 100%;
		min-height: 100vh;
		background: #fff;
	}

	.coupon-scroll {
		height: calc(100vh - 88rpx);
	}

	.coupon-list {
		padding: 20rpx 24rpx;
		box-sizing: border-box;
	}

	.coupon-wrapper {
		margin-bottom: 24rpx;
	}

	.coupon-card {
		position: relative;
		display: flex;
		align-items: stretch;
		border-radius: 16rpx;
		border: 3rpx solid #ff9aa5;
		overflow: visible;
		background: #fff5f5;
		box-shadow: 0 10rpx 22rpx rgba(251, 78, 95, 0.08);
	}

	.coupon-card.disabled {
		opacity: 0.5;
	}

	.coupon-tag {
		position: absolute;
		top: 0;
		left: 0;
		padding: 6rpx 16rpx;
		font-size: 20rpx;
		background: #fe2b54;
		color: #fff3f3;
		border-radius: 14rpx 0 14rpx 0;
	}

	.coupon-left {
		width: 180rpx;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 32rpx 0;
		border-radius: 14rpx 0 0 14rpx;

		.amount-wrap {
			display: flex;
			align-items: baseline;
			color: #fb4e5f;

			.symbol {
				font-size: 28rpx;
				font-weight: 600;
			}

			.amount {
				font-size: 72rpx;
				font-weight: 700;
				line-height: 1;
				font-family: 'DIN Alternate', 'Helvetica Neue', sans-serif;
			}
		}

		.scope {
			font-size: 20rpx;
			color: #fb4e5f;
			margin-top: 8rpx;
		}
	}

	.coupon-holes {
		position: relative;
		width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;

		.hole {
			width: 24rpx;
			height: 24rpx;
			background: #fff;
			border-radius: 50%;
			position: absolute;
			left: -12rpx;
			box-sizing: border-box;
		}

		.hole-top {
			top: -13rpx;
			border-bottom: 2rpx solid #ff9aa5;
		}

		.hole-bottom {
			bottom: -13rpx;
			border-top: 2rpx solid #ff9aa5;
		}

		.hole-line {
			position: absolute;
			top: 16rpx;
			bottom: 16rpx;
			left: -1rpx;
			width: 0;
			border-left: 2rpx dashed #ff9aa5;
		}
	}

	.coupon-right {
		flex: 1;
		display: flex;
		align-items: center;
		padding: 28rpx 24rpx 28rpx 32rpx;
		border-radius: 0 14rpx 14rpx 0;
		position: relative;

		.info {
			flex: 1;
			display: flex;
			flex-direction: column;
			justify-content: center;

			.name {
				font-size: 30rpx;
				font-weight: 600;
				color: #fb4e5f;
				margin-bottom: 12rpx;
			}

			.date {
				font-size: 24rpx;
				color: #999;
				margin-bottom: 8rpx;
			}

			.desc {
				font-size: 22rpx;
				color: #999;
			}
		}
	}

	.status-stamp {
		position: absolute;
		right: 20rpx;
		top: 50%;
		transform: translateY(-50%);
		width: 140rpx;
		height: 140rpx;
	}

	.coupon-footer {
		padding: 24rpx 0 32rpx;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 16rpx;
		color: #999;
		font-size: 24rpx;
	}

	.rule {
		display: flex;
		align-items: center;
		gap: 8rpx;
	}

	.rule-text {
		color: #fb4e5f;
	}

	.no-more {
		color: #999;
	}

	.empty {
		width: 100%;
		min-height: calc(100vh - 88rpx);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}

	.login-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
</style>