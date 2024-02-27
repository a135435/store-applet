import { ref } from "vue"
interface Rect {
	//窗口上边距
	mTSize : number;
    //胶囊按钮距离状态栏的距离
	mBSize : number;
	//胶囊按钮距离右边的距离
	mLSize : number;
	//胶囊按钮的高度
	rectbtnHeight:number;
	//胶囊按钮的大小
	rectbtnWidth : number;
	//窗口大小
	winWidth : number;
}
export default function () {
	const rectInfo = ref<Rect>({
		mTSize: 0,
		mBSize: 0,
		mLSize: 0,
		rectbtnWidth: 0,
		rectbtnHeight:0,
		winWidth: 0
	})
	const getRectSizeInfo = () : Rect => {
		uni.getSystemInfo({
			success: (res) => {
				const { top: btnTop, right: btnRight, width: btnWidth,height:btnHeight } = uni.getMenuButtonBoundingClientRect()
				const { statusBarHeight, screenWidth } = res
				const mLSize = screenWidth - btnRight
				const mBSize = btnTop - statusBarHeight
				rectInfo.value.mLSize = mLSize
				rectInfo.value.mBSize = mBSize
				rectInfo.value.mTSize = btnTop
				rectInfo.value.rectbtnWidth = btnWidth
				rectInfo.value.winWidth = screenWidth
				rectInfo.value.rectbtnHeight = btnHeight
				// console.log(res)
				// console.log(btnTop, 'btnTop')
				// console.log(btnHeight)
				// console.log(rectInfo.value)
			},
			fail: (err) => {
				console.log(err)
			}
		})
	}
	return {
		getRectSizeInfo,
		rectInfo
	}
}