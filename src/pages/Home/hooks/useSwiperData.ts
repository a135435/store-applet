import { ref } from "vue";
import { BannerTargetType } from "@/enum/systemConfigEnum";
import { swiperList } from "@/services/api/home";
import { useCommon } from "@/hooks";

type Position = 1 | 2 | 3 | 5;

interface Params {
  CurrentPosition: Position;
}

interface SwiperItem {
  id: string | number;
  redirect: BannerTargetType;
  articleId?: string;
  productId?: string;
  externalLink?: string;
  [key: string]: any;
}

export default function () {
  const { jumpToUrl } = useCommon();
  const swiperData = ref<SwiperItem[]>([]);

  const getSwiperData = async (position: Position) => {
    try {
      const params: Params = {
        CurrentPosition: position,
      };
      const res = await swiperList(params);
      swiperData.value = res;
    } catch (error) {
      console.log(`获取轮播图失败：${error}`);
    }
  };

  const handleSwiperClick = (item: SwiperItem) => {
    // 无跳转目标
    if (item.redirect === BannerTargetType.DEFAULT) {
      return;
    }

    // 小程序商品详情页
    if (item.redirect === BannerTargetType.MINI_PROGRAM_GOODS_DETAIL) {
      jumpToUrl("GoodsDetail", {
        id: item.productId,
      });
      return;
    }

    // 文章详情页
    if (item.redirect === BannerTargetType.ARTICLE_DETAIL) {
      jumpToUrl("ContentArticleDetail", {
        id: item.articleId,
      });
      return;
    }

    // 外部链接
    if (item.redirect === BannerTargetType.EXTERNAL_LINK && item.externalLink) {
      if (item.externalLink.startsWith('https://QrLink')){
        handleExternalCourseLink(item.externalLink.replace('https://', ''));
      }else{
        handleExternalLink(item.externalLink);
      }
      return;
    }
  };
  /**
   * 处理外部看课链接跳转
   */
  const handleExternalCourseLink = (url: string) => {
    if (!url) return;
    // 使用 uni-app 的跳转外部链接方法
    // state 是外部看课链接（可能带 query），必须编码，否则 `&` 会截断成残缺 state
    uni.navigateTo({
      url: `/subPackages/S/WebView/Check?state=${encodeURIComponent(url)}`,
      fail: (err) => {
        console.error('跳转外部链接失败:', err);
      }
    })
  }
  /**
   * 处理外部链接跳转
   */
  const handleExternalLink = (url: string) => {
    if (!url) return;

    // 检查是否为合法URL
    if (!isValidUrl(url)) {
      console.warn('无效的外部链接:', url);
      return;
    }

    // 使用 uni-app 的跳转外部链接方法
    uni.navigateTo({
      url: `/pages/Webview/index?src=${encodeURIComponent(url)}`,
      fail: (err) => {
        console.error('跳转外部链接失败:', err);
        // 备用方案：直接使用 web-view 或复制链接
        handleFallbackExternalLink(url);
      }
    });
  };

  /**
   * 验证URL格式
   */
  const isValidUrl = (url: string): boolean => {
    if (!url || typeof url !== 'string') {
      return false;
    }
    
    // 更宽松的 URL 正则，兼容各种格式
    const urlRegex = /^(https?|ftp):\/\/([^\s/$.?#].[^\s]*)$/i;
    // 或者更简单的版本
    // const urlRegex = /^https?:\/\/.+/i;
    
    return urlRegex.test(url.trim());
  };

  /**
   * 外部链接跳转备用方案
   */
  const handleFallbackExternalLink = (url: string) => {
    // 方案1：使用 web-view 组件跳转
    uni.navigateTo({
      url: `/pages/WebView/index?url=${encodeURIComponent(url)}`
    }).catch(() => {
      // 方案2：复制链接到剪贴板
      uni.setClipboardData({
        data: url,
        success: () => {
          uni.showToast({
            title: '链接已复制，请在浏览器中打开',
            icon: 'none'
          });
        }
      });
    });
  };

  return {
    swiperData,
    getSwiperData,
    handleSwiperClick,
  };
}