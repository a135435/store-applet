<template>
  <!--
    优惠券选择弹窗：
    - 内部维护本地选择态（localCoupons），只有点击“确认”才回传给父页面
    - 规则：一券一品（按 productId 去重），且仅可绑定“可抵扣金额 > 0”的商品
    - 规则：选券时自动绑定到未绑定商品中“可抵扣金额最大”的商品
    - 例外：couponOverlay=2 的可叠加券支持多选/同品叠加，不占一券一品名额，但与不可叠加券互斥
    - 例外：不可叠加券（couponOverlay!==2）仅可单独使用，不能与其他任何优惠券同时使用
    - 零抵扣开关：deductibleAmount 显式返回 0 时按接口开关折算为“无上限抵扣”（上限=商品金额）
    - 顶部共抵扣金额展示“实际抵扣”（券面额与商品可抵扣取 min）
  -->
  <van-popup
    v-model:show="showPopup"
    round
    position="bottom"
    custom-style="height: 70%"
    close-on-click-overlay
    safe-area-inset-bottom
    closeable
    :close-icon="closeIcon"
    @close="onClose"
    z-index="999"
    root-portal
  >
    <view class="coupon-dialog">
      <!-- 标题 -->
      <view class="dialog-header">
        <text class="title">可用优惠券（{{ couponList.length }}）</text>
      </view>

      <!--
        顶部提示：
        - 当 showBestTip 为 true 时，展示“当前为最佳优惠”字样
        - showBestTip 的口径：当前选中券集合 == 页面进入时后端返回的默认选中券集合，且父页面未锁定隐藏
      -->
      <view class="discount-tip">
        <template v-if="showBestTip">
          <text>当前为 </text>
          <text class="highlight">最佳优惠</text>
          <text>，使用{{ selectedCount }}张优惠券，共抵扣 </text>
        </template>
        <template v-else>
          <!-- 非最佳优惠仍展示“已选券数量 + 共抵扣金额”，但不展示“最佳优惠”文案 -->
          <text>使用{{ selectedCount }}张优惠券，共抵扣 </text>
        </template>
        <text class="price">¥{{ totalDiscount }}</text>
      </view>

      <!-- 优惠券列表 -->
      <view class="coupon-list">
        <view
          v-for="(item, index) in couponList"
          :key="index"
          class="coupon-wrapper"
        >
          <!--
            优惠券卡片主体：
            - disabled：达到“一券一品”上限（可抵扣商品数）后，未选券置灰
            - 点击卡片触发 onSelectCoupon，内部会处理：取消/选择/绑定/拦截提示
          -->
          <view class="coupon-card" :class="{ disabled: isCouponDisabled(item) }" @click="onSelectCoupon(index)">
            <!-- 满减标签 - 右上角 -->
            <view class="coupon-tag">{{ getTagText(item) }}</view>
            
            <!-- 左侧金额区域 -->
            <view class="coupon-left">
              <view class="amount-wrap">
                <text class="symbol">¥</text>
                <text class="amount">{{ formatDiscountAmount(item) }}</text>
              </view>
              <view class="scope">{{ getScopeText(item) }}</view>
            </view>

            <!-- 中间挖孔装饰 -->
            <view class="coupon-holes">
              <view class="hole hole-top"></view>
              <view class="hole-line"></view>
              <view class="hole hole-bottom" :style="{ backgroundColor: item.isSelector ? '#FBFBFB' : '#fff' }"></view>
            </view>

            <!-- 右侧信息区域 -->
            <view class="coupon-right">
              <view class="info">
                <text class="name">{{ item.couponName }}</text>
                <text class="date">有效期至 {{ item.effectiveEndDate }}</text>
                <text class="desc">{{ formatDescription(item) }}</text>
                <!-- 叠加属性展示：后端未返回 couponOverlay 时不展示 -->
                <text v-if="getOverlayText(item)" class="desc overlay-desc">{{ getOverlayText(item) }}</text>
              </view>
              <!-- 选择按钮 -->
              <view class="check-wrap">
                <view v-if="item.isSelector" class="checked">
                  <van-icon name="success" color="#fff" size="16px" />
                </view>
                <view v-else class="unchecked"></view>
              </view>
            </view>
          </view>

          <!--
            底部商品信息：
            - 只有选中的券才展示其绑定商品
            - 绑定商品信息来自：coupon.productName / coupon.productId + goodsList 匹配
          -->
          <view class="coupon-goods" v-if="item.isSelector">
            <text class="goods-item" v-for="(goods, gIdx) in getGoodsList(item)" :key="gIdx">
              {{ goods }}
            </text>
          </view>
        </view>
      </view>

      <!--
        确认按钮：
        - 只有点击确认才 emit('confirm') 回传选择结果给父页面
        - 关闭弹窗（onClose）不会回传，等价于“取消本次修改”
      -->
      <view class="dialog-footer">
        <view class="confirm-btn" @click="onConfirm">确认</view>
      </view>
    </view>
  </van-popup>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from "vue";
