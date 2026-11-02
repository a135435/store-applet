<template>
	<view class="countDownHB">
		<view class="hb-icon" v-if="isHBShow && Number(currentHb?.money) > 0" :style="countDownIconStyle">
			<view class="down-icon-wrapper">
<!--				<view class="hbFont" @click="openHB">红包</view>-->
				<img :src="CountDownHB" alt="" class="down-icon" @click="openHB"/>
				
				<img :src="ClearableIconSrc" alt="" class="clearable-icon" @click="isHBShow = false"/>
			</view>
		</view>
	</view>
	<view class="countDownHB">
		<!-- 兼容仅有完播积分的场景，入口仍按积分奖励入口展示 -->
		<view
			class="hb-icon"
      v-if="isHBShow && (Number(currentHb?.point || 0) > 0 || Number(currentHb?.completePoint || 0) > 0)"
			:style="countDownPointIconStyle">
			<view class="down-icon-wrapper">
				<img :src="CountDownPoint" alt="" class="point-down-icon" @click="()=>{
					if(countdownTime > 0){
            openPointCountDown()
          }else{
            openHB()
          }
				}"/>
			
			</view>
		</view>
	</view>
  <view :style="`position: fixed;top: ${countOrdersIconStyle}px;right: 15px;display: flex;flex-direction: column;align-items: center;z-index: 9;`" @click.stop="openOrders">
    <img :src="OrdersIconSrc" alt="" style="height: 44px;width: 44px;" />
  </view>
	<van-overlay
		:show="isHBPopupShow"
		z-index="9"
	>
		<view style=" display: flex;align-items: center;justify-content: center;height: 100%;">
			<view class="count-down-time-popup popup-container">
				<view v-if="countdownTime > 0">
					<view :style="{backgroundImage: `url(${imgSrc})`,}" class="HB-money-count-container">
						<view class="hb_tit">观看奖励</view>
						<view class="hb_get">
							<view class="hb_count_down">
								<view class="count-down-time-minutes">
									<view class="count-down-time-minutes-wrapper">
										<p class="count-down-time-minutes-text">
											{{ formatSecondToTime(countdownTime, "minutes") }}
										</p>
									</view>
									<view class="count-down-time-seconds-wrapper">
										<p class="count-down-time-minutes-text">
											{{ formatSecondToTime(countdownTime, "seconds") }}
										</p>
									</view>
									<view class="count-down-time-middle"></view>
									<view class="count-down-time-middle"></view>
								</view>
							</view>
							<view class="hb_get_info">红包奖励将在倒计时结束后自动发放至您的微信钱包</view>
						</view>
						<view class="konw" v-if="countdownTime > 0">
							<view class="knowBtn" @click.stop="isHBPopupShow = false">继续观看</view>
						</view>
					</view>
					<view class="clearable1-icon" v-if="countdownTime > 0">
						<img class="clearable1-icon-img" :src="ClearableIcon1Src" alt="" @click="isHBPopupShow = false"/>
					</view>
				</view>
				<view
					:style="{
        backgroundImage: `url(${imgSrc})`,
        backgroundSize: '100% 100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '235px',
        height: imgHeight,
        boxSizing: 'border-box',
        
      }"
					v-if="countdownTime <= 0"
				>
					<template v-if="isNullOrUnDef(currentHb)">
						<view class="hb_tit">观看奖励</view>
						<view class="hb_get">
							<view class="hb_get_info"
										style="height: 122px;display: flex;flex-direction: column;justify-content: center;align-items: center">
								红包奖励将自动发放至您的微信钱包
							</view>
						</view>
						<view class="konw">
							<view class="knowBtn" @click.stop="()=>{isHBPopupShow = false}">继续观看</view>
						</view>
					</template>
					<!--   只有红包的情况   -->
					<template
						v-else-if="Number(currentHb?.money) > 0 && !Number(currentHb?.point) && !(Number(currentHb?.completePoint || 0))">
						<view class="hb_tit">观看奖励</view>
						<view class="hb_get">
							<view class="hb_get_info">恭喜您获得红包</view>
							<view class="hb_get_money">
								<p class="money-amount"
									 :style="{ fontSize: `${currentHb?.money?.toString().length >= 3 ? '40px' : '64px'}` }">
									{{ currentHb?.money }}</p>
								<p class="hb_get_money_unit">元</p>
							</view>
						</view>
						<view class="konw">
							<view class="knowBtn" @click.stop="handleClickReceiveHB">开心收下</view>
						</view>
					</template>
					<!--   红包和积分，没有连续完播积分   -->
					<template
						v-else-if="Number(currentHb?.money) > 0 && Number(currentHb?.point) > 0 && !(Number(currentHb?.completePoint || 0))"
					>
						<view class="hb_tit">观看奖励</view>
						<view class="hb_get">
							<view class="hb_get_info">恭喜您获得观看奖励</view>
							<view class="hb-detail-container1">
								<view class="hb-detail-wrapper">
									<view class="hb-detail-money">
										<span class="hb-detail-money-unit">￥</span>
										<p
											class="hb-detial-money-number"
											:style="{ fontSize: `${currentHb?.money?.toString().length > 3 ? '20px' : '28px'}` }"
										>
											{{ `${currentHb?.money || 0}` }}
										</p>
									</view>
									<view class="hb-detail-money-desc">
										<p class="hb-detail-money-desc-text">红包会在稍后直接发到您的微信零钱</p>
									</view>
								</view>
								<view class="hb-detail-wrapper" style="margin-top: 6px;">
									<view class="hb-detail-money">
										<p class="hb-detial-money-number"
											 :style="{ fontSize: `${currentHb?.point?.toString().length >= 3 ? '20px' : '28px'}` }">
											{{ `${currentHb?.point || 0}` }}
										</p>
										<span class="hb-detail-money-point">积分</span>
									</view>
									<view class="hb-detail-money-desc">
										<p class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</p>
									</view>
								</view>
							</view>
						</view>
						<view class="konw">
							<view class="knowBtn" @click.stop="handleClickReceiveHB">开心收下</view>
						</view>
					</template>
					<!--   红包和积分和连续完播积分   -->
					<template
						v-else-if="Number(currentHb?.money) > 0 && (Number(currentHb?.point) > 0 || Number(currentHb?.completePoint || 0) > 0)"
					>
						<view class="hb_tit">观看奖励</view>
						<view class="hb_get" style="height: 220px">
							<view class="hb_get_info">恭喜您获得观看奖励</view>
							<view class="" style="width: 190px;margin-top: 10px;color:#FE2B54">
								<view class="hb-detail-wrapper">
									<view class="hb-detail-money">
										<span class="hb-detail-money-unit">￥</span>
										<p
											class="hb-detial-money-number"
											:style="{ fontSize: `${currentHb?.money?.toString().length > 3 ? '20px' : '28px'}` }"
										>
											{{ `${currentHb?.money || 0}` }}
										</p>
									</view>
									<view class="hb-detail-money-desc">
										<p class="hb-detail-money-desc-text">红包会在稍后直接发到您的微信零钱</p>
									</view>
								</view>
								<view class="hb-detail-wrapper" style="margin-top: 11px;">
									<view class="hb-detail-money">
										<p class="hb-detial-money-number"
											 :style="{ fontSize: `${currentHb?.point?.toString().length > 3 ? '20px' : '28px'}` }">
											{{ `${currentHb?.point || 0}` }}
										</p>
										<span class="hb-detail-money-point">积分</span>
									</view>
									<view class="hb-detail-money-point-desc">
										<p class="hb-detail-money-point-desc-text">今日完播</p>
										<p class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</p>
									</view>
								</view>
								<view class="hb-detail-wrapper" style="margin-top: 11px;">
									<view class="hb-detail-money">
										<p class="hb-detial-money-number"
											 :style="{ fontSize: `${currentHb?.completePoint?.toString().length > 3 ? '20px' : '28px'}` }">
											{{ `${currentHb?.completePoint || 0}` }}
										</p>
										<span class="hb-detail-money-point">积分</span>
									</view>
									<view class="hb-detail-money-point-desc">
										<p class="hb-detail-money-point-desc-text">连续完播{{ currentHb?.completeDay || 0 }}天</p>
										<p class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</p>
									</view>
								</view>
							</view>
						</view>
						<view class="konw">
							<view class="knowBtn" @click.stop="handleClickReceiveHB">开心收下</view>
						</view>
					</template>
					<!--   没有红包，有每日积分和连续完播积分   -->
					<template v-else-if="Number(currentHb?.point) > 0 && Number(currentHb?.completePoint || 0) > 0">
						<view class="hb_tit">积分奖励</view>
						<view class="hb_get">
							<view class="hb_get_info">恭喜您获得积分奖励</view>
							<view class="hb-detail-container1">
								<view class="hb-detail-wrapper" style="margin-top: 0px;">
									<view class="hb-detail-money">
										<p class="hb-detial-money-number"
											 :style="{ fontSize: `${currentHb?.point?.toString().length > 3 ? '20px' : '28px'}` }">
											{{ `${currentHb?.point || 0}` }}
										</p>
										<span class="hb-detail-money-point">积分</span>
									</view>
									<view class="hb-detail-money-point-desc">
										<p class="hb-detail-money-point-desc-text">今日完播</p>
										<p class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</p>
									</view>
								</view>
								<view class="hb-detail-wrapper" style="margin-top: 11px;">
									<view class="hb-detail-money">
										<p class="hb-detial-money-number"
											 :style="{ fontSize: `${currentHb?.completePoint?.toString().length > 3 ? '20px' : '28px'}` }">
											{{ `${currentHb?.completePoint || 0}` }}
										</p>
										<span class="hb-detail-money-point">积分</span>
									</view>
									<view class="hb-detail-money-point-desc">
										<p class="hb-detail-money-point-desc-text">连续完播{{ currentHb?.completeDay || 0 }}天</p>
										<p class="hb-detail-money-desc-text">积分可前往个人中心/商城进行查看</p>
									</view>
								</view>
							</view>
						</view>
						<view class="konw">
							<view class="knowBtn" @click.stop="handleClickReceiveHB">开心收下</view>
						</view>
					</template>
					<!--  只有连续完播积分的情况下  -->
					<template
						v-else-if="!Number(currentHb?.money) && !Number(currentHb?.point) && Number(currentHb?.completePoint || 0) > 0"
					>
						<view class="hb_tit">观看奖励</view>
						<view class="hb_get">
							<view class="hb_get_info">恭喜您获得连续完播{{ currentHb?.completeDay || 0 }}天积分</view>
							<view class="hb_get_money">
								<p
									class="money-amount"
									:style="{ fontSize: `${currentHb?.completePoint?.toString().length >= 3 ? '40px' : '64px'}` }"
								>
									{{ currentHb?.completePoint }}
								</p>
								<p class="hb_get_money_unit">积分</p>
							</view>
						</view>
						<view class="konw">
							<view class="knowBtn" @click.stop="handleClickReceiveHB">开心收下</view>
						</view>
					</template>
					<!--  只有积分的情况下  -->
					<template v-else-if="Number(currentHb?.point) > 0">
						<view class="hb_tit">观看奖励</view>
						<view class="hb_get">
							<view class="hb_get_info">恭喜您获得{{ `${currentHb?.hbType == 3 ? '首次观看礼' : ''}` }}积分</view>
							<view class="hb_get_money">
								<p class="money-amount"
									 :style="{ fontSize: `${currentHb?.point?.toString().length >= 3 ? '40px' : '64px'}` }">
									{{ currentHb?.point }}</p>
								<p class="hb_get_money_unit">积分</p>
							</view>
						</view>
						<view class="konw">
							<view class="knowBtn" @click.stop="handleClickReceiveHB">开心收下</view>
						</view>
					</template>
				</view>
			</view>
		</view>
	</van-overlay>
	<van-overlay
		:show="isPointCountDownPopupShow"
		z-index="9"
	>
		<view style=" display: flex;align-items: center;justify-content: center;height: 100%;">
			<view class="count-down-time-popup popup-container">
				<view v-if="countdownTime > 0">
					<view :style="{backgroundImage: `url(${imgSrc})`,}" class="HB-money-count-container">
						<view class="hb_tit">积分奖励</view>
						<view class="hb_get">
							<view class="hb_count_down" style="margin-bottom: 5px">
								<view class="count-down-time-minutes">
									<view class="count-down-time-minutes-wrapper">
										<p class="count-down-time-minutes-text">
											{{ formatSecondToTime(countdownTime, "minutes") }}
										</p>
									</view>
									<view class="count-down-time-seconds-wrapper">
										<p class="count-down-time-minutes-text">
											{{ formatSecondToTime(countdownTime, "seconds") }}
										</p>
									</view>
									<view class="count-down-time-middle"></view>
									<view class="count-down-time-middle"></view>
								</view>
							</view>
							<view class="hb_get_info">积分奖励将在倒计时结束后自动发放至您的账户上，可在个人中心或商城的积分兑换查询
							</view>
						</view>
						<view class="konw" v-if="countdownTime > 0">
							<view class="knowBtn" @click.stop="isPointCountDownPopupShow = false">继续观看</view>
						</view>
					</view>
					<view class="clearable1-icon" v-if="countdownTime > 0">
						<img class="clearable1-icon-img" :src="ClearableIcon1Src" alt=""
								 @click="isPointCountDownPopupShow = false"/>
					</view>
				</view>
			</view>
		</view>
	</van-overlay>
