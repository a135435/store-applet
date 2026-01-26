<template>
	<view class="couponBtn">
		<view class="coupon-icon" v-if="courseDetailReactive?.isOpenCoupon" :style="couponStyle">
			<view class="down-icon-wrapper">
				<view class="coupon-font" @click.stop="handleOpenCouponList">优惠券</view>
				<img :src="CouponBtn" alt="" class="down-icon" @click.stop="handleOpenCouponList"/>
			</view>
		</view>
		<!-- 可领取优惠券弹窗 -->
		<van-overlay
			:show="isCouponPopupShow"
			z-index="9"
		>
			<view style=" display: flex;align-items: center;justify-content: center;height: 100%;">
				<view class="count-down-time-popup popup-container coupon-popup">
					<view
						class="coupon-popup-content"
						:style="{backgroundImage: `url(${CouponPopupBg})`,}"
					>
						<view class="coupon-popup-main">
							<view class="coupon-name-section">
								<p class="coupon-name-text">
									{{ `${currentCoupon?.couponName || ''}` }}
								</p>
							</view>
							<view class="coupon-amount-section">
								<p class="coupon-amount-text">
									<view class="coupon-currency-symbol-wrapper">
										<p class="coupon-currency-symbol">
											￥
										</p>
									</view>
									{{ `${fenToYuan(currentCoupon?.discountAmount || 0)}` }}
								</p>
							</view>
							<view class="coupon-condition-section">
								<view class="coupon-condition-container">
									<p class="coupon-condition-text">
										{{ `满${fenToYuan(currentCoupon?.useThreshold)}元可用` }}
									</p>
								</view>
							</view>
						</view>
						<view class="coupon-button-section">
							<view
								v-if="
            currentCoupon?.couponStatus == '立即领取' 
            || currentCoupon?.couponStatus == '重新领取'"
								class="claim-button-container"
							>
								<view
									class="claim-button-text"
									@click.stop="_debounceReceiveCoupon(currentCoupon)">
									{{ currentCoupon?.couponStatus }}
								</view>
							</view>
							<view
								v-if="currentCoupon?.couponStatus == '领取中'"
								class="claim-button-container"
							>
								<view class="claim-button-text">
									{{ '领取中' }}
								</view>
							</view>
							<view
								v-if="currentCoupon?.couponStatus == '已领取'"
								class="claimed-button-container"
							>
								<view class="claimed-button-text">
									{{ '已领取' }}
								</view>
							</view>
						</view>
						<view class="clearable1-icon">
							<img class="clearable1-icon-img" :src="ClearableIcon1Src" alt="" @click.stop="isCouponPopupShow = false"/>
							<view
								v-if="!isNullOrUnDef(currentCoupon?.closeCountdown) && currentCoupon?.couponStatus == '已领取'"
								style="padding-top:15px;color:#D5D0CC;font-size: 14px">
								{{ `${currentCoupon?.closeCountdown}秒后自动关闭` }}
							</view>
						</view>
					</view>
				</view>
			</view>
		</van-overlay>
		
		<van-popup
			v-model:show="isAvailableCouponListPopupShow"
			position="bottom"
			round
			class="available-coupon-popup"
			:close-on-click-overlay="true"
		>
			<view class="popup-content">
				<!-- 弹窗标题 -->
				<view class="popup-header">
					<h3 class="popup-title">可领取优惠券</h3>
					<view class="popup-close" @click="isAvailableCouponListPopupShow = false">
						<van-icon name="cross" size="20" color="#999"/>
					</view>
				</view>
				<!-- 优惠券列表 -->
				<view class="coupon-list">
					<view style="height: 100%;display: flex;align-items: center;justify-content: center"
								v-if="availableListCoupons.length == 0">
						<van-loading v-if="isCouponListLoading" color="#1989fa"/>
						<van-empty
							v-else
							description="暂无优惠券"
							:image="EmptyCoupon"
							:image-size="[148,120 ]"
						/>
					</view>
					<template v-else>
						<view
							v-for="(coupon, index) in availableListCoupons as CouponDataVO[]"
							:key="index"
							class="coupon-item"
							:style="{
								backgroundImage: `url(${ isCouponCanReceived(coupon) ? CouponItemBg :
								 (coupon?.isReceived == 'true' || coupon?.isReceived == true) ? CouponItemReceivedBg : CouponItemFinishedBg})`,
							backgroundSize: '100% 100%',}"
							:class="{ 'coupon-item-disabled': !isCouponCanReceived(coupon) }"
						>
							<view class="coupon-left">
								<view class="coupon-type" :style="{background: isCouponCanReceived(coupon) ? '#FE2B54' : '#A7ACB6'}">
									{{ CouponTypeMap[coupon.couponType] }}
								</view>
								<view class="coupon-amount">
									<span class="amount-yuan"
												:style="{color: isCouponCanReceived(coupon) ? '#FF4D6A' : '#A7ACB6'}">¥</span>
									<span class="amount-number" :style="{color: isCouponCanReceived(coupon) ? '#FF4D6A' : '#A7ACB6'}">
                      {{ fenToYuan(coupon.discountAmount || 0) }}</span>
								</view>
								<view class="coupon-condition" :style="{color: isCouponCanReceived(coupon) ? '#FE2B54' : '#A7ACB6'}">
									{{ DiscountTypeMap[coupon.discountType] }}
								</view>
							</view>
							
							<view class="coupon-right">
								<view class="coupon-name" :style="{color: isCouponCanReceived(coupon) ? '#8D1E33' : '#A7ACB6'}">
									{{ coupon.couponName || '-' }}
								</view>
								<view class="coupon-desc" :style="{color: isCouponCanReceived(coupon) ? '#8D1E33' : '#A7ACB6'}">
									{{ `满${fenToYuan(coupon?.useThreshold || 0)}元可用` }}
								</view>
								<view class="coupon-validity" :style="{color: isCouponCanReceived(coupon) ? '#FE2B54' : '#A7ACB6'}">
									有效期 {{
										coupon?.validityType == 1 ? (`${formatDateOnly(coupon.startDate)} ~ ${formatDateOnly(coupon?.endDate)} `) : `领券${coupon.validityDays || 1}天后失效`
									}}
								</view>
							</view>
							
							<view class="coupon-action">
								<button
									v-if="isCouponCanReceived(coupon)"
									class="action-btn"
									@click="_debounceReceiveCoupon(coupon)"
								>
									{{ `去领取` }}
								</button>
								<button
									v-else-if="coupon?.isReceived == 'true' || coupon?.isReceived == true"
									class="disabled-btn"
								>
									{{ `已领取` }}
								</button>
								<button
									v-else
									class="disabled-btn"
									style="display: none"
								>
									{{ `已抢完` }}
								</button>
							</view>
						</view>
					</template>
				</view>
			</view>
		</van-popup>
	</view>