import closeIcon from "@/static/images/popup/closeIcon.png";
import { getCouponZeroDeductibleUnlimited } from "@/services/api/system";

// 当前文件内定义的 DTO 仅用于本组件渲染/逻辑。
// 父页面传入 couponList / goodsList 时字段可能更多，这里只关心用到的部分。
export interface CouponManageDTO {
    /** 适用商品范围：1-全部商品可用（默认） */
    applyScope?: number;
    /** 优惠券名称，最大25字符 */
    couponName?: string;
    /** 优惠券叠加：1-不可叠加（默认，仅可单独使用，不能与其他任何优惠券同时使用），2-可叠加（可多选/同品叠加，与不可叠加券互斥） */
    couponOverlay?: number;
    /** 优惠券类型：1-通用商品券（默认） */
    couponType?: number;
    /** 创建者 */
    createBy?: number;
    /** 创建时间 */
    createTime?: string;
    /** 用户优惠券领取记录表ID */
    customerCouponId?: number;
    /** 每日发放上限，默认1，0表示不限额，最大99999 */
    dailyIssueLimit?: number;
    /** 每日用户限领，默认1，0表示不限额，最大99999 */
    dailyUserLimit?: number;
    /** 优惠金额，最大99999（单位：分） */
    discountAmount?: number;
    /** 优惠方式：1-优惠金额（默认） */
    discountType?: number;
    /** 结束日期（按日期类型时有效） */
    endDate?: string;
    /** ID */
    id?: number;
    /** 是否选中 */
    isSelector?: boolean;
    /** 发放数量，默认1张，范围1-100000 */
    issueNum?: number;
    /** 冻结数量 */
    lockNumber?: number;
    /** 商品ID */
    productId?: number;
    /** 商品名称 */
    productName?: string;
    /** 已领取数量 */
    receivedNum?: number;
    /** 开始日期（按日期类型时有效） */
    startDate?: string;
    /** 优惠券状态：1-未开启，2-发放中，3-已结束，4-停止发放 */
    status?: number;
    /** 未领取数量 */
    unreceivedNum?: number;
    /** 更新者 */
    updateBy?: number;
    /** 更新时间 */
    updateTime?: string;
    /** 已使用数量 */
    usedNum?: number;
    /** 用户限领上限，默认1，0表示不限额，最大99999 */
    userLimit?: number;
    /** 使用门槛，最大99999（单位：分） */
    useThreshold?: number;
    /** 有效天数（领券后当天类型时有效），最大550天 */
    validityDays?: number;
    /** 有效期类型：1-按日期（默认），2-领券后当天 */
    validityType?: number;
    /** 优惠券有效期至 */
    effectiveEndDate?: string;
}
export interface AppletCartItemDTO {
    /** 活动价（单位：分） */
    activityPrice?: number;
    /** 可用库存（可用库存=实际库存-冻结库存） */
    availStocks?: number;
    /** 中药剂数（西药无此属性） */
    chineseDosageCount?: number;
    /** 成本价格（单位：分） */
    costPrice?: number;
    /** 数量 */
    count?: number;
    /** 券后价（单位：分） */
    couponAfterPrice?: number;
    /** 客户ID */
    customerId?: number;
    /** 用药周期（单位：天） */
    cycle?: number;
    /** 日均费用（单位：分） */
    dailyCost?: number;
    /** 分账比例 */
    dealerAllocationRatio?: number;
    /** 经销商分佣比例 */
    dealerCommission?: number;
    /** 可抵扣金额（单位：分） */
    deductibleAmount?: number;
    /** 提货方式：0-到店自提，1-快递到家 */
    deliveryType?: number;
    /** 分销比例 */
    distributionRatio?: number;
    /** 定金单价（单位：分） */
    downPayment?: number;
    /** 福利券兑换数量 */
    exchangeCount?: number;
    /** 兑换积分 */
    exchangePoints?: number;
    /** 兑换金额（单位：分） */
    exchangePrice?: number;
    /** 主键 */
    id?: number;
    /** 是否分账：0-否，1-是 */
    isAllocation?: number;
    /** 是否支持物流代收：0-否，1-是 */
    isCashOnDelivery?: number;
    /** 是否分销：0-否，1-是 */
    isDistribution?: number;
    /** 是否支持定金支付：0-否，1-是 */
    isDownPayment?: number;
    /** 是否积分可用：0-否，1-是（默认否） */
    isPoint?: number;
    /** 是否处方药 */
    isPres?: number;
    /** 是否上架 */
    isPublish?: number;
    /** 规格是否删除 */
    isSpecDeleted?: number;
    /** 是否使用现金券：0-否，1-是 */
    isUseCashCoupon?: number;
    /** 是否虚拟商品：0-否，1-是 */
    isVirtual?: number;
    /** 冻结库存 */
    lockedStocks?: number;
    /** 划线价（单位：分） */
    marketPrice?: number;
    /** 药品类型：1-中草药 */
    medicineType?: number;
    /** minio路径 */
    minioPath?: string;
    /** 首图路径 */
    path?: string;
    /** 积分规格ID */
    pointSpecId?: number;
    /** 关联处方ID */
    presId?: number;
    /** 规格价格 */
    price?: number;
    /** 价格类型 */
    priceType?: number;
    /** 商品前端名称 */
    productFrontName?: string;
    /** 商品ID */
    productId?: number;
    /** 商品名称 */
    productName?: string;
    /** 返还积分 */
    returnPoints?: number;
    /** 商品销售场景：0-通用，1-商城，2-社群 */
    sellingScenario?: number;
    /** 产品SKU */
    sku?: string;
    /** 已售数量（已售数量=实际已售数量+初始已售数量） */
    soldQty?: number;
    /** 来源ID（分销员或门店ID） */
    sourceId?: number;
    /** 规格ID */
    specId?: number;
    /** 商品规格名称 */
    specName?: string;
    /** 商品规格数量 */
    specNumber?: number;
    /** 商品SPU（用于标识商品款式） */
    spu?: string;
    /** 供应商ID */
    supplierId?: number;
    /** 商品类别：1-药品，2-疗法 */
    type?: number;
    /** 修改时间 */
    updateTime?: string;
    /** 每次购买数量上限 */
    upper?: number;
    /** 购买上限（0表示无上限） */
    upperLimit?: number;
    /** 核销方式：0-无需核销，1-下单后待核销，2-下单自动核销，3-下单门店到货后核销 */
    verificationType?: number;
}

