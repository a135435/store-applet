<template>
      <!-- {{ data.list }} -->
	<view class="waterfalls-flow" v-if="data.list.length > 0" >
		<view v-for="(item,index) in data.column" :key="index" class="waterfalls-flow-column" :id="`waterfalls_flow_column_${index+1}`" :style="{'width':w,'margin-left':index==0?0:m}">
			<view>
        <view class="column-value" v-for="(item2,index2) in data[`column_${index+1}_values`]" :key="index2">
				
				<!-- <image :class="['img',{'img-error':!item2[data.imageKey]}]" :src="item2[data.imageKey]" mode="widthFix" @load="imgLoad(item2)" @error="imgError(item2)"></image> -->
         <view :class="['img',{'img-error':!item2[data.imageKey]}]" >
            <goodsCard @imgLoad="imgLoad(item2)" :goodsData="item2"  ></goodsCard>
         </view>
			</view>
      </view>
		</view>
	</view>
  <van-empty description="暂无商品" :image='empty' v-else />

</template>
<script setup lang="ts">
import { ref, reactive, watch, computed, getCurrentInstance, onMounted } from 'vue';
import empty from "@/static/images/category/empty.png";
import goodsCard from "./components/card.vue";
import { _debounce } from "@/utils/commonUtils"

interface GoodsItem {
  [key: string]: any; // 定义键值对
  productId: string;
  index?: number;
}

interface ColumnHeight {
  column: number;
  height: number;
}

const _this = getCurrentInstance();
const data = reactive<{
  list: GoodsItem[];
  column: number;
  columnSpace: number;
  imageKey: string;
  [key: string]: any;
}>({
  list: [],
  column: 2,
  columnSpace: 1,
  imageKey: 'image',
});

const props_data = withDefaults(defineProps<{
  value: GoodsItem[];
  // column: string | number;
  columnSpace: string | number;
  imageKey: string;
}>(), {
  // column: 2,
  columnSpace: 1,
  imageKey: 'image',
});

// 数据赋值
data.list = props_data.value || [];
// data.column = Number(props_data.column) < 2 ? 2 : Number(props_data.column);
data.columnSpace = Number(props_data.columnSpace) <= 5 ? Number(props_data.columnSpace) : 5;
data.imageKey = props_data.imageKey;

// 计算列宽
const w = computed(() => {
  const column_rate = `${100 / data.column - data.columnSpace}%`;
  return column_rate;
});

// 计算margin
const m = computed(() => {
  const column_margin = `${(100 - Number((100 / data.column - data.columnSpace).toFixed(5)) * data.column) / (data.column - 1)}%`;
  return column_margin;
});

// 每列的数据初始化
for (let i = 1; i <= data.column; i++) {
  data[`column_${i}_values`] = [];
}

// 获取最小值的对象
const getMin = (a: ColumnHeight[], s: keyof ColumnHeight): ColumnHeight => {
  let m = a[0][s];
  let mo = a[0];
  
  for (let i = a.length - 1; i >= 0; i--) {
    if (a[i][s] < m) {
      m = a[i][s];
      mo = a[i];
    }
  }
  
  return mo;
};

// 计算每列的高度
function getMinColumnHeight(): Promise<ColumnHeight> {
  return new Promise((resolve) => {
    const heightArr: ColumnHeight[] = [];
    for (let i = 1; i <= data.column; i++) {
      const query = uni.createSelectorQuery().in(_this);
      query.select(`#waterfalls_flow_column_${i}`).boundingClientRect((rect: { height: number }) => {
        heightArr.push({ column: i, height: rect.height });
      }).exec(() => {
        if (data.column <= heightArr.length) {
          resolve(getMin(heightArr, 'height'));
        }
      });
    }
  });
}

async function initValue(i: number): Promise<void> {
  if (i >= data.list.length) return;

  const minHeightRes = await getMinColumnHeight();
  
  const targetId = data.list[i].productId;
  const isInRight = data.column_1_values.some((item: GoodsItem) => item.productId === targetId);
  const isInLeft = data.column_2_values.some((item: GoodsItem) => item.productId === targetId);

  if (isInRight || isInLeft) return;

  data[`column_${minHeightRes.column}_values`].push({ ...data.list[i], index: i });
}

const debounceInitValue=(i)=>{
  return _debounce(initValue,100)(i)
}

onMounted(() => {
  debounceInitValue(0);
});

// 图片加载完成
function imgLoad(item: GoodsItem) {
  const i = item.index!;
  debounceInitValue(i + 1);
}

// 图片加载失败
function imgError(item: GoodsItem) {
  const i = item.index!;
  debounceInitValue(i + 1);
  item[data.imageKey] = null;
}

// 监听数据的变化
watch(() => [...props_data.value], (newValue, oldValue) => {
  const oldLength = oldValue ? oldValue.length : 0;
  const newLength = newValue ? newValue.length : 0;
  data.list = newValue;
  if (newLength == 0) {
    for (let i = 1; i <= data.column; i++) {
      data[`column_${i}_values`] = [];
    }
  }
  if (oldLength > 0) {
    debounceInitValue(oldLength);
  }
});
</script>

<style lang="scss" scoped>
	.waterfalls-flow {
		&-column {
			float: left;
		}
    // 解决空间塌陷
    &:after{
            content: "";  
            display: block; 
            height: 0;
            clear: both;
            visibility: hidden;
       } 
	}

	.column-value {
		width: 100%;
		font-size: 0;
    border-radius: 16rpx;
    margin-bottom: 16rpx;
		.inner {
			font-size: 30rpx;
		}

		.img {
			width: 100%;
      border-radius: 16rpx;
		}
	}
</style>
