import {ref, onUnmounted, computed, watch} from "vue";
import {useExamDetail} from "@/hooks/S/useExamDeatil"
import {useMessages} from "@/hooks/S/useMessage";
import {hbCountdownRequestPost, receiveTimeHbRequestPost} from '@/services/api/S/stream';
import {RoleTypeEnum} from "@/enum/S/role";
import {CourseStatusEnum, RoomStyleEnum} from "@/subPackages/S/Demo/type"
import {useUserStore} from "@/stores/S/user";
import {useExamSystemVar} from '@/subPackages/S/Demo/hooks/useExamSystemVar';
import {PointRuleTypeEnum, videoCompletion} from '@/services/api/S/points';
import type {JPointsNoticeV2TypeEnum} from "@/subPackages/S/components/JPointNoticeV2/type";
import {useExamStat} from "@/subPackages/S/components/JMedia/hooks/useExamState";
import {isFunction} from "@/utils/S/isUtils";

interface HbTimeInfoListType {
	isAvailability: number; // 红包是否可用
	hbType: number; // 红包奖励类型 1完播红包 2会员等级积分奖励红包或积分 3首次观看积分红包
	hbReceiveTime: number; // 红包领取时长
	money: string | number; // 红包金额
	point: string | number; // 积分数量
	completePoint: string | number; // 连续完播积分数量
	completeDay: string | number; // 连续完播天数
	tplLevelId?: string; // 如果是  会员等级积分奖励红包或积分，则有该等级id
}

interface HbCountdownResponseType {
	watchTime: number;
	hbTimeInfoList: HbTimeInfoListType[];
}