</template>

<script setup lang="ts">
import CouponBtn from "@/static/images/opt/couponBtn.png";
import CouponPopupBg from "@/static/images/opt/couponPopupBg.png";
import ClearableIcon1Src from "@/static/images/opt/clearable1.png";
import CouponItemBg from "@/static/images/opt/couponItemBg.png";
import CouponItemFinishedBg from "@/static/images/opt/couponItemFinishedBg.png";
import CouponItemReceivedBg from "@/static/images/opt/couponItemReceivedBg.png";
import EmptyCoupon from "@/static/images/empty/no_comment.png";
import useCoupon from "./hooks/useCoupon";
import {_debounce} from "@/utils/commonUtils"

import {CouponDataVO, CouponTaskVO, CouponTypeMap, DiscountTypeMap} from "./types";
import {isNullOrUnDef} from "@/utils/isUtils";
import {useExamDetail, CoursePlayType} from "@/hooks/S/useExamDeatil";

const {courseDetailReactive, examRoomConfigReactive} = useExamDetail();

const {
	isCouponPopupShow,
	couponStyle,
	currentCoupon,
	isAvailableCouponListPopupShow,
	availableListCoupons,
	isCouponListLoading,
	handleOpenCouponList,
	receiveLiveCoupon,
	receiveReplayCoupon,
	receiveCoupon,
} = useCoupon();

/** 领取时防抖*/
const _debounceReceiveCoupon = _debounce(receiveCoupon, 500);

// 判断优惠券是否可领
function isCouponCanReceived(coupon) {
	if (coupon?.isReceived && (coupon?.isReceived == true || coupon?.isReceived == 'true')) {
		return false
	}
	if (courseDetailReactive.playType == CoursePlayType.Stream && coupon?.pushStatus == 0) {
		return false
	}
	return (Number(coupon?.pushQuantity || 0) - Number(coupon?.receivedNum || 0) > 0)
}

// 将分转换为元
function fenToYuan(fen: number | string) {
	// 处理 null 和 undefined
	if (fen == null) {
		return '0';
	}
	
	// 处理空字符串
	if (typeof fen === 'string' && fen.trim() === '') {
		return '0';
	}
	
	// 转换为数字
	let num = Number(fen || 0);
	
	// 检查是否为有效数字
	if (isNaN(num)) {
		return '0';
	}
	
	// 转换为元
	let yuan = num / 100;
	
	// 格式化输出
	if (yuan % 1 === 0) {
		// 没有小数，不显示小数部分
		return yuan.toString();
	} else if ((yuan * 10) % 1 === 0) {
		// 只有一位小数，显示一位小数
		return yuan.toFixed(1);
	} else {
		// 有两位小数，显示两位小数
		return yuan.toFixed(2);
	}
}

