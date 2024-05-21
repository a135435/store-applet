import {JRequest} from "@/services/index"
const enum HomeApiEnum{
	swiperList="/applet/carouselImg/listImg",
}
interface SwiperListParams{
    CurrentPosition:number
}
export async function swiperList(params:SwiperListParams){
    return JRequest.get({
        url: `${HomeApiEnum.swiperList}?CurrentPosition=${params.CurrentPosition}`,
        requestConfig:{
			withToken:true
		}
    });
}