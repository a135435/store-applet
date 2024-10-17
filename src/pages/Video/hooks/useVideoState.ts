import { reactive } from "vue";

/**
 * @description 视频状态管理
 */
export default function useVideoState() {
    return reactive({
		originList: [] as any, // 源数据
		displaySwiperList: [] as any, // swiper需要的数据
		displayIndex: 0, // 用于显示swiper的真正的下标数值只有：0，1，2。
		originIndex: 0, // 记录源数据的下标
		current: 0,
		oid: 0,
		showControls: "",
		toggleShow: true, // 显示面板
		videoContexts: [] as any,
		isFirstLoad: true,
		currentPlayingId: null, // 当前播放的视频id
		currentVideoDuration: 0, // 当前视频总播放时长
		nowPlayTime: 0, // 当前播放时间
		value: 0, // 当前滑块的值
		isPlayend: false, // 是否播放结束
		isSliderIng: false, // 滑块是否正在拖动
		initialTime: 0, // 初始化时间
    });
}