const props = withDefaults(
  defineProps<{
    show: boolean;
    goodsList?: AppletCartItemDTO[];
    couponList: CouponManageDTO[];
    // 页面进入时（后端返回）的默认“最佳优惠”选中签名，由父页面传入
    bestCouponSignature?: string;
    // 一旦用户确认改选（与默认最佳不一致），父页面会锁定隐藏最佳提示
    bestTipLocked?: boolean;
  }>(),
  {
    show: false,
    goodsList: () => [],
    couponList: () => [],
    bestCouponSignature: "",
    bestTipLocked: false,
  }
);

type LocalCoupon = CouponManageDTO;

// 初始化本地券列表，用于存储用户的选择行为
const localCoupons = ref<LocalCoupon[]>([]);

// 将 productId 统一转为 string key，用于 Map/Set/比较。
// 说明：商品/券的 productId 可能是大整数，直接 Number() 会有精度丢失风险。
const pidToKey = (pid: unknown) => {
  if (pid === null || pid === undefined || pid === "") return null;
  return String(pid);
};

// 全局开关（系统参数）：商品购物项 deductibleAmount=0 时是否视为"无上限抵扣"（上限=商品金额）。
// true=无上限抵扣；false/接口失败=不参与优惠（默认否，与后端默认一致）。
// 模块级缓存 Promise，整个应用生命周期只拉取一次；失败降级为 false，不阻断用券链路。
let zeroDeductibleUnlimitedCache: Promise<boolean> | null = null;
const fetchZeroDeductibleUnlimited = (): Promise<boolean> => {
  if (!zeroDeductibleUnlimitedCache) {
    zeroDeductibleUnlimitedCache = getCouponZeroDeductibleUnlimited()
      // JRequest 已解包业务信封（resolve 的是 data 字段本身），此处 res 即 boolean
      .then((res) => res === true)
      .catch(() => false);
  }
  return zeroDeductibleUnlimitedCache;
};
const zeroDeductibleUnlimited = ref(false);

