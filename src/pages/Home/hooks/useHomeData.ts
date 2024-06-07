import { ref, computed, type StyleValue } from "vue";
import { useRectInfo } from "@/hooks";
export default function () {
  const { rectInfo } = useRectInfo();
  const headerInfo = ref({
    logo: "https://img1.baidu.com/it/u=1212710060,1182899515&fm=253&app=138&size=w931&n=0&f=JPEG&fmt=auto?sec=1717779600&t=ae2aa2125adc06c93c1326ae16379866",
    title:
      "正济堂店正济堂店正济堂店正济堂店正济堂店正济堂店正济堂店正济堂店正ddddd济堂店正济堂店正济堂店",
    desc: "三十年老店，中国各地千万用户健康的第一选择三十年老店，中国各地千万用户健康的第一选择三十年老店，中国各地千万用户健康的第一选择三十年老店，中国各地千万用户健康的第一选择",
  });
  const customStyleTitle = computed<StyleValue>(() => {
    return {
      textAlign: headerInfo.value.desc ? "left" : "center",
      height: headerInfo.value.desc ? "auto" : "100%",
      justifyContent: headerInfo.value.desc ? "flex-start" : "center",
      paddingLeft: headerInfo.value.desc ? "0" : "65rpx",
    };
  });
  const customStyleHeader = computed<StyleValue>(() => {
    return {
      alignItems: headerInfo.value.desc ? "flex-start" : "center",
      justifyContent: headerInfo.value.desc ? "flex-start" : "center",
    };
  });
  const customStyleContent = computed<StyleValue>(() => {
    return {
      width: `${
        rectInfo.value.winWidth -
        rectInfo.value.rectbtnWidth -
        rectInfo.value.mLSize * 3 -
        1 -
        24
      }px`,
    };
  });
  const getHeaderInfo = () => {
    try {
    } catch (error) {
      console.log(error);
    }
  };
  return {
    headerInfo,
    getHeaderInfo,
    customStyleTitle,
    customStyleHeader,
    customStyleContent,
  };
}
