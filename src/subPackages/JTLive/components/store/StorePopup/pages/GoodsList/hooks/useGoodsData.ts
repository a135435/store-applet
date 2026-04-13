/**
 * @module components/store/StorePopup/pages/GoodsList/hooks/useGoodsData
 * @description 商品列表数据管理 Hook
 * @author JTLive Team
 * @date 2026-04-06
 *
 * @description
 * 管理直播间商品列表的数据加载、筛选和分页逻辑。
 * 支持两种数据源模式：
 * 1. 房间商品源：从页面上下文获取主播推送的商品列表
 * 2. 接口商品源：从后端接口查询商品列表
 *
 * @features
 * - 双数据源支持：房间推送商品 + 接口查询商品
 * - 关键词搜索：按商品名称过滤
 * - 分类筛选：按商品分类过滤
 * - 分类提取：自动从商品列表提取分类标签
 * - 分页加载：接口模式下的分页请求
 * - 下拉刷新：scroll-view 下拉刷新支持
 * - 加载状态：loading/noData 状态管理
 *
 * @param modal 搜索条件
 * @param modal.keyword - 搜索关键词
 * @param modal.cateId - 分类ID
 * @param modal.courseTplId - 课程模板ID
 *
 * @param options 配置选项
 * @param options.roomGoodsList - 房间推送商品列表 Ref
 * @param options.roomGoodsLoading - 房间商品加载状态 Ref
 *
 * @example
 * ```typescript
 * const {
 *   goodsList,
 *   cateList,
 *   loadGoodsData,
 *   filterGoodsList,
 *   reloadGoodsData,
 * } = useGoodsData(modal, {
 *   roomGoodsList: pageContext.goodsList,
 *   roomGoodsLoading: pageContext.isStoreLoading,
 * })
 * ```
 */

import { ref, reactive, watch, computed } from "vue";
import type { Ref } from "vue";
import { queryGoodslist } from "@/services/api/S/product";
import { isNullOrUnDef, isArray } from "@/utils/isUtils";
interface PageVo {
  current: number;
  size: number;
  total: number;
}

interface UseGoodsDataOptions {
  roomGoodsList?: Ref<any[]>;
  roomGoodsLoading?: Ref<boolean>;
  playType?: number;  // 0=录播，1=直播
}

/** 规范化商品列表数据 */
function normalizeGoodsList(records: any[], playType?: number) {
  return (records || []).map((item) => {
    // 直播模式(playType === 1)默认显示所有商品
    // 录播模式(playType === 0)有自动配置列表时默认不显示，由 Card 组件根据播放时间控制
    const isShowDefault = playType === 1 ? true : !isArray(item.productAutoConfigList);
    return {
      ...item,
      frontName: item.productName || item.frontName,
      isShow: isShowDefault,
    };
  });
}