</template>
<script lang="ts" setup>
import {computed, watch} from "vue";
import CountDownHB from "@/static/images/opt/countdownhb.png"
import CountDownPoint from "@/static/images/opt/countdownPoint.png"
import ClearableIcon1Src from "@/static/images/opt/clearable1.png";
import ClearableIconSrc from "@/static/images/opt/clearable.png";
import OrdersIconSrc from "@/static/images/opt/orders.png";
import LiveBgHbV2 from "@/static/images/opt/liveBgHb_V2.png";
import LiveBgHbV3 from "@/static/images/opt/liveBgHb_V3.png";
import LiveBgHbV4 from "@/static/images/opt/liveBgHb_V4.png";
import {useCountDownHB} from "./hook/useCountDownHB";
import {MediaEventEnum} from '@/subPackages/S/components/JMedia/hooks/useMedia';
import {useExamStat} from "@/subPackages/S/components/JMedia/hooks/useExamState";
import {isNullOrUnDef} from "@/utils/isUtils";
import {navigateTo} from "@/routes/utils/navigateUtils";
import {RouteName} from "@/routes/enums/routeNameEnum";
import { getWatchSeconds } from '@/services/api/S/stream';
import {useExamDetail} from "@/hooks/S/useExamDeatil"


interface CountDownHbBtnProps {
	labelWidth?: string | number;
}