// 格式化日期，只显示年月日
function formatDateOnly(dateStr: string) {
	if (!dateStr) {
		return '-';
	}
	// 按空格分割，取第一部分（年月日）
	return dateStr.split(' ')[0];
}

</script>

<style scoped lang="less">
.coupon-icon {
	position: fixed;
	right: 15px;
	display: flex;
	flex-direction: column;
	align-items: center;
	z-index: 9;
	max-width: 200px;
	
	.down-icon-wrapper {
		position: relative;
		
		.coupon-font {
			width: 44px;
			color: #fff;
			font-size: 8px;
			position: absolute;
			bottom: 4px;
			left: 0;
			line-height: 10px;
			text-align: center;
		}
		
		.down-icon {
			height: 44px;
			width: 44px;
		}
	}
	
}

.myMember {
	border-radius: 8px 8px 8px 8px;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	width: 44px;
	height: 44px;
	position: relative;
}

.myMember-img {
	width: 44px;
	height: 44px;
	margin: 0 auto;
	position: relative;
}

.myMember-text {
	font-size: 9px;
	color: #FFFFFF;
	width: 100%;
	height: 14px;
	line-height: 12px;
	text-align: center;
	border-radius: 0px 0px 8px 8px;
	position: absolute;
	bottom: 0px;
}

.count-down-time-popup {
	background: none;
	display: flex;
	flex-direction: column;
	//justify-content: flex-start;
	align-items: center;
	text-align: left;
}

.popup-container {
	padding: 0px;
	background: transparent;
	overflow: initial;
}

.clearable1-icon {
	display: flex;
	flex-direction: column;
	align-items: center;
	position: absolute;
	bottom: -70px;
	right: 50%;
	transform: translateX(50%);
	
	
	.clearable1-icon-img {
		width: 34px;
		height: 34px;
	}
}

/* 可领取优惠券弹窗样式 */
.available-coupon-popup {
	background: transparent;
	padding: 0;
	width: 100%;
}

.popup-content {
	background: #fff;
	border-radius: 12px 12px 0 0;
	height: 65vh;
	display: flex;
	flex-direction: column;
}

.popup-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 16px 20px;
}

.popup-title {
	font-size: 18px;
	font-weight: bold;
	color: #333;
	margin: 0;
}

.popup-close {
	cursor: pointer;
	padding: 4px;
}

.coupon-list {
	flex: 1;
	overflow-y: auto;
	padding: 0 20px;
}

.coupon-item {
	display: flex;
	align-items: center;
	background: #fff;
	border-radius: 8px;
	margin: 12px 0;
	padding: 12px 0 12px 0;
	position: relative;
	overflow: hidden;
}

.coupon-item-disabled {
	//opacity: 0.6;
	//background: #f5f5f5;
	//border-color: #e0e0e0;
}

.coupon-left {
	display: flex;
	flex-direction: column;
	align-items: center;
	width: 25%;
	text-align: center;
}

.coupon-type {
	position: absolute;
	top: 0;
	left: 0;
	background: #FE2B54;
	color: #fff;
	font-size: 10px;
	padding: 2px 6px;
	border-bottom-right-radius: 8px;
	margin-bottom: 8px;
}

.coupon-amount {
	display: flex;
	align-items: baseline;
}

.amount-yuan {
	font-size: 16px;
	color: #FE2B54;
	font-weight: bold;
}

.amount-number {
	font-size: 32px;
	color: #FF4D6A;
	font-weight: bold;
}

.coupon-condition {
	font-size: 12px;
	color: #FE2B54;
	margin-top: 4px;
	line-height: 12px;
	text-align: center;
}

.coupon-right {
	flex: 1;
	padding: 0 12px;
	display: flex;
	flex-direction: column;
	//align-items: flex-start;
	justify-content: space-evenly;
	height: 66px;
	overflow: hidden;
	text-align: left;
}

.coupon-name {
	max-width: 268px;
	font-size: 14px;
	font-weight: bold;
	color: #333;
	margin-bottom: 4px;
	text-overflow: ellipsis;
	white-space: nowrap;
	overflow: hidden;
}

