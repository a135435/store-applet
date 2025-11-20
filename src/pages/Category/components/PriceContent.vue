<template>
  <slot v-if="isUseSlot">
    <!-- 提示仅会员可见 -->
    <template v-if="!getIsShowPrice">
      <span class="member-price" style="font-size: 24rpx;">￥</span>
      <span class="member-price">仅会员可见 {{!getIsShowPrice}}</span>
    </template>
    <view v-else class="cure-price" :style="customSlotDefaultStyle">
      ￥<text>{{ dailyCost.toFixed(remainder) }}</text>元/日
    </view>
  </slot>
  
  <view class="shop-price" :style="customStyle" v-else>
    <view class="price-icon" :style="pricePreStyle">￥</view>
    <!-- 提示仅会员可见 -->
    <template v-if="!getIsShowPrice">
      <span class="member-price">仅会员可见</span>
    </template>
    <template v-else>
      <view class="price-warp" :style="priceStyle" v-if="isAutoComputed">
        <template v-if="priceInfo.max > 0">
          {{`${priceInfo.min.toFixed(remainder)}~${priceInfo.max.toFixed(remainder)}`}}
        </template>
        <template v-else>
          {{ priceInfo.min.toFixed(remainder) }}
        </template>
      </view>
      <view class="price-warp" :style="priceStyle" v-else>
        {{ priceStr }}
      </view>
      <view class="price-icon" :style="pricePreStyle">{{ remainderStr }}</view>
    </template>
    <span class="store_commodity_item_original_price" v-if="marketPriceStr && !getIsShowPrice">
      {{ `￥${marketPriceStr}` }}
    </span>
    <view class="price-suffix" v-if="isSuffix">{{ suffix }}</view>
  </view>
</template>

<script setup lang="ts">
import { computed, type StyleValue } from "vue";
import { storeToRefs } from "pinia";
import { isNumber } from "@/utils/isUtils";
import {
  systemStore,
  useSystemStoreWithoutSetup,
} from "@/stores/modules/system";

interface PriceInfo {
  max: number;
  min: number;
}

interface Props {
  // 规格信息
  skuInfo?: any;
  // 是否使用价格插槽 默认显示最小规格的元/日
  isUseSlot?: boolean;
  // 自定义插槽默认值的样式
  customSlotDefaultStyle?: StyleValue;
  customStyle?: StyleValue;
  // 规格列表 用于自动计算价格
  appletProductSpecDTOList: any[];
  // 划线价
  marketPrice?: number;
  // 自定义价格
  price?: number;
  // 是否自动计算价格 多规格显示最小~最大的价格区间
  isAutoComputed?: boolean;
  // 是否分转为元
  isCut: boolean;
  // 保留小数点
  remainder: number;
  // 价格字体大小
  priceFontSize: number | string;
  customPriceStyle?: StyleValue;
  pricePreFontSize?: number | string;
  customPrePriceStyle?: StyleValue;
  // 价格后缀
  suffix: string;
  isSuffix: boolean;
  // 自动计算获取的价格key
  priceKey?: "price" | "minPrice";
}

// ==================== Props 定义 ====================
const props = withDefaults(defineProps<Props>(), {
  skuInfo: () => ({}),
  customStyle: "",
  customSlotDefaultStyle: "",
  customPriceStyle: "",
  appletProductSpecDTOList: () => [],
  price: 0,
  isAutoComputed: false,
  isCut: true,
  remainder: 2,
  marketPrice: 0,
  priceFontSize: 40,
  suffix: "起",
  isSuffix: false,
  pricePreFontSize: 24,
  customPrePriceStyle: "",
  priceKey: "price",
});

const { getIsShowPrice } = storeToRefs(systemStore());

// ==================== 计算属性 ====================
/**
 * 价格区间信息
 */
const priceInfo = computed<PriceInfo>(() => {
  const priceList: number[] =
    props.appletProductSpecDTOList?.map((item) => item.price) || [];
  const result = {
    max: 0,
    min: 0,
  };

  if (props.appletProductSpecDTOList && props.appletProductSpecDTOList.length) {
    if (props.appletProductSpecDTOList.length > 1) {
      result.max = Math.max(...priceList);
    }
    result.min = Math.min(...priceList);

    if (props.isCut) {
      result.max = result.max / 100;
      result.min = result.min / 100;
    }
  }
  return result;
});

/**
 * 格式化后的价格
 */
const _price = computed<number>(() => {
  let price = props.skuInfo[props.priceKey] || props.price;
  let result = props.isCut ? price / 100 : price;
  return Number(result.toFixed(props.remainder));
});

/**
 * 价格整数部分
 */
const priceStr = computed(() => {
  const str = _price.value.toString();
  const index = str.indexOf(".");
  if (index > -1) {
    return str.substring(0, index);
  }
  return str;
});

/**
 * 价格小数部分
 */
const remainderStr = computed(() => {
  const str = _price.value.toString();
  const index = str.indexOf(".");
  if (index > -1) {
    return "." + str.substring(index + 1);
  }
  return "";
});

/**
 * 每日成本
 */
const dailyCost = computed<number>(() => {
  let price = props.skuInfo.dailyCost || props.price;
  return props.isCut ? price / 100 : price;
});

/**
 * 价格样式
 */
const priceStyle = computed<StyleValue>(() => {
  return [
    {
      fontSize: isNumber(props.priceFontSize)
        ? `${props.priceFontSize}rpx`
        : props.priceFontSize,
    },
    props.customPriceStyle,
  ];
});

/**
 * 价格前缀样式
 */
const pricePreStyle = computed<StyleValue>(() => {
  return [
    {
      fontSize: isNumber(props.pricePreFontSize)
        ? `${props.pricePreFontSize}rpx`
        : props.pricePreFontSize,
    },
    props.customPrePriceStyle,
  ];
});

/**
 * 将分转换为元并格式化显示
 */
const formatPrice = (priceInCents: number) => {
  return (priceInCents / 100).toFixed(2);
};

/**
 * 划线价
 */
const marketPriceStr = computed(() => {
  if (!props.marketPrice) {
    return null;
  }
  return formatPrice(props.marketPrice);
});
</script>

<style lang="scss" scoped>
@import "@/static/css/fonts.scss";

.shop-price {
  display: flex;
  align-items: baseline;
  color: var(--error-color);
  margin-right: 20rpx;
  font-size: 24rpx;
  flex-wrap: wrap;
  font-family: "DINPro";
  font-weight: bold;

  .price-icon,
  .price-warp {
    display: inline-block;
  }

  .price-warp {
    word-break: break-all;
    font-size: 40rpx;
  }

  .price-suffix {
    color: #000;
  }

  .store_commodity_item_original_price {
    font-family: DIN Pro, DIN Pro;
    font-weight: 400;
    font-size: 30rpx;
    color: #999999;
    line-height: 64rpx;
    text-align: left;
    font-style: normal;
    text-decoration-line: line-through;
    text-transform: none;
    margin-left: 8rpx;
  }
}

.cure-price {
  color: #fff;
  background-color: var(--error-color);
  border-radius: 40rpx;
  margin-right: 10rpx;
  font-size: 24rpx;
  padding: 4rpx 19rpx;

  text {
    font-family: "DINPro";
  }
}

.member-price {
  font-family: Source Han Sans CN, Source Han Sans CN;
  font-weight: 500;
  font-size: 32rpx;
  color: #FF3B2F;
  text-align: left;
  font-style: normal;
  text-transform: none;
}
</style>
