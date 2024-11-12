import { isNullOrUnDef } from "@/utils/isUtils";
import { ref } from "vue";


interface RouteProps {
    /** 跳转的路径*/
    url: string,
    /** 附带参数*/
    props: Record<string, string | number | undefined>
}

const routeRef = ref<RouteProps>({
    url:'',
    props:{}
})
const isCanUse = wx.canIUse('onAppRouteDone')
function init() {
    unmounted()
    if(isCanUse){
        wx.onAppRouteDone(res => {
            routeRef.value = {
                url:res.path,
                props:isNullOrUnDef(res.query)?{}:res.query 
            }
        });
    }

}
function unmounted() {
    isCanUse && wx.offAppRouteDone();
    routeRef.value = {
        url:'',
        props:{}
    }
}

export function useRoute() {
    return {
        routeRef,
        unmounted,
        init,
    }
}