// 弹窗打开时初始化本地券列表：
// - 使用 props.couponList 深拷贝一份作为本地选择态（未点“确认”不影响父组件）
// - 保证“一品一券”（按 productId 去重，同商品不同规格算一个）
// - 若券已选中但未绑定商品，则自动绑定到“未绑定商品中可抵扣金额最大”的商品
// - 若券绑定的商品不可抵扣（deductibleAmount <= 0）/ 不存在 / 冲突重复绑定，则会清理该券的选中态
const initLocalCoupons = () => {
  localCoupons.value = props.couponList.map((c) => ({ ...c }));

  // “一券一品”占用集合只统计不可叠加券；可叠加券（couponOverlay===2）不占名额
  const usedProductIds = new Set<string>();
  for (const c of localCoupons.value) {
    if (!c.isSelector) continue;
    const overlay = c.couponOverlay === 2;
    if (!c.productId) {
      // 未绑定：不可叠加绑“未占用商品中最大”，可叠加绑“全部可抵扣商品中最大”
      const bind = overlay ? pickLargestProduct() : pickLargestUnboundProduct(usedProductIds);
      if (bind) {
        c.productId = bind.productId;
        c.productName = bind.productName;
        if (!overlay) usedProductIds.add(bind.productIdKey);
      } else {
        c.isSelector = false;
        c.productId = undefined;
        c.productName = undefined;
      }
      continue;
    }

    const pidKey = pidToKey(c.productId);
    // 绑定商品不存在/不可抵扣：一律清选
    if (!pidKey || !getDeductibleProducts().has(pidKey)) {
      c.isSelector = false;
      c.productId = undefined;
      c.productName = undefined;
      continue;
    }
    // 不可叠加券与已占用商品冲突：清选；可叠加券允许同品叠加，不占用名额
    if (!overlay && usedProductIds.has(pidKey)) {
      c.isSelector = false;
      c.productId = undefined;
      c.productName = undefined;
      continue;
    }
    if (!overlay) usedProductIds.add(pidKey);
  }
};