export function useGoodsData(modal: Ref<any>, options: UseGoodsDataOptions = {}) {
  // 实例级变量，避免多组件共享状态
  const pageVo = reactive<PageVo>({
    current: 1,
    size: 150,
    total: 0,
  });
  const loadStatus = ref<"loading" | "noData">("loading");
  const isPullLoadingRef = ref<boolean>(false);
  const listFinishedRef = ref<boolean>(false);
  const isLoading = ref<boolean>(false);
  const playType = options.playType ?? 1;  // 默认直播模式

  /** 商品列表（过滤后） */
  const goodsList = ref<any[]>([]);
  /** 临时商品列表（原始数据备份） */
  const tempGoodsList = ref<any[]>([]);
  /** 分类列表 */
  const cateList = ref<Array<any>>([]);

  /** 判断是否使用房间商品源 */
  const hasRoomGoodsSource = () => !!options.roomGoodsList;

  /** 同步商品列表状态并提取分类 */
  const syncGoodsListState = (records: any[], callback?: () => void) => {
    const normalizedList = normalizeGoodsList(records, playType);

    goodsList.value = normalizedList;
    tempGoodsList.value = normalizedList;
    pageVo.current = 1;
    pageVo.total = normalizedList.length;
    listFinishedRef.value = true;
    getCateListData();
    callback && callback();
  };

  /** 同步房间商品列表（处理关键词/分类筛选） */
  const syncRoomGoodsList = (callback?: () => void) => {
    syncGoodsListState(options.roomGoodsList?.value || [], callback);
    if (modal.value.keyword) {
      filterGoodsList("keyword");
      return;
    }
    if (!isNullOrUnDef(modal.value.cateId) && modal.value.cateId !== "") {
      filterGoodsList("category");
    }
  };

  /**
   * 加载商品列表
   * - 房间商品源：同步推送商品并筛选
   * - 接口商品源：请求后端接口获取
   */
  const getGoodsList = async (callback?: () => void) => {
    let keepRoomLoadingState = false;
    try {
      if (hasRoomGoodsSource()) {
        const roomGoodsList = options.roomGoodsList?.value || [];
        const roomGoodsLoading = !!options.roomGoodsLoading?.value;

        if (roomGoodsLoading && !roomGoodsList.length) {
          keepRoomLoadingState = true;
          isLoading.value = true;
          loadStatus.value = "loading";
          goodsList.value = [];
          tempGoodsList.value = [];
          cateList.value = [];
          pageVo.current = 1;
          pageVo.total = 0;
          return;
        }

        isLoading.value = false;
        loadStatus.value = "noData";
        syncRoomGoodsList(callback);
        return;
      }

      isLoading.value = true;
      loadStatus.value = "loading";
      const params: any = {
        data: {
          // productName: modal.value.keyword,
          courseId: modal.value.courseTplId,
        },
        pageVO: {
          current: pageVo.current,
          size: pageVo.size,
        },
      };
      let { records, total } = await queryGoodslist(params);
      //过滤非处方
      // records = records.filter(item => item.isPres == 0);
      records = normalizeGoodsList(records, playType);
      if (pageVo.current == 1) {
        goodsList.value = records;
      } else {
        goodsList.value.push(...records);
      }
      tempGoodsList.value = goodsList.value;
      //筛选分类
      getCateListData();
      pageVo.total = Number(total);
      callback && callback();
    } catch (e) {
      listFinishedRef;
      uni.showToast({ title: `获取失败：${e}`, icon: "none" });
    } finally {
      if (keepRoomLoadingState) {
        isPullLoadingRef.value = false;
        return;
      }
      isLoading.value = false;
      isPullLoadingRef.value = false;
      if (pageVo.current * pageVo.size >= pageVo.total) {
        isLoading.value = true;
        loadStatus.value = "noData";
        return;
      }
      loadStatus.value = "loading";
    }
  };

  /** 分页加载更多商品（仅接口模式） */
  const loadGoodsData = () => {
    if (hasRoomGoodsSource()) {
      loadStatus.value = "noData";
      return;
    }

    if (pageVo.current * pageVo.size < pageVo.total) {
      pageVo.current++;
      getGoodsList();
    }
  };
  /**
   * 搜索过滤数据
   * @param type - 过滤类型
   *   - 'keyword': 按关键词过滤
   *   - 'category': 按分类过滤
   */
  const filterGoodsList = (type: "keyword" | "category") => {
    // 直播模式下默认显示，录播模式下检查是否有自动配置
    const getIsShowDefault = () => playType === 1 ? true : false;

    switch (type) {
      case "keyword":
        if (modal.value.keyword === "" && !modal.value.cateId) {
          goodsList.value.forEach((item) => {
            item.isShow = playType === 1 ? true : !isArray(item.productAutoConfigList);
          });
          return;
        }
        if (modal.value.keyword === "" && modal.value.cateId) {
          goodsList.value.forEach((item) => {
            const baseShow = playType === 1 ? true : !isArray(item.productAutoConfigList);
            item.isShow = item.cateId == modal.value.cateId && baseShow;
          });
          return;
        }
        if (modal.value.keyword && !modal.value.cateId) {
          goodsList.value.forEach((item) => {
            const baseShow = playType === 1 ? true : !isArray(item.productAutoConfigList);
            item.isShow = !isNullOrUnDef(item.frontName) && item.frontName.includes(modal.value.keyword) && baseShow;
          });
          return;
        }
        goodsList.value.forEach((item) => {
          const baseShow = playType === 1 ? true : !isArray(item.productAutoConfigList);
          item.isShow =
            !isNullOrUnDef(item.frontName) &&
            item.frontName.includes(modal.value.keyword) &&
            item.cateId == modal.value.cateId &&
            baseShow;
        });
        break;
      case "category":
        modal.value.keyword = "";
        if (!modal.value.cateId) {
          goodsList.value.forEach((item) => {
            item.isShow = playType === 1 ? true : !isArray(item.productAutoConfigList);
          });
          return;
        }
        goodsList.value.forEach((item) => {
          const baseShow = playType === 1 ? true : !isArray(item.productAutoConfigList);
          item.isShow =
            item.cateId == modal.value.cateId &&
            baseShow;
        });
        break;
    }
  };
  /** 重载商品数据（清空并重新请求） */
  const reloadGoodsData = () => {
    listFinishedRef.value = false;
    goodsList.value = [];
    tempGoodsList.value = [];
    cateList.value = [];
    pageVo.current = 1;
    pageVo.total = 0;

    if (hasRoomGoodsSource()) {
      return Promise.resolve(getGoodsList());
    }

    return getGoodsList();
  };
  /** 下拉刷新 */
  const onRefresh = () => {
    isPullLoadingRef.value = true;
    reloadGoodsData();
  };
  /** 刷新复位（关闭下拉刷新状态） */
  const handleRefreshStore = () => {
    isPullLoadingRef.value = false;
  };

  /**
   * 提取分类列表
   * - 从商品列表中提取 cateId + cateName
   * - 去重后添加"全部"选项
   */
  function getCateListData() {
    const _tempList = [];
    const _cateList = goodsList.value
      .filter((item) => item.cateId && !isNullOrUnDef(item.cateName))
      .map((item, index) => ({ id: item.cateId, name: item.cateName }));
    _cateList.forEach((item) => {
      const isIn = _tempList.some((_item) => _item.id == item.id);
      if (!isIn) {
        _tempList.push(item);
      }
    });
    cateList.value = _tempList;
    if (cateList.value.length > 0) {
      cateList.value.unshift({
        id: "",
        name: "全部",
      });
    }
  }

  /**
   * 监听房间商品列表变化
   * - 当 loading 结束且有数据时同步
   */
  watch(
    () => options.roomGoodsList?.value,
    (newList) => {
      if (!hasRoomGoodsSource()) {
        return;
      }
      // 当商品列表变化且不在加载状态时同步
      if (!options.roomGoodsLoading?.value && newList) {
        syncRoomGoodsList();
      }
    },
    { deep: true },
  );

  /**
   * 监听房间商品加载状态变化
   * - 当 loading 从 true 变为 false 时同步数据
   */
  watch(
    () => options.roomGoodsLoading?.value,
    (loading, prevLoading) => {
      if (!hasRoomGoodsSource()) {
        return;
      }
      // 加载完成时同步数据
      if (prevLoading === true && loading === false) {
        syncRoomGoodsList();
      }
    },
  );

  return {
    goodsList,
    tempGoodsList,
    getGoodsList,
    isLoading,
    loadGoodsData,
    reloadGoodsData,
    onRefresh,
    listFinishedRef,
    isPullLoadingRef,
    filterGoodsList,
    cateList,
    handleRefreshStore,
    loadStatus,
  };
}