interface CountDownTimeEmits {
	(e: "onPushVideoProcess", type: MediaEventEnum, value?: string | number): void;
}

const props = defineProps<CountDownHbBtnProps>();

const emits = defineEmits<CountDownTimeEmits>();

const {nowVideoTimeRef} = useExamStat()


const {courseDetailReactive, examRoomConfigReactive} = useExamDetail();

const countDownHbCallback = async () => {
	// 如果是完播红包，则领取红包时锚点是这样发的
	if (currentHb.value.hbType == 1 && Number(currentHb.value?.money) > 0) {
		if (courseDetailReactive.playType === 0){
			let sendSeconds = 5;
			emits("onPushVideoProcess", MediaEventEnum.receiveRedPacket, Number(sendSeconds + 10));
		}else{
			const finishDuration = courseDetailReactive.playType === 0 ? Math.ceil(courseDetailReactive.duration * (examRoomConfigReactive.periodPercent / 100)):courseDetailReactive.completionTime
			let sendSeconds = 170; 
			// let sendSeconds = finishDuration % examRoomConfigReactive.ongoingTimeSecond + examRoomConfigReactive.ongoingTimeSecond;
			// try {
			// 	const resp = await getWatchSeconds({
			// 		createBy: examRoomConfigReactive.userId,
			// 		courseId: courseDetailReactive.id
			// 	})
			// 	if (resp) {
			// 		const watchSeconds = Number(resp)
			// 		let _timeDifference = Math.round(completeTime) - watchSeconds
			// 		// 如果领取红包的时候，离完播时间小于5分钟，就给他添加时间差作为锚点数据
			// 		if (_timeDifference <= 300 && _timeDifference > 0) {
			// 			sendSeconds = _timeDifference
			// 		}
			// 	}
			// } catch (e) {
			//
			// }
			emits("onPushVideoProcess", MediaEventEnum.receiveRedPacket, Number(sendSeconds + 10));
		}
	} else if(currentHb.value.hbType == 2) {
		// 如果是会员等级时长红包，则领取红包时，锚点是这样发的
		let sendSeconds = 170;
		// try {
		// 	const resp = await getWatchSeconds({
		// 		createBy: examRoomConfigReactive.userId,
		// 		courseId: courseDetailReactive.id
		// 	})
		// 	if (resp) {
		// 		const watchSeconds = Number(resp)
		// 		let _timeDifference = Math.round(currentHb.value.hbReceiveTime) - watchSeconds
		// 		// 如果领取时长红包的时候，离时长时间小于3分钟，就给他添加时间差作为锚点数据
		// 		if (_timeDifference <= 180 && _timeDifference > 0) {
		// 			sendSeconds = _timeDifference
		// 		}
		// 	}
		// } catch (e) {
		//	
		// }
		emits("onPushVideoProcess", MediaEventEnum.receiveRedPacket, Number(sendSeconds + 10));
	}
}