watch(
  () => props.show,
  async (val) => {
    if (!val) return;
    // 先确保开关已就绪再初始化，避免首开的本地券列表按旧规则（0=不可用）清理
    zeroDeductibleUnlimited.value = await fetchZeroDeductibleUnlimited();
    initLocalCoupons();
  }
);

const couponList = computed(() => localCoupons.value);

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (e: "confirm", value: CouponManageDTO[]): void;
}>();

const showPopup = computed({
  get: () => props.show,
  set: (value) => emit("update:show", value),
});

const selectedCount = computed(() => {
  return localCoupons.value.filter((item) => item.isSelector).length;
});

// 生成“已选券集合”的签名：用于判断当前是否仍等于“页面进入时后端默认选中结果”。
// 注意：这里只对比“选中了哪些券”，不对比绑定商品，避免自动绑定造成签名不一致。
const buildCouponSignature = (list: CouponManageDTO[]) => {
  const selected = (list || []).filter((c) => c?.isSelector);
  const parts = selected.map((c) => String(c.customerCouponId ?? c.id ?? c.couponName ?? "")).sort();
  return parts.join("|");
};

// “最佳优惠”提示开关（由父页面控制）：
// - bestCouponSignature：页面进入时后端默认选中
// - bestTipLocked：用户确认改选后锁定隐藏
const showBestTip = computed(() => {
  if (props.bestTipLocked) return false;
  if (!props.bestCouponSignature) return false;
  return buildCouponSignature(localCoupons.value) === props.bestCouponSignature;
});

// 顶部“共抵扣金额”显示实际抵扣：
// 单券实际抵扣 = min(券面额 discountAmount, 绑定商品可抵扣 deductibleAmount)
const totalDiscount = computed(() => {
  const products = getUniqueProducts();
  const totalCents = localCoupons.value
    .filter((item) => item.isSelector)
    .reduce((sum, item) => {
      const couponCents = Number(item.discountAmount || 0);
      const pidKey = pidToKey(item.productId);
      const deductibleCents = pidKey ? Number(products.get(pidKey)?.deductibleAmount || 0) : 0;
      return sum + Math.min(couponCents, deductibleCents);
    }, 0);
  return (totalCents / 100).toFixed(2);
});

// 订单商品按 productId 去重：
// - deductibleAmount：同商品不同规格取“可抵扣金额最大”的那条规格
// - amount：兜底排序用（deductibleAmount 相同时，用商品金额大的优先绑定）
const getUniqueProducts = () => {
  const map = new Map<
    string,
    { productId: any; productIdKey: string; productName: string; deductibleAmount: number; amount: number }
  >();
  for (const g of props.goodsList || []) {
    const pidKey = pidToKey(g.productId);
    if (!pidKey) continue;
    const unit = Number(g.priceType === 0 ? g.price : g.activityPrice) || 0;
    const count = Number(g.count) || 1;
    const amount = unit * count;
    // 有效可抵扣金额：
    // - 开关开启且后端"显式返回" 0 → 视为无上限抵扣，封顶到商品金额
    // - 字段缺失（旧版后端不返回）不按 0 放开，仍视为不参与优惠，保持兼容
    const rawDeductible = typeof g.deductibleAmount === "number" ? g.deductibleAmount : null;
    const deductibleAmount =
      zeroDeductibleUnlimited.value && rawDeductible === 0 ? amount : rawDeductible || 0;
    const name = String(g.productFrontName || g.productName || "");
    const prev = map.get(pidKey);
    if (
      !prev ||
      deductibleAmount > prev.deductibleAmount ||
      (deductibleAmount === prev.deductibleAmount && amount > prev.amount)
    ) {
      map.set(pidKey, { productId: g.productId, productIdKey: pidKey, productName: name, deductibleAmount, amount });
    }
  }
  return map;
};

