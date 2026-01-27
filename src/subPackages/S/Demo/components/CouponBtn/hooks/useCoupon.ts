import {ref, computed, watch, onBeforeUnmount, onMounted, reactive} from "vue";
import {useComment} from '@/subPackages/S/Demo/components/CourseCommentWrapper/hooks/useComment';
import {CommentTypeEnum} from '@/services/api/S/comments';
import {isArray} from "@/utils/isUtils";
import {useExamDetail, CoursePlayType} from "@/hooks/S/useExamDeatil";
import type {CouponDataVO, IMCouponMessage} from "../types";
import {
	getReplayCouponListRequest,
	getLiveCouponListRequest,
	receiveLiveCouponRequest,
	receiveReplayCouponRequest,
} from "@/services/api/S/stream";
import {useMessages} from '@/hooks/S/useMessage';
import {RoomStyleEnum} from "@/subPackages/S/Demo/type";

function useCoupon() {
	const message = useMessages();

	const { eventsPoolListRef } = useComment();

	const { courseDetailReactive, examRoomConfigReactive } = useExamDetail();

	const isCouponPopupShow = ref<boolean>(false);

	// 当前优惠券数据
	const currentCoupon = ref<IMCouponMessage | null>(null);

	// 优惠券消息队列
	const couponQueue = ref<any[]>([]);

	// 轮询定时器
	let queuePollingTimer = null;

	// 模拟优惠券推送定时器
	let mockCouponPushTimer = null;

	// 计算行内样式对象 - 使用百分比位置，适配不同分辨率
	const couponStyle = computed(() => {
		let sum = 76 + 44 + 12 + 44 + 12
		if(examRoomConfigReactive.roomStyle == RoomStyleEnum.course){
			sum = sum + 48 + 44 + 12 + 44 + 12
		}
		return {top:`${sum}px`}
	});

	// 监听eventsPoolListRef的变化
	watch(
		eventsPoolListRef,
		newVal => {
			if (isArray(newVal) && newVal.length) {
				newVal.forEach(item => {
					if (item.type == CommentTypeEnum.liveCoupon && item.isUsed !== true) {
						// 将优惠券消息添加到队列
						couponQueue.value.push({ ...item, couponStatus: "立即领取" });
						item.isUsed = true;
					}
				});
			}
		},
		{ deep: true },
	);

	// 启动队列轮询
	function startQueuePolling() {
		// 清除已存在的定时器
		if (queuePollingTimer) {
			clearInterval(queuePollingTimer);
		}

		// 每2秒轮询一次队列
		queuePollingTimer = setInterval(() => {
			if (couponQueue.value.length > 0) {
				if (isCouponPopupShow.value) {
					// 如果有正在领取中的优惠券，则延后显示
				} else {
					// 获取队列中的第一个优惠券
					const couponData = couponQueue.value?.[0];

					// 存储当前优惠券数据
					currentCoupon.value = couponData;

					// 弹出优惠券弹窗
					isCouponPopupShow.value = true;

					// 从队列中移除第一个元素
					couponQueue.value.shift();
				}
			}
		}, 2000);
	}

	// 停止队列轮询
	function stopQueuePolling() {
		if (queuePollingTimer) {
			clearInterval(queuePollingTimer);
			queuePollingTimer = null;
		}
	}

	// 组件挂载时启动轮询
	startQueuePolling();

	// 组件卸载时清除定时器
	onBeforeUnmount(() => {
		stopQueuePolling();
		stopLiveCouponCheck();
	});

	// 模拟优惠券推送
	function startMockCouponPush() {
		// 清除已存在的定时器
		if (mockCouponPushTimer) {
			clearInterval(mockCouponPushTimer);
		}

		// 优惠券模板数据
		const couponTemplates = [
			{
				pushId: `push_${Date.now()}_1`,
				couponId: "coupon_001",
				couponName: "满100减20优惠券",
				couponType: 1,
				discountAmount: "20",
				discountType: 1,
				useThreshold: 10000,
				pushCountdown: 5,
				closeCountdown: 3,
			},
			{
				pushId: `push_${Date.now()}_2`,
				couponId: "coupon_002",
				couponName: "满200减50优惠券",
				couponType: 1,
				discountAmount: "50",
				discountType: 1,
				useThreshold: 20000,
				pushCountdown: 3,
				closeCountdown: 2,
			},
			{
				pushId: `push_${Date.now()}_3`,
				couponId: "coupon_003",
				couponName: "无门槛5元优惠券",
				couponType: 1,
				discountAmount: "5",
				discountType: 1,
				useThreshold: 0,
				pushCountdown: 10,
				closeCountdown: 5,
			},
		];

		let templateIndex = 0;

		// 每15秒推送一张优惠券
		mockCouponPushTimer = setInterval(() => {
			// 获取当前模板
			const template = couponTemplates[templateIndex % couponTemplates.length];

			// 创建新的优惠券消息
			const newCoupon = {
				...template,
				pushId: `push_${Date.now()}_${templateIndex + 1}`,
				type: "liveCoupon", // 模拟liveCoupon类型
				couponStatus: "立即领取",
			};

			// 添加到队列
			couponQueue.value.push(newCoupon);
			console.log("模拟推送优惠券:", newCoupon.couponName);

			// 切换到下一个模板
			templateIndex++;
		}, 2000);
	}

	// 启动模拟优惠券推送
	// startMockCouponPush();

	/*----------------------------------分隔线 下面是优惠券列表相关-------------------------------------*/

	// 可领取优惠券弹窗状态
	const isAvailableCouponListPopupShow = ref(false);

	// 可领取优惠券数据
	const availableListCoupons = ref<CouponDataVO[]>([]);

	// 加载状态
	const isCouponListLoading = ref(false);

	// 直播状态下的优惠券检测定时器
	let liveCouponCheckTimer: number | null = null;

	// 检查是否处于直播状态
	function isLiveStatus() {
		return courseDetailReactive.playType == CoursePlayType.Stream && courseDetailReactive.hasLivePlayback !== 1;
	}

	// 停止直播状态下的优惠券检测
	function stopLiveCouponCheck() {
		if (liveCouponCheckTimer) {
			clearInterval(liveCouponCheckTimer);
			liveCouponCheckTimer = null;
		}
	}

	onMounted(async () => {});

	async function handleOpenCouponList() {
		isAvailableCouponListPopupShow.value = true;
		await fetchCouponList();
	}

	async function fetchCouponList() {
		let isLive = courseDetailReactive.playType == CoursePlayType.Stream && courseDetailReactive.hasLivePlayback !== 1;
		if (isLive) {
			// 如果是真直播
			await fetchLiveCouponList(courseDetailReactive.courseTplId);
		} else {
			// 如果是录播或直播回放
			await fetchReplayCouponList(courseDetailReactive.courseTplId);
		}
	}

	// 获取直播间优惠券列表
	async function fetchLiveCouponList(courseId: string) {
		isCouponListLoading.value = true;
		try {
			const response = await getLiveCouponListRequest({ courseTplId: courseId });
			availableListCoupons.value = response || [];
		} catch (error) {
			console.error("获取直播间优惠券列表失败:", error);
			message.createMessageError(`获取直播间优惠券列表失败:${error}`);
		} finally {
			isCouponListLoading.value = false;
		}
	}

	// 获取录播/回放优惠券列表
	async function fetchReplayCouponList(courseId: string) {
		isCouponListLoading.value = true;
		try {
			const response = await getReplayCouponListRequest({ courseTplId: courseId });
			availableListCoupons.value = response || [];
		} catch (error) {
			console.error("获取优惠券列表失败:", error);
			message.createMessageError(`获取优惠券列表失败:${error}`);
		} finally {
			isCouponListLoading.value = false;
		}
	}

	// 领取直播间优惠券
	async function receiveLiveCoupon(coupon: CouponDataVO | IMCouponMessage) {
		isCouponListLoading.value = true;
		try {
			const response = await receiveLiveCouponRequest({
				data: {
					id: coupon?.pushId || coupon?.couponPushId  || undefined,
					courseTplId: courseDetailReactive.courseTplId,
					couponId: coupon.couponId,
					courseName: courseDetailReactive.title,
					playEnd: courseDetailReactive.playEndTime,
				},
			});
			if (coupon?.couponStatus) {
				coupon.couponStatus = "已领取";
			}
			// 修改当前优惠券的领取的状态
			coupon.isReceived = true;
			message.createMessageSuccess("领取成功，优惠券约五分钟到账");
		} catch (error) {
			console.error("领取直播间优惠券失败:", error);
			message.createMessageError(`领取直播间优惠券失败:${error}`);
			// 检查错误信息中是否包含"领取完"字眼
			if (error && String(error).includes("领取完")) {
				// 修改优惠券状态，使剩余数量为0
				coupon.receivedNum = coupon?.pushQuantity;
			}
			if (coupon?.couponStatus) {
				coupon.couponStatus = "重新领取";
			}
		} finally {
			isCouponListLoading.value = false;
		}
	}

	// 领取录播/回放优惠券
	async function receiveReplayCoupon(coupon: CouponDataVO | IMCouponMessage) {
		isCouponListLoading.value = true;
		try {
			console.log('coupon====>',coupon)
			const response = await receiveReplayCouponRequest({
				data: {
					id: coupon?.pushId || coupon?.couponPushId  || undefined,
					courseTplId: courseDetailReactive.courseTplId,
					couponId: coupon.couponId,
					courseName: courseDetailReactive.title,
					playEnd: courseDetailReactive.playEndTime,
				},
			});
			if (coupon?.couponStatus) {
				coupon.couponStatus = "已领取";
			}
			// 修改当前优惠券的领取的状态
			coupon.isReceived = true;
			message.createMessageSuccess("领取成功，优惠券约五分钟到账");
		} catch (error) {
			console.error("领取录播优惠券失败:", error);
			message.createMessageError(`领取录播优惠券失败:${error}`);
			// 检查错误信息中是否包含"领取完"字眼
			if (error && String(error).includes("领取完")) {
				// 修改优惠券状态，使剩余数量为0
				coupon.receivedNum = coupon?.pushQuantity;
			}
			if (coupon?.couponStatus) {
				coupon.couponStatus = "重新领取";
			}
		} finally {
			isCouponListLoading.value = false;
		}
	}

	// 统一领取优惠券函数
	async function receiveCoupon(coupon: CouponDataVO | IMCouponMessage) {
		let isLive = courseDetailReactive.playType == CoursePlayType.Stream && courseDetailReactive.hasLivePlayback !== 1;
		if (coupon?.couponStatus) {
			coupon.couponStatus = "领取中";
		}
		if (isLive) {
			await receiveLiveCoupon(coupon);
		} else {
			await receiveReplayCoupon(coupon);
		}
		// 如果优惠券存在couponStatus字段，只有im发送优惠券信息的才会手动添加这个字段
		if (coupon?.closeCountdown && coupon.closeCountdown > 0 && coupon?.couponStatus) {
			// 创建倒计时定时器
			let countdownTimer: number | null = null;

			// 开始倒计时
			countdownTimer = setInterval(() => {
				// 每次减一
				coupon.closeCountdown!--;

				// 检查是否倒计时结束
				if (coupon.closeCountdown <= 0) {
					// 清除定时器
					if (countdownTimer) {
						clearInterval(countdownTimer);
						countdownTimer = null;
					}

					// 关闭弹窗
					isCouponPopupShow.value = false;
					// 重置当前优惠券
					currentCoupon.value = null;
				}
			}, 1000);
		}
	}

	return {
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
	};
}

export default useCoupon;