.coupon-desc {
	font-size: 12px;
	font-weight: 500;
	color: #666;
	margin-bottom: 4px;
	max-width: calc(100% - 65px);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.coupon-validity {
	max-width: 268px;
	font-size: 12px;
	color: #999;
	text-overflow: ellipsis;
	white-space: nowrap;
	overflow: hidden;
}

.coupon-action {
	position: absolute;
	right: 20px
}

.action-btn {
	background: #FE2B54;
	border: none;
	border-radius: 25px;
	color: #FFFFFF;
	font-size: 14px;
	padding: 6px 12px;
	cursor: pointer;
	white-space: nowrap;
}

.disabled-btn {
	background: #A7ACB6;
	border: none;
	border-radius: 25px;
	color: #FFFFFF;
	font-size: 14px;
	padding: 6px 12px;
	cursor: pointer;
	white-space: nowrap;
}


.expired-overlay {
	position: absolute;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background: rgba(251, 251, 251, 0.8);
	display: flex;
	justify-content: center;
	align-items: center;
	pointer-events: none;
}

.expired-text {
	display: inline-block;
	background: #ccc;
	color: #fff;
	padding: 4px 16px;
	border-radius: 16px;
	font-size: 14px;
	font-weight: bold;
	transform: rotate(30deg);
}

/* 转换后的优惠券弹窗样式 */
.coupon-popup-content {
	position: relative;
	background-size: 100% 100%;
	display: flex;
	flex-direction: column;
	align-items: center;
	width: 352px;
	height: 434px;
	box-sizing: border-box;
	padding: 0px 24px 13px 24px;
}

.coupon-popup-main {
	flex: 1;
	position: relative;
}

.coupon-name-section {
	margin-top: 81px;
	max-width: 220px;
}

.coupon-name-text {
	text-align: center;
	line-height: 18px;
	color: #6F333E;
	font-size: 18px;
	font-weight: bold;
	letter-spacing: 1px;
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
	text-overflow: ellipsis;
}

.coupon-amount-section {
	height: 113px;
	display: flex;
	flex-direction: column;
	justify-content: center;
	align-items: center;
}

.coupon-amount-text {
	box-sizing: border-box;
	position: relative;
	height: 60px;
	padding-left: 15px;
	padding-bottom: 7px;
	font-weight: bold;
	font-size: 60px;
	color: #FE2B54;
	line-height: 60px;
	letter-spacing: 4px;
	text-align: center;
	font-style: normal;
	text-transform: none;
}

.coupon-currency-symbol-wrapper {
	position: absolute;
	height: 60px;
	left: -10px;
	display: flex;
	justify-content: center;
	align-items: flex-end;
}

.coupon-currency-symbol {
	height: 26px;
	font-weight: bold;
	font-size: 26px;
	color: #FE2B54;
	line-height: 26px;
	letter-spacing: 1px;
	padding-bottom: 6px;
}

.coupon-condition-section {
	position: absolute;
	bottom: 27px;
	left: 50%;
	transform: translateX(-50%);
}

.coupon-condition-container {
	display: flex;
	justify-content: center;
	align-items: center;
	height: 26px;
	background: linear-gradient(96deg, #FFDAA1 0%, #FFC08C 100%);
	border-radius: 13px 13px 13px 13px;
}

.coupon-condition-text {
	font-weight: bold;
	font-size: 12px;
	color: #AE4D13;
	line-height: 12px;
	text-align: center;
	white-space: nowrap;
	padding: 0 12px;
}

.coupon-button-section {
	width: 100%;
	height: 165px;
	display: flex;
	flex-direction: column;
	justify-content: center;
	align-items: center;
}

.claim-button-container {
	width: 192px;
	display: flex;
	justify-content: center;
	align-items: center;
	height: 48px;
	background: linear-gradient(83deg, #FFF7E6 0%, #FFDCC2 100%);
	box-shadow: 0px 4px 20px 0px rgba(221, 0, 2, 0.25);
	border-radius: 40px 40px 40px 40px;
}

.claim-button-text {
	height: 20px;
	font-family: PingFang SC, PingFang SC;
	font-weight: 500;
	font-size: 20px;
	color: #FE2B54;
	line-height: 20px;
	text-align: left;
	font-style: normal;
	text-transform: none;
}

.claimed-button-container {
	width: 192px;
	display: flex;
	justify-content: center;
	align-items: center;
	height: 48px;
	background: #F8F8F8;
	box-shadow: 0px 4px 20px 0px rgba(221, 0, 2, 0.25);
	border-radius: 40px 40px 40px 40px;
}

.claimed-button-text {
	height: 20px;
	font-weight: 500;
	font-size: 20px;
	color: #999CA8;
	line-height: 20px;
	text-align: left;
	font-style: normal;
	text-transform: none;
}
</style>
