import { ref, watch, onBeforeUnmount, onMounted, nextTick } from "vue";
import { isArray, isNullOrUnDef } from "@/utils/isUtils";
import { isQWEnv } from "@/utils/envUtils";
import { CommentTypeEnum } from "@/services/api/S/comments";
import { useComment } from "@/subPackages/S/Demo/components/CourseCommentWrapper/hooks/useComment";
import { useExamSystemVar } from "@/subPackages/S/Demo/hooks/useExamSystemVar";
import { useExamStat } from "@/subPackages/S/components/JMedia/hooks/useExamState";
import { useGoodsData } from "@/subPackages/S/Demo/views/StreamRoomStyleView/components/StorePopup/Pages/GoodsList/hooks/useGoodsData";
export function useStoreAutoDownUp(courseDetailReactive) {
  const { eventsPoolListRef } = useComment();
  const { examSystemVarReactive } = useExamSystemVar();
  const { nowVideoTimeRef } = useExamStat();
  const modal = ref({
    courseTplId: courseDetailReactive.courseTplId,
  });
  const { getGoodsList, goodsList } = useGoodsData(modal);
  const goodsDownList = ref<any>([]);
  const storeShelveShowRef = ref<boolean>(false);
  const storeUpShowRef = ref<boolean>(false);
  const isShowCartRef = ref<boolean>(false);
  const checkCartDisplayTimer = ref(null);
  const timerUp = ref(null);
  const timerDown = ref(null);
  const nomalUpTip = "即将有大量商品上架，快去看看吧！";
  const goodsUpTip = ref<string>(nomalUpTip);
  //上架5分钟间隔时间
  const gapTime = 5 * 60 * 1000;
  const upOldTime = ref<number>(0);
  const downOldTime = ref<number>(0);
  const goodsUpList = ref<any>([]);
  const recommendProductInfo = ref<any>({});
  const recommendProductList = ref<any>([]);
  function setStoreUpShowStatus(status: boolean) {
    storeUpShowRef.value = status;
  }

  function setStoreShelveShowStatus(status: boolean) {
    storeShelveShowRef.value = status;
  }

  //5秒后关闭
  function startUpTime() {
    timerUp.value = setTimeout(() => {
      if (!storeUpShowRef.value) {
        return;
      }
      setStoreUpShowStatus(false);
      timerUp.value = null;
      clearTimeout(timerUp.value);
    }, 5000);
  }
  //一分钟后关闭
  function startDownTime() {
    timerDown.value = setTimeout(() => {
      if (!storeShelveShowRef.value) {
        return;
      }
      setStoreUpShowStatus(false);
      timerDown.value = null;
      clearTimeout(timerDown.value);
    }, 60 * 1000);
  }
  function handleUpGap() {
    if (goodsUpList.value.length && !storeUpShowRef.value) {
      const curTime = new Date().getTime();
      //首次消息直接播报
      if (!upOldTime.value) {
        console.log("显示上架弹窗");
        upOldTime.value = curTime;
        setStoreUpShowStatus(true);
      } else if (curTime - upOldTime.value > gapTime) {
        //5分钟内不再播报
        console.log("5分钟间隔到上架");
        setStoreUpShowStatus(true);
      }
      //直播课默认获取第一个提示
      goodsUpTip.value = goodsUpList.value[0].shelfTipWord || nomalUpTip;
    }
  }
  function handleDownGap() {
    if (goodsDownList.value.length && !storeShelveShowRef.value) {
      const curTime = new Date().getTime();
      //首次消息直接播报
      if (!downOldTime.value) {
        console.log("显示下架弹窗");
        downOldTime.value = curTime;
        setStoreShelveShowStatus(true);
      } else if (curTime - downOldTime.value > gapTime) {
        //5分钟内不再播报
        console.log("5分钟间隔到下架");
        setStoreShelveShowStatus(true);
      }
    }
  }
  async function checkGoodsUpStatus() {
    console.log(examSystemVarReactive, "examSystemVarReactive");
    if (
      (!courseDetailReactive.exclusiveLinkUrl ||
        (courseDetailReactive.exclusiveLinkUrl &&
          !examSystemVarReactive.isOpenExclusive)) &&
      examSystemVarReactive.isOpenMall
    ) {
      if (courseDetailReactive.isShowProduct === 0) {
        isShowCartRef.value = false;
      } else {
        if (courseDetailReactive.playType == 1) {
          isShowCartRef.value =
            courseDetailReactive.productSwitch == 1 ? true : false;
        } else {
          isShowCartRef.value = goodsList.value.length > 0;
        }
      }
    }
  }

  async function getUpGoods() {
    if (!isShowCartRef.value) {
      return;
    }
    await nextTick();
    const nowTime = nowVideoTimeRef.value + 1;
    if (Object.keys(recommendProductInfo.value).length) {
      //检查是否下架
      const _productShelfTime =
        Number(recommendProductInfo.value.productShelfTime) || 0;
      //下架时间
      const _productShelfDownTime =
        Number(recommendProductInfo.value.productShelfDownTime) || 0;
      let downTime = _productShelfDownTime;
      if (recommendProductInfo.value.shelfDownType == 1) {
        downTime = _productShelfTime + _productShelfDownTime * 60;
      }
      const diffTime = downTime - nowTime;
      console.log(nowTime, "当前时间==222");
      console.log(downTime, "下架时间==222");
      console.log(diffTime, "差值==222")
      console.log(recommendProductInfo.value, "当前推荐商品");
			if (recommendProductInfo.value.isAutoShelf == 1){
				if (diffTime <= 0) {
					recommendProductInfo.value = {};
				}
			}
    }
		
		let maxProductShelfTime:number = 0 // 最大的那个上架时间
    recommendProductList.value.every((item) => {
      const productShelfTime = Number(item.productShelfTime) || 0;
      const productShelfDownTime = Number(item.productShelfDownTime) || 0;
      let downTime = productShelfDownTime;
      if (item.shelfDownType == 1) {
        downTime = productShelfTime + productShelfDownTime * 60;
      }
      // console.log(nowTime, "当前时间==1111");
      // console.log(downTime, "下架时间==111");
      //符合上架条件推荐
      if (
        item.isRecommend == 1 &&
        nowTime >= productShelfTime
      ) {
				// 如果开启了下架时间，则根据下架时间前来推荐商品
	      if(item.isAutoShelf == 1 ){
					if (nowTime < downTime){
						if (maxProductShelfTime < productShelfTime) {
							recommendProductInfo.value = item;
							maxProductShelfTime = productShelfTime
							console.log("时间范围内推荐的商品", item.frontName);
						}
						return false
					}
	      }else{
		      // 如果没有开启下架时间，则一直推荐。
					if (maxProductShelfTime < productShelfTime) {
						recommendProductInfo.value = item;
						maxProductShelfTime = productShelfTime
						console.log("时间范围内推荐的商品", item.frontName);
					}
	      }
      }
			return true
    });
    // handleUpGap();
    // console.log(nowTime, "当前时间");
    // console.log(courseDetailReactive.duration, "课程时长");
    if (
      nowVideoTimeRef.value == 0 ||
      nowTime == courseDetailReactive.duration
    ) {
      console.log("开头结尾重置推荐");
      recommendProductInfo.value = {};
    }
  }

  function getRecommendList() {
    let sleepTime = Math.max(Number(Math.random().toFixed(2)) * 1000, 100);

    if (checkCartDisplayTimer.value) {
      clearTimeout(checkCartDisplayTimer.value);
      checkCartDisplayTimer.value = null;
    }
    checkCartDisplayTimer.value = setTimeout(async () => {
      getGoodsList(() => {
        recommendProductList.value = goodsList.value.reduce((pre, item) => {
          if (item.productAutoConfigList) {
            const productList = item.productAutoConfigList.map((config) => {
              return {
                ...item,
                ...config,
              };
            });
            pre.push(...productList);
          } else {
            pre.push(item);
          }
          return pre;
        }, []);
        recommendProductInfo.value = {};
        console.log(recommendProductList.value, "推荐商品列表");
        checkGoodsUpStatus();
      });
    }, sleepTime);
  }
  watch(
    () => storeUpShowRef.value,
    (val) => {
      //录播课不允许倒计时
      if (val && courseDetailReactive.playType == 1) {
        startUpTime();
        return;
      }
      goodsUpList.value = [];
      goodsUpTip.value = nomalUpTip;
      clearTimeout(timerUp.value);
    }
  );

  watch(
    () => storeShelveShowRef.value,
    (val) => {
      if (val) {
        startDownTime();
        return;
      }
      goodsDownList.value = [];
      clearTimeout(timerDown.value);
    }
  );
  watch(
    courseDetailReactive,
    () => {
      console.log(courseDetailReactive, "courseDetailReactive====");
      if (courseDetailReactive.courseTplId) {
        modal.value.courseTplId = courseDetailReactive.courseTplId;
        getRecommendList();
      }
    },
    {
      immediate: true,
    }
  );
  watch(
    () => nowVideoTimeRef.value,
    () => {
      getUpGoods();
    },
    {
      immediate: true,
    }
  );
  watch(
    eventsPoolListRef,
    (newVal) => {
      if (isArray(newVal) && newVal.length) {
        newVal.forEach((item) => {
          if (
            item.type == CommentTypeEnum.productSortChange &&
            item.isUsed !== true
          ) {
            console.log(item, "课程商品变动");
            modal.value.courseTplId = courseDetailReactive.courseTplId;
            getRecommendList();
            item.isUsed = true;
          }
        });
      }
    },
    { deep: true }
  );
  onBeforeUnmount(() => {
    clearTimeout(timerUp.value);
    clearTimeout(timerDown.value);
    clearTimeout(checkCartDisplayTimer.value);
  });
  return {
    storeShelveShowRef,
    setStoreShelveShowStatus,
    storeUpShowRef,
    setStoreUpShowStatus,
    goodsUpList,
    goodsUpTip,
    goodsDownList,
    recommendProductInfo,
  };
}