// 可绑定商品集合：只保留 deductibleAmount > 0 的商品（deductibleAmount 为 getUniqueProducts
// 计算后的“有效可抵扣金额”，开关开启时 0 已被折算为商品金额）。
// 该集合的 size 即“一券一品”的上限（比如 3 个商品只有 1 个可抵扣，则最多选 1 张券）。
const getDeductibleProducts = () => {
  const map = new Map<
    string,
    { productId: any; productIdKey: string; productName: string; deductibleAmount: number; amount: number }
  >();
  for (const [key, value] of getUniqueProducts()) {
    if (Number(value.deductibleAmount || 0) > 0) map.set(key, value);
  }
  return map;
};

const uniqueProductCount = computed(() => getDeductibleProducts().size);

// 当前已被“所有选中券”（含可叠加券）绑定的商品（按 productId 去重口径）。
// 不可叠加券选绑定时需避开这些商品（不可叠加 = 不能与其他任何券同品）。
const getBoundProductIds = () => {
  const set = new Set<string>();
  const deductibleProducts = getDeductibleProducts();
  for (const c of localCoupons.value) {
    const pidKey = pidToKey(c.productId);
    if (c.isSelector && pidKey && deductibleProducts.has(pidKey)) set.add(pidKey);
  }
  return set;
};

// 是否存在已选中的“不可叠加”券（couponOverlay!==2）。
// 不可叠加券仅可单独使用：只要它处于选中态，其他所有券（含可叠加券）都不可再选。
const hasExclusiveSelected = () =>
  localCoupons.value.some((c) => c.isSelector && c.couponOverlay !== 2);

// 规则：当勾选一张“可用券”时，如果有多个未绑定商品，则绑定给
// “未绑定商品中可抵扣金额(deductibleAmount)最大”的商品。
const pickLargestUnboundProduct = (bound: Set<string>) => {
  const products = Array.from(getDeductibleProducts().values()).filter((p) => !bound.has(p.productIdKey));
  if (!products.length) return null;
  products.sort((a, b) => {
    if (b.deductibleAmount !== a.deductibleAmount) return b.deductibleAmount - a.deductibleAmount;
    return b.amount - a.amount;
  });
  return products[0];
};

// 可叠加券绑定：从全部可抵扣商品中取“可抵扣金额最大”的商品，
// 允许与已绑定券同品叠加（等价于在无占用集合下挑选）。
const pickLargestProduct = () => pickLargestUnboundProduct(new Set<string>());

// 禁用规则：
// - 无可抵扣商品：全部券禁用
// - 已选不可叠加券：其他所有券禁用（不可叠加券仅可单独使用）
// - 不可叠加券本身：有任何其他券被选中时禁用
// - 可叠加券：除上述情况外永不置灰，支持多选
const isCouponDisabled = (item: CouponManageDTO) => {
  if (item.isSelector) return false;
  if (uniqueProductCount.value <= 0) return true;
  if (hasExclusiveSelected()) return true;
  if (item.couponOverlay !== 2 && localCoupons.value.some((c) => c.isSelector)) return true;
  return false;
};

const formatDiscountAmount = (item: CouponManageDTO) => {
  const cents = Number(item.discountAmount || 0);
  const str = (cents / 100).toFixed(2);
  return str.replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
};

const formatDescription = (item: CouponManageDTO) => {
  const thresholdCents = Number(item.useThreshold || 0);
  const thresholdStr = (thresholdCents / 100).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
  return thresholdCents > 0 ? `满${thresholdStr}可用` : "无门槛";
};

const getTagText = (item: CouponManageDTO) => {
  const thresholdCents = Number(item.useThreshold || 0);
  return thresholdCents > 0 ? "满减" : "直减";
};

const getScopeText = (item: CouponManageDTO) => {
  if (item.applyScope === 1 || !item.applyScope) return "全部商品可用";
  return "指定商品可用";
};