const {
	isHBShow,
	isHBPopupShow,
	isPointCountDownPopupShow,
	countdownTime,
	completeTime,
	currentHb,
	currentHbIndex,
	countDownIconStyle,
	countDownPointIconStyle,
  countOrdersIconStyle,
	openHB,
	openPointCountDown,
	clickReceiveHB,
	startFinishWatchHbCountdown,
	startMemberLevelGradeHbCountdown,
	startHbSequenceCountDown,
	pauseHbCountDown,
	resumeHbCountDown,
	formatSecondToTime,
	formatTimeToFull,
} = useCountDownHB(countDownHbCallback);

// 处理点击 开心收下
const handleClickReceiveHB = () => {
	clickReceiveHB();
	// emits("onPushVideoProcess", MediaEventEnum.truthlyStop);
};

const imgSrc = computed(() => {
	if (countdownTime.value > 0) {
		return LiveBgHbV2;
	}
	// 如果领取完所有红包的情况
	if (isNullOrUnDef(currentHb.value)) {
		return LiveBgHbV2;
	}
	if (currentHb.value?.money > 0 && !currentHb.value?.point && !currentHb.value?.completePoint) {
		return LiveBgHbV2;
	} else if (currentHb.value?.money > 0 && currentHb.value?.point > 0 && !currentHb.value?.completePoint) {
		return LiveBgHbV3;
	} else if (currentHb.value?.money > 0 && currentHb.value?.completePoint > 0) {
		return LiveBgHbV4;
	} else if (!(currentHb.value?.money) && currentHb.value?.point > 0 && currentHb.value?.completePoint > 0) {
		return LiveBgHbV3;
	} else if (currentHb.value?.point > 0) {
		return LiveBgHbV2;
	}
	return LiveBgHbV2;
});