export function useCountDownHB(callBack?: Function) {
	const userStore = useUserStore();

	const { courseDetailReactive, examRoomConfigReactive } = useExamDetail();

	const { examSystemVarReactive } = useExamSystemVar();

	const { nowVideoTimeRef } = useExamStat()

	const message = useMessages();

	/** 红包显示 */
	const isHBShow = ref<boolean>(false);
	/** 红包倒计时和奖励弹窗 */
	const isHBPopupShow = ref(false);
	/*积分倒计时弹窗*/
	const isPointCountDownPopupShow = ref<boolean>(false);
	/** 剩余倒计时时间（秒） */
	const countdownTime = ref<number>(0);
	/** 定时器引用 */
	let countdownTimer:any = null;
	/** 完播时间*/
	const completeTime = parseInt(
		String(
			courseDetailReactive.playType === 0
				? courseDetailReactive.duration * (examRoomConfigReactive.periodPercent / 100)
				: courseDetailReactive.completionTime,
		),
		10,
	);
	/** 看课了多少时间*/
	let watchSec = 0;
	/** 红包时间倒计时时间列表*/
	let hbMemberLevelGradeList = ref<HbTimeInfoListType[]>([]);
	/** 当前显示的红包索引 */
	const currentHbIndex = ref<number>(-1);
	/** 当前显示的红包信息 */
	const currentHb = ref<HbTimeInfoListType | null>(null);
	/** 红包显示间隔定时器 */
	let hbIntervalTimer: any = null;

	// 计算行内样式对象 - 使用百分比位置，适配不同分辨率
	const countDownIconStyle = computed(() => {
		// 如果是拥有有积分的情况下，红包图标要往上调整位置
		// if (currentHb.value != null && (currentHb.value?.point > 0 || currentHb.value?.completePoint > 0)){
		// 	return {
		// 		top: `20px`,
		// 	};
		// }
		return {
			top: `${12 + 44 + 20}px`,
		};
	});

	// 计算行内样式对象 - 使用百分比位置，适配不同分辨率
	const countDownPointIconStyle = computed(() => {
		return {
			top: `20px`,
		};
	});
	const countOrdersIconStyle = computed(() => {
		let sum = 76 + 44 + 12
		// if(!isHBShow.value){
		//   sum = sum - 44 - 12
		// }
		// if (currentHb.value != null && (currentHb.value?.point > 0 || currentHb.value?.completePoint > 0)){
		//   sum = sum - 44 - 12
		// }
		// if(!isHBShow.value && (Number(currentHb?.value?.point > 0 ) || Number(currentHb?.value?.completePoint > 0))){
		//   sum = sum - 44 - 12
		// }
		return sum
	});
	const countFeedBackIconStyle = computed(() => {
		let sum = 76 + 44 + 12 + 44 + 12 + 44 + 12
		// if(!isHBShow.value){
		//   sum = sum - 44 - 12
		// }
		// if (currentHb.value != null && (currentHb.value?.point > 0 || currentHb.value?.completePoint > 0)){
		//   sum = sum - 44 - 12
		// }
		// if(!isHBShow.value && (Number(currentHb?.value?.point > 0 ) || Number(currentHb?.value?.completePoint > 0))){
		//   sum = sum - 44 - 12
		// }
		if(examRoomConfigReactive.roomStyle == RoomStyleEnum.course){
			sum = sum + 48 + 44 + 12 + 44 + 12
		}
		return sum
	});
	/**
	 * 获取红包数据后开始倒计时
	 */
	const startFinishWatchHbCountdown = async () => {
		// 先获取首次看课红包
		if (
			userStore.userInfo.isFirstWatchReward === 0 &&
			userStore.userInfo.type == RoleTypeEnum.Member &&
			examSystemVarReactive.isOpenMall &&
			userStore.userInfo.groupMgrId == courseDetailReactive.groupMgrId &&
			courseDetailReactive.status == CourseStatusEnum.success
		) {
			await fetchHbCountdown(PointRuleTypeEnum.NEW_REGISTER);
			const _userinfoCache = userStore.userInfo;
			_userinfoCache.isFirstWatchReward = 1;
			userStore.setUserInfo(_userinfoCache);
			if (hbMemberLevelGradeList.value && hbMemberLevelGradeList.value.length > 0) {
				// 获取数据后开始红包序列显示
				startHbSequenceCountDown();
			}
		} else {
			await fetchHbCountdown();
			if (hbMemberLevelGradeList.value && hbMemberLevelGradeList.value.length > 0) {
				// 获取数据后开始红包序列显示
				startHbSequenceCountDown();
			}
		}
	};

	/**
	 * 开始会员等级奖励红包
	 */
	const startMemberLevelGradeHbCountdown = async () => {
		await fetchHbCountdown();
		if (hbMemberLevelGradeList.value && hbMemberLevelGradeList.value.length > 0) {
			// 获取数据后开始红包序列显示
			startHbSequenceCountDown();
		}
	};

	/**
	 * 获取红包倒计时数据
	 */
	const fetchHbCountdown = async (viewType?: PointRuleTypeEnum) => {
		try {
			console.log("传参是====>", {
				data: {
					courseId: courseDetailReactive.id,
					playType: courseDetailReactive.playType,
					viewType: viewType ?? undefined,
				},
			});
			const res: HbCountdownResponseType = await hbCountdownRequestPost({
				data: {
					courseId: courseDetailReactive.id,
					playType: courseDetailReactive.playType,
					viewType: viewType ?? undefined,
				},
			});

			console.log("响应回来的数据是====>", res);
			if (res) {
				// 处理hbTimeInfoList
				if (Array.isArray(res.hbTimeInfoList)) {
					const processedList = res.hbTimeInfoList.map(item => {
						const processedItem = { ...item };
						// 遍历对象的所有属性
						for (const key in processedItem) {
							// tplLevelId这个字段不能转换成number类型
							if(key == 'tplLevelId'){
								continue;
							}
							if (typeof processedItem[key] === "string") {
								// 尝试转换为数字
								const numValue = Number(processedItem[key]);
								// 检查是否是有效数字
								if (!isNaN(numValue)) {
									processedItem[key] = numValue;
								}
							}
						}
						return processedItem;
					});
					hbMemberLevelGradeList.value.push(...processedList);

					// 根据hbReceiveTime属性从小到大排序
					hbMemberLevelGradeList.value.sort((a, b) => {
						return (a.hbReceiveTime || 0) - (b.hbReceiveTime || 0);
					});
				}
				watchSec = Number(res?.watchTime || 0);

				console.log("红包列表数据是hbMemberLevelGradeList====>", hbMemberLevelGradeList.value);
			}
		} catch (e) {
			message.createMessageError(`获取红包数据失败:${e}`);
		}
	};

	/**
	 * 开始开始会员等级奖励红包的倒计时
	 * 按顺序一个接一个显示红包，互斥显示
	 */
	const startHbSequenceCountDown = () => {
		console.log("开始开始快开始");
		// 清除可能存在的旧定时器
		if (hbIntervalTimer) {
			clearTimeout(hbIntervalTimer);
			hbIntervalTimer = null;
		}

		// 重置当前红包索引
		currentHbIndex.value = -1;
		currentHb.value = null;

		// 开始显示第一个红包
		showNextHb();
	};

	/**
	 * 显示下一个红包
	 */
	const showNextHb = () => {
		// 清除可能存在的倒计时定时器
		if (countdownTimer) {
			clearInterval(countdownTimer);
			countdownTimer = null;
		}

		// 索引加1，获取下一个红包
		currentHbIndex.value++;
		isHBShow.value = true;

		// 检查是否还有红包
		if (currentHbIndex.value >= hbMemberLevelGradeList.value.length) {
			console.log("所有红包已显示完毕");
			currentHb.value = null
			// isHBShow.value = false;
			// stopWatch()
			return;
		}

		// 获取当前红包信息
		currentHb.value = hbMemberLevelGradeList.value[currentHbIndex.value];

		// 如果没有红包、积分值，则直接跳过当前红包
		if (!currentHb.value?.money && !currentHb.value?.point && !currentHb.value?.completePoint) {
			showNextHb();
			return;
		}
		// 如果红包不可用，则直接跳过当前红包
		if (!currentHb.value.isAvailability) {
			showNextHb();
			return;
		}

		// 设置倒计时时间
		// 所有的红包都同步看了多少时间，根据hbReceiveTime倒计时总时间减去 当前看了多少秒
		countdownTime.value = currentHb.value.hbReceiveTime - watchSec
		console.log(`开始显示红包 ${currentHbIndex.value + 1}，倒计时 ${countdownTime.value} 秒`);

		// 开始倒计时
		if (countdownTime.value > 0) {
			countdownTimer = setInterval(countdownTick, 1000);
		} else {
			// 如果倒计时时间为0，立即可以点击
			console.log(`红包 ${currentHbIndex.value + 1} 立即可点击领取`);

			isHBPopupShow.value = true;
			isPointCountDownPopupShow.value = false
			// 如果是时长红包，则倒计时结束时，调用发积分接口
			if (currentHb.value.hbType == 1) {
				getCompletePointTask();
			}
			if (currentHb.value.hbType == 2 || Number(currentHb.value.tplLevelId) > 0) {
				receiveTimeHbRequestPost({
					data: {
						courseId: courseDetailReactive.id,
						tplLevelId: currentHb.value?.tplLevelId,
					},
				});
			}
		}
	};

	/**
	 * 倒计时 tick（每秒）：从 setInterval 回调中抽出，供正常倒计时与防挂机恢复共用
	 */
	const countdownTick = () => {
		countdownTime.value--;

		// 如果是等于5秒的时候,则启动回调
		if (Math.round(countdownTime.value) == 5) {
			if (callBack && isFunction(callBack)) {
				callBack();
			}
		}

		// 倒计时结束时
		if (countdownTime.value <= 0) {
			if (countdownTimer) {
				clearInterval(countdownTimer);
				countdownTimer = null;
			}

			isHBPopupShow.value = true;
			isPointCountDownPopupShow.value = false
			// 如果是完播红包，则倒计时结束时，调用发积分接口
			if (currentHb.value.hbType == 1) {
				getCompletePointTask();
			}
			// 如果是会员等级时长红包，则倒计时结束时，调用发积分接口
			if (currentHb.value.hbType == 2 || Number(currentHb.value.tplLevelId) > 0) {
				receiveTimeHbRequestPost({
					data: {
						courseId: courseDetailReactive.id,
						tplLevelId: currentHb.value?.tplLevelId,
					},
				});
			}

			console.log(`红包 ${currentHbIndex.value + 1} 倒计时结束，可点击领取`);
		}
	};

	/** 是否因防挂机弹窗暂停了红包倒计时 */
	let hbCountdownPausedByHangUp = false;
	/**
	 * 防挂机：暂停红包倒计时（保留剩余秒数，确定后续秒恢复）
	 */
	const pauseHbCountDown = () => {
		if (countdownTimer) {
			clearInterval(countdownTimer);
			countdownTimer = null;
			hbCountdownPausedByHangUp = true;
		}
	};
	/**
	 * 防挂机：恢复红包倒计时（按剩余秒数继续，不重置）
	 */
	const resumeHbCountDown = () => {
		if (!hbCountdownPausedByHangUp) return;
		hbCountdownPausedByHangUp = false;
		if (countdownTime.value > 0) {
			countdownTimer = setInterval(countdownTick, 1000);
		}
	};

	/**
	 * 打开红包
	 */
	const openHB = () => {
		if (isPointCountDownPopupShow.value){
			return
		}
		isHBPopupShow.value = true;
		isPointCountDownPopupShow.value = false
	};

	/**
	 * 打开积分倒计时
	 */
	const openPointCountDown = () => {
		if (isHBPopupShow.value){
			return
		}
		isPointCountDownPopupShow.value = true;
	};

	// 点击 开心收下 红包
	const clickReceiveHB = () => {
		if (countdownTime.value > 0) {
			isHBPopupShow.value = false;
		} else {
			// isHBShow.value = false;
			isHBPopupShow.value = false;

			// 2秒后显示下一个红包
			hbIntervalTimer = setTimeout(() => {
				console.log("2秒后显示下一个红包");
				showNextHb();
			}, 500);
		}
	};

	// 将秒数转换为MM:ss格式，或单独返回分钟/秒钟部分
	const formatSecondToTime = (seconds: number, type?: "minutes" | "seconds" | "full"): string => {
		const mins = Math.floor(Math.max(0, seconds) / 60);
		const secs = Math.max(0, seconds) % 60;

		// 返回格式化的分钟部分
		if (type === "minutes") {
			return mins.toString().padStart(2, "0");
		}

		// 返回格式化的秒钟部分
		else if (type === "seconds") {
			return secs.toString().padStart(2, "0");
		}

		// 默认返回完整格式 MM:ss
		return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
	};

	// 将秒数转换为xx小时XX分XX秒格式，值为0的单位不显示
	const formatTimeToFull = (seconds: number): string => {
		if (!seconds || seconds <= 0) {
			return "0分";
		}

		const hours = Math.floor(seconds / 3600);
		const minutes = Math.floor((seconds % 3600) / 60);
		const secs = seconds % 60;

		let result = "";

		// 只有当hours大于0时才显示小时单位
		if (hours > 0) {
			result += `${hours}小时`;
		}

		// 只有当minutes大于0时才显示分钟单位
		if (minutes > 0) {
			result += `${minutes}分`;
		}
		// 特殊情况：如果有小时但分钟为0，为了更自然的显示，添加分钟单位
		else if (hours > 0 && minutes === 0) {
			result += "0分";
		}

		// 只有当secs大于0时才显示秒单位，或者当没有小时和分钟时（纯秒数）
		if (secs > 0 || (hours === 0 && minutes === 0)) {
			result += `${secs}秒`;
		}

		return result;
	};

	// 获取发送的积分,要调用这个方法后端才会发积分
	async function getCompletePointTask(type?: JPointsNoticeV2TypeEnum) {
		if (examSystemVarReactive.isOpenMall && userStore.userInfo.type == RoleTypeEnum.Member) {
			try {
				const resp: any = await videoCompletion({
					courseId: courseDetailReactive.id,
					videoId: courseDetailReactive.videoEntityId,
					type,
				});
			} catch (e) {}
		}
	}

	// 是否已经运行过完播之后的代码
	let isAlreadyHandleAfterCompleteTime = false;
	/** 到达完播之后*/
	const afterCompleteTime = ()=>{
		if (isAlreadyHandleAfterCompleteTime){
			return
		}
		// 如果到了完播的时间，则再走一次红包流程，
		// 看看是不是有遗留的红包未使用，进行兜底。防止用户达到完播后领取不到红包
		try{
			hbMemberLevelGradeList.value = [];
			currentHbIndex.value = -1;
			countdownTime.value = 0;
			currentHb.value = null;
			if (hbIntervalTimer) {
				clearTimeout(hbIntervalTimer);
				hbIntervalTimer = null;
			}
			if (countdownTimer) {
				clearInterval(countdownTimer);
				countdownTimer = null;
			}
			startFinishWatchHbCountdown();
		}catch (e){
			console.log('完播之后处理发生错误')
		}finally {
			isAlreadyHandleAfterCompleteTime = true
		}
	}

	// 监听nowVideoTimeRef.value变化，记录下当前视频已看了多少秒
	const stopWatch = watch(() => nowVideoTimeRef.value, (newValue, oldValue) => {
		if (Number(newValue) > Number(oldValue)) {
			watchSec += 1;
			console.log('最新的watchSec是====>', watchSec)
		}
		// 如果到了完播的时间+5分钟后，则再走一次流程，看看是不是有遗留的红包未使用
		if (Number(newValue) >= (completeTime + 300)){
			afterCompleteTime()
		}
	})

	// 组件卸载时清除定时器
	onUnmounted(() => {
		if (countdownTimer) {
			clearInterval(countdownTimer);
			countdownTimer = null;
		}
		if (hbIntervalTimer) {
			clearTimeout(hbIntervalTimer);
			hbIntervalTimer = null;
		}
	});

	return {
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
		countFeedBackIconStyle,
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
	};
}