// 叠加属性文案：后端未返回 couponOverlay 时不展示（与 App 端领券弹窗口径一致）
const getOverlayText = (item: CouponManageDTO) => {
  const overlay = item.couponOverlay;
  if (overlay == null) return "";
  return overlay === 2 ? "可叠加使用，下单可抵扣" : "不可叠加使用";
};

const getGoodsList = (item: CouponManageDTO) => {
  // 仅选中的券才允许展示绑定商品信息
  if (!item.isSelector) return [];
  if (item.productName) return [item.productName];
  if (item.productId && props.goodsList?.length) {
    const targetIdKey = pidToKey(item.productId);
    if (!targetIdKey) return [];
    const found = props.goodsList.find((g) => pidToKey(g?.productId ?? g?.id) === targetIdKey);
    const name = found?.productFrontName || found?.productName;
    return name ? [name] : [];
  }
  return [];
};

// 点击券卡片：
// - 已选：取消选择并清空绑定商品
// - 未选（不可叠加 couponOverlay!==2）：仅可单独使用，已有任何其他券被选中时拦截提示；
//   绑定到“未被任何券占用的商品中可抵扣最大”的商品
// - 未选（可叠加 couponOverlay===2）：多张可叠加券可多选/同品叠加，但与不可叠加券互斥
const onSelectCoupon = (index: number) => {
  const target = localCoupons.value[index];
  if (!target) return;

  // 已选 -> 再次点击：取消选中并清空绑定
  if (target.isSelector) {
    target.isSelector = false;
    target.productId = undefined;
    target.productName = undefined;
    return;
  }

  // 没有任何可抵扣商品时：全部券都不可选（券绑定商品后才有抵扣意义）
  if (uniqueProductCount.value <= 0) {
    if (typeof uni !== "undefined" && uni.showToast) {
      uni.showToast({ title: "暂无可抵扣商品，无法使用优惠券", icon: "none" });
    }
    return;
  }

  const overlay = target.couponOverlay === 2;
  let bind = null;
  if (overlay) {
    // 可叠加券：与不可叠加券互斥
    if (hasExclusiveSelected()) {
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: "不可叠加优惠券仅可单独使用，请先取消后再选择其他优惠券", icon: "none" });
      }
      return;
    }
    bind = pickLargestProduct();
  } else {
    // 不可叠加券：仅可单独使用，不能与其他任何优惠券同时使用
    if (localCoupons.value.some((c) => c.isSelector)) {
      if (typeof uni !== "undefined" && uni.showToast) {
        uni.showToast({ title: "不可叠加优惠券仅可单独使用，请先取消其他已选优惠券", icon: "none" });
      }
      return;
    }
    bind = pickLargestUnboundProduct(getBoundProductIds());
  }
  if (!bind) return;

  target.isSelector = true;
  target.productId = bind.productId;
  target.productName = bind.productName;
};

// 只有点击“确认”才回传选择结果给父组件；关闭/点遮罩不回传
const onConfirm = () => {
  // 回传时做一次浅拷贝，避免父页面与本地态引用共享
  emit("confirm", localCoupons.value.map((c) => ({ ...c })));
  emit("update:show", false);
};

const onClose = () => {
  // 关闭不回传本地修改（下次打开仍以父页面传入 couponList 为准）
  emit("update:show", false);
};
</script>

<style lang="scss" scoped>
@import '@/static/css/fonts.scss';

/* 弹窗容器布局 */
.coupon-dialog {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #fff;
}

/* 标题区 */
.dialog-header {
  padding: 36rpx 0 20rpx;
  text-align: center;
  background: #fff;

  .title {
    font-size: 34rpx;
    font-weight: 600;
    color: #333;
  }
}

/* 顶部优惠提示区（最佳优惠/共抵扣） */
.discount-tip {
  padding: 20rpx 32rpx;
  font-size: 26rpx;
  color: #333;
  background: #fff;

  .highlight {
    color: #fb4e5f;
    font-weight: 500;
  }

  .price {
    color: #fb4e5f;
    font-weight: 600;
  }
}