const imgHeight = computed(() => {
	if (countdownTime.value > 0) {
		return "294px";
	}
	// 如果领取完所有红包的情况
	if (isNullOrUnDef(currentHb.value)) {
		return "294px";
	}
	if (currentHb.value?.money > 0 && !currentHb.value?.point && !currentHb.value?.completePoint) {
		return "294px";
	} else if (currentHb.value?.money > 0 && currentHb.value?.point > 0 && !(currentHb.value?.completePoint)) {
		return "294px";
	} else if (currentHb.value?.money > 0 && currentHb.value?.completePoint > 0) {
		return "365px";
	} else if (!(currentHb.value?.money) && currentHb.value?.point > 0 && currentHb.value?.completePoint > 0) {
		return "294px";
	} else if (currentHb.value?.point > 0) {
		return "294px";
	}
	return "294px";
});

const stopWatch = watch(() => nowVideoTimeRef.value, (newValue) => {
	if (newValue >= 3) {
		startFinishWatchHbCountdown();
		stopWatch()
	}
})

const openOrders = () =>{
  navigateTo({ url: RouteName.Order});
}

// 防挂机：供父组件（StreamRoomStyleView）触发红包倒计时的暂停/恢复
defineExpose({
  pauseCountDown: pauseHbCountDown,
  resumeCountDown: resumeHbCountDown,
});
</script>
<style lang="less" scoped>
.popup-container {
	padding: 0px;
	background: transparent;
	overflow: initial;
}

