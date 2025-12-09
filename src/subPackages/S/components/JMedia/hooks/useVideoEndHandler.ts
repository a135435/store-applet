import {computed, onBeforeMount, onMounted, reactive, ref, watch, onBeforeUnmount} from "vue";
import {useExamStat} from "@/subPackages/S/components/JMedia/hooks/useExamState";
import {useExamDetail} from "@/hooks/S/useExamDeatil"
import {firstFinishRecordCourse} from "@/services/api/S/stream";
import {RoomStyleEnum} from "@/subPackages/S/Demo/type"

/**
 * 视频完播后执行的相关处理代码
 */
export function useVideoEndHandler() {
	const {isVideoEndOnThisTurn, setVideoEndOnThisTurn, setNowVideoTimeRef, setVideoInitProgressRef} = useExamStat();

	const {courseDetailReactive, examRoomConfigReactive} = useExamDetail();

	const handleFirstFinishRecordCourse = async () => {
		try {
			await firstFinishRecordCourse(courseDetailReactive.id);
		} catch (e) {
			console.log("上传完播状态到课程详情失败" + e);
		}
	};

	watch(
		() => isVideoEndOnThisTurn.value,
		(newValue) => {
			console.log("检测到视频完播啦");
			// 如果是录播课程的伪直播模式，则调用接口，将其标记为当前用户看课的记录 courseFirstFinishStatus 为 true
			if (newValue && courseDetailReactive.playType == 0 && examRoomConfigReactive.roomStyle == RoomStyleEnum.stream && !courseDetailReactive.courseFirstFinishStatus) {
				handleFirstFinishRecordCourse();
			}
		}
	);

	return {}
}