/* 券列表滚动区域 */
.coupon-list {
  flex: 1;
  padding: 0rpx 24rpx 20rpx;
  box-sizing: border-box;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.coupon-wrapper {
  margin-bottom: 30rpx;
  background: #f8f8f8;
  border-radius: 16rpx;
}

/* 单张券卡片（含禁用态、挖孔装饰） */
.coupon-card {
  position: relative;
  display: flex;
  align-items: stretch;
  border-radius: 16rpx;
  border: 2rpx solid #ffe0e0;
  overflow: visible;
  background: #FFF3F3;
}

/* 选满后未选券置灰（禁用态） */
.coupon-card.disabled {
  .check-wrap {
    opacity: 0.5;

    .unchecked {
      background: #f5f5f5;
      border-color: #cfcfcf;
    }
  }
}

.coupon-tag {
  position: absolute;
  top: 0;
  left: 0;
  padding: 6rpx 16rpx;
  font-size: 20rpx;
  background: #FE2B54;
  color: #FFF3F3;
  border-radius: 14rpx 0 14rpx 0;
}

.coupon-left {
  width: 180rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32rpx 0;
  border-radius: 14rpx 0 0 14rpx;

  .amount-wrap {
    display: flex;
    align-items: baseline;
    color: #FE2B54;

    .symbol {
      font-size: 28rpx;
      font-weight: 600;
    }

    .amount {
      font-size: 64rpx;
      font-weight: 700;
      line-height: 1;
      font-family: "DINProBold";
    }
  }

  .scope {
    font-size: 20rpx;
    color: #fb4e5f;
    margin-top: 4rpx;
  }
}

.coupon-holes {
  position: relative;
  width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;

  .hole {
    width: 24rpx;
    height: 24rpx;
    background: #fff;
    border-radius: 50%;
    position: absolute;
    left: -12rpx;
    box-sizing: border-box;
  }

  .hole-top {
    top: -13rpx;
    border-bottom: 2rpx solid #ffe0e0;
  }

  .hole-bottom {
    bottom: -13rpx;
    border-top: 2rpx solid #ffe0e0;
  }

  .hole-line {
    position: absolute;
    top: 16rpx;
    bottom: 16rpx;
    left: -1rpx;
    width: 0;
    border-left: 2rpx dashed #ffe0e0;
  }
}

.coupon-right {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 28rpx 24rpx 28rpx 32rpx;
  border-radius: 0 14rpx 14rpx 0;

  .info {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;

    .name {
      font-size: 30rpx;
      font-weight: 600;
      color: #FE2B54;
      margin-bottom: 12rpx;
    }

    .date {
      font-size: 24rpx;
      color: #AF808A;
      margin-bottom: 8rpx;
    }

    .desc {
      font-size: 22rpx;
      color: #AF808A;
    }

    /* 叠加属性文案：与门槛文案同行排布，突出可叠加券 */
    .overlay-desc {
      color: #fb4e5f;
    }
  }

  .check-wrap {
    display: flex;
    align-items: center;
    padding-left: 20rpx;

    .checked {
      width: 44rpx;
      height: 44rpx;
      border-radius: 50%;
      background: #fb4e5f;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .unchecked {
      width: 44rpx;
      height: 44rpx;
      border-radius: 50%;
      border: 2rpx solid #d9d9d9;
      box-sizing: border-box;
      background: #fff;
    }
  }
}

.coupon-goods {
  padding: 16rpx 24rpx;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;

  .goods-item {
    font-size: 22rpx;
    color: #999;
  }
}

.dialog-footer {
  padding: 20rpx 32rpx;
  background: #fff;

  .confirm-btn {
    height: 96rpx;
    line-height: 96rpx;
    text-align: center;
    background: #FE2B54;
    border-radius: 48rpx;
    font-size: 34rpx;
    font-weight: 500;
    color: #fff;
  }
}
</style>