.hb-icon {
	position: fixed;
	right: 15px;
	display: flex;
	flex-direction: column;
	align-items: center;
	z-index: 9;
	max-width: 200px;
	
	.down-icon-wrapper {
		position: relative;
		
		.hbFont {
			color: #FFD3AE;
			font-size: 14px;
			position: absolute;
			top: 6px;
			left: 11px;
			text-align: center;
		}
		
		.down-icon {
      height: 44px;
      width: 44px;
		}
		
		.point-down-icon {
			width: 44px;
			height: 44px;
		}
		
		
		.count-down-time {
			position: absolute;
			font-size: 14px;
			text-align: center;
			background: linear-gradient(to bottom, #FFEF75, #FFC23B);
			border-radius: 15px;
			color: #b51937;
			width: 62px;
			padding: 4px;
			bottom: -7px;
			right: -10px
		}
	}
	
}

.HB-money-count-container {
	@wrapper-width: 235px;
	@wrapper-height: 294px;
	display: flex;
	flex-direction: column;
	align-items: center;
	width: @wrapper-width;
	height: @wrapper-height;
	background-size: 100% 100%;
	box-sizing: border-box;
	position: relative;
}

.hb_tit {
	line-height: 25px;
	font-family: Source Han Sans CN, Source Han Sans CN;
	font-weight: 500;
	font-size: 14px;
	color: #C97017;
	height: 25px;
	text-align: center;
	position: absolute;
	top: 0px;
}

.hb_get {
	width: 100%;
	height: 160px;
	margin-top: 35px;
	display: flex;
	flex-direction: column;
	align-items: center;
	position: relative;
	padding: 0 30px;
	box-sizing: border-box;
	line-height: 28px;
	
	.hb_count_down {
		display: flex;
		width: 100%;
		flex-direction: row;
		justify-content: center;
		margin-bottom: 18px;
		height: 46px;
		box-sizing: border-box;
	}
	
	.hb_get_info {
		width: 100%;
		font-size: 16px;
		letter-spacing: 1px;
		font-weight: 500;
		color: #6F333E;
		text-align: center;
		line-height: 20px;
	}
	
	.hb-get-desc {
		margin-top: 12px;
		font-size: 12px;
		font-weight: 500;
		text-align: center;
		line-height: 20px;
		color: #BA8E6F;
	}
	
	
	.hb_get_title {
		font-size: 16px;
		margin: 28px 0;
		font-weight: 500;
		color: #FF4747;
	}
	
	.hb_get_money {
		width: 100%;
		font-weight: 500;
		color: #FF4444;
		
		display: flex;
		align-items: baseline;
		justify-content: center;
		overflow: hidden;
		
		.money-amount {
			line-height: 60px;
			font-size: 64px;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			max-width: 200px;
		}
		
		.hb_get_money_unit {
			font-size: 32px;
			color: #FE2B54;
			text-align: center;
			font-style: normal;
			white-space: nowrap;
			margin-left: 2px;
		}
		
		.point-amount {
			font-size: 50px;
			line-height: 60px;
			font-weight: 400;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
			max-width: 200px;
		}
		
		.hb_get_point_unit {
			font-size: 32px;
			color: #FE2B54;
			text-align: center;
			font-style: normal;
			white-space: nowrap;
			margin-left: 2px;
		}
		
	}
	
}

.clearable1-icon {
	position: absolute;
	bottom: -70px;
	right: 50%;
	transform: translateX(50%);
	
}

.clearable1-icon-img {
	width: 34px;
	height: 34px;
}

.konw {
	width: 100%;
	flex: 1;
	display: flex;
	justify-content: center;
	align-items: center;
}

.knowBtn {
	width: 80%;
	height: 48px;
	text-align: center;
	line-height: 48px;
	font-weight: 600;
	padding: 0px 30px;
	background: linear-gradient(90deg, #FFE2CD 0%, #FFFAF5 100%);
	color: #EB1937;
	border-radius: 38px;
	box-sizing: border-box;
}

.count-down-time-popup {
	background: none;
	display: flex;
	flex-direction: column;
	justify-content: flex-start;
	align-items: center;
	position: relative;
}

.count-down-time-middle {
	width: 6px;
	height: 6px;
	background: #FE2B54;
	border-radius: 50%;
}

.count-down-time-minutes {
	position: relative;
	margin: 8px 12px;
	display: flex;
	flex-direction: column;
	justify-content: space-around
}

.count-down-time-minutes-wrapper {
	position: absolute;
	right: 0px;
	margin-right: 17px;
	padding: 6px;
	box-sizing: border-box;
	height: 46px;
	background: rgba(254, 43, 84, 0.06);
	border-radius: 12px 12px 12px 12px;
	display: flex;
	justify-content: center;
	align-items: center
}

.count-down-time-minutes-text {
	font-weight: 500;
	font-size: 32px;
	color: #FE2B54;
	text-align: left;
	font-style: normal;
	text-transform: none;
}

.count-down-time-seconds-wrapper {
	position: absolute;
	left: 0px;
	margin-left: 17px;
	padding: 6px;
	box-sizing: border-box;;
	height: 46px;
	background: rgba(254, 43, 84, 0.06);
	border-radius: 12px 12px 12px 12px;
	display: flex;
	justify-content: center;
	align-items: center
}

.plus-wrapper {
	margin: 0 10px;
	padding: 3px;
	border-radius: 50%;
	background-color: red;
	color: white;
	display: flex;
	justify-content: center;
	align-items: center;
	font-size: 10px;
}

.hb-get-content {
	display: flex;
	flex-direction: row;
	align-items: center;
}

.hb-get-content-wrapper {
	display: flex;
	flex-direction: column;
	align-items: center;
	height: 60px;
	justify-content: space-evenly;
}

.hb-get-content-point-amount {
	font-weight: 600;
	font-size: 20px;
	color: #FE2B54;
	line-height: 20px;
}

.hb-get-content-point-unit {
	font-weight: 600;;
	font-size: 16px;
	color: #FE2B54;
	line-height: 20px
}

.hb-detail-container1 {
	width: 190px;
	margin-top: 5px;
	color: #FE2B54
}

.hb-detail-wrapper {
	height: 48px;
	display: flex;
	align-items: center
}

.hb-detail-money {
	width: 63px;
	height: 100%;
	display: flex;
	justify-content: center;
	align-items: center
}

.hb-detail-money-unit {
	font-weight: 500;
	font-size: 14px;
	color: #FE2B54;
	text-align: center;
	display: flex;
	align-items: flex-end;
	padding-top: 9px;
}

.hb-detial-money-number {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-weight: bold;
	font-size: 28px;
	color: #FE2B54;
	text-align: center;
}

.hb-detail-money-point {
	margin-left: 5px;
	width: 10px;
	height: 24px;
	font-weight: 500;
	font-size: 11px;
	color: #FE2B54;
	line-height: 13px;
	text-align: center;
	font-style: normal;
	text-transform: none
}

.hb-detail-money-point-desc {
	flex: 1;
	height: 100%;
	display: flex;
	flex-direction: column;
	justify-content: center;
	font-size: 11px;
	padding: 0px 10px;
	box-sizing: border-box
}

.hb-detail-money-point-desc-text {
	font-weight: 500;
	font-size: 12px;
	line-height: 12px;
	height: 12px;
	color: #8D1E33;
	text-align: left;
	font-style: normal;
	text-transform: none;
}

.hb-detail-money-desc {
	flex: 1;
	height: 100%;
	display: flex;
	justify-content: center;
	align-items: center;
	font-size: 11px;
	padding: 10px 10px;
	box-sizing: border-box
}

.hb-detail-money-desc-text {
	font-weight: 500;
	font-size: 11px;
	line-height: 14px;
	text-align: left;
	font-style: normal;
}

.clearable-icon {
	position: absolute;
	top: -14px;
	right: -14px;
	width: 18px;
	height: 18px;
}
</style>
