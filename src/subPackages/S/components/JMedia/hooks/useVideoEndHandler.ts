import {computed, onBeforeMount, onMounted, reactive, ref, watch, onBeforeUnmount} from "vue";
import {useExamStat} from "@/subPackages/S/components/JMedia/hooks/useExamState";
import {useExamDetail} from "@/hooks/S/useExamDeatil"
import {firstFinishRecordCourse} from "@/services/api/S/stream";
import {RoomStyleEnum} from "@/subPackages/S/Demo/type"

/**
 * 视频完播后执行的相关处理代码
 */
export function useVideoEndHandler() {
	const {
		isVideoEndOnThisTurn,
		setVideoEndOnThisTurn,
		setNowVideoTimeRef,
		setVideoInitProgressRef,
		nowVideoTimeRef
	} = useExamStat();

	const {courseDetailReactive, examRoomConfigReactive} = useExamDetail();

	return {}
}
