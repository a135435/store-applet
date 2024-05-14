import {JRequest} from "@/services/index"
const enum HomeApiEnum{
	swiperList="/applet/carouselImg/listImg",
}
export async function swiperList(){
    return JRequest.post({
        url: HomeApiEnum.swiperList,
        requestConfig:{
			withToken:true
		}
    });
}