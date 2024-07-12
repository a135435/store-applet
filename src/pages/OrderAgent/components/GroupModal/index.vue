<template>
  <van-popup round :show="_show" position="bottom" :style="customStyle" closeable close-icon="close" @close="_show = false"
    :safe-area-inset-bottom="safeBottom" lock-scroll>
    <view class="popup-container">
      <view class="popup-header">选择群管身份</view>
      <view class="popup-content">
        <scroll-view :scroll-y="true" class="cart-container" @scrolltolower="handleLoad">
          <view class="cart-list">
            <view class="cart-item"
              :style="{ borderBottom: index === groupList.length - 1 ? 'none' : '2rpx solid #E2E2E2' }"
              @click="handleClick(item)" v-for="(item, index) in groupList" :key="item.id">
              <view class="group-warp">
                <view class="group-header">
                  群管id：{{ item.id }}
                </view>
                <view class="group-footer">
                  <view class="footer-info">
                    公众号名称：{{ item.webapp }}
                  </view>
                  <view class="footer-line"></view>
                  <view class="footer-info">
                    上级经销商：{{ item.dealer }}
                  </view>
                </view>
              </view>
              <view class="check-icon" v-if="selectKey == item.id">
                <image mode="aspectFill" :src="checkIcon"></image>
              </view>
            </view>
          </view>
          <LoadLoading :show="loading" :status="loadStatus" />
        </scroll-view>
      </view>
    </view>
  </van-popup>
</template>

<script setup lang="ts">
import { ref, watch, computed, onMounted, type StyleValue } from "vue";
import LoadLoading from "@/components/LoadLoading/index.vue";
import useGroupData from "./hooks/useGroupData";
import checkIcon from "@/static/images/user/orderAgent/check.png";
import { _debounce } from "@/utils/commonUtils";
interface Props {
  show: boolean;
  safeBottom: boolean;
  customStyle: StyleValue;
  selectKey: string;
}
export interface GroupInfo {
  id: string;
  name: string;
  dealer: string;
  webapp: string;
}
const props = withDefaults(defineProps<Props>(), {
  show: false,
  selectKey: null,
  safeBottom: true,
  customStyle: () => ({}),
});
const emits = defineEmits<{
  (e: "update:show", val: boolean): void;
  (e: "refresh", val: GroupInfo): void;
}>();
const _show = computed({
  get: () => props.show,
  set: (val) => emits("update:show", val),
});
const { loadStatus, loading, handleLoad, reloadData, groupList } = useGroupData();
const handleClick = (item: GroupInfo) => {
  emits("refresh", {
    id: item.id,
    dealer: item.dealer,
    name: item.name,
    webapp: item.webapp
  });
  _show.value = false
};
watch(
  () => props.show,
  (val) => {
    if (val) {
      // reloadData();
    }
  }
);
</script>

<style scoped lang="scss">
.popup-container {
  font-size: 28rpx;
  padding: 30rpx 24rpx 10rpx;
  box-sizing: border-box;
  position: relative;
  height: 100%;
  font-size: 24rpx;

  .popup-header {
    font-size: 32rpx;
    display: flex;
    width: 100%;
    justify-content: center;
    align-items: center;
    margin-bottom: 8rpx;
  }

  .search-box {
    width: 100%;
    padding: 24rpx 0;
  }

  .popup-content {
    .cart-container {
      height: 50vh;

      .cart-list {
        box-sizing: border-box;
        border-radius: 30rpx;
        background-color: #fff;

        .cart-item {
          padding: 24rpx 0;
          display: flex;
          align-items: center;
          margin-bottom: 20rpx;
          box-sizing: border-box;

          .group-warp {
            flex: 1;

            .group-header {
              margin-bottom: 8rpx;
              color: #333333;
              font-size: 28rpx;
            }

            .group-footer {
              font-size: 24rpx;
              color: #666666;
              display: flex;
              flex-wrap: wrap;
              align-items: center;

              .footer-info {
                word-break: break-all;
              }

              .footer-line {
                width: 2rpx;
                height: 8rpx;
                background-color: #EEEEEE;
                margin: 0 4rpx;
              }
            }
          }

          .check-icon {
            margin-left: 20rpx;
            width: 32rpx;
            height: 24rpx;

            image {
              width: 100%;
              height: 100%;
            }
          }
        }

        .item-right {
          flex: 1;

          .title {
            word-break: break-all;
            font-size: 28rpx;
            font-weight: bold;
            margin-bottom: 10rpx;
            display: -webkit-box;
            -webkit-box-orient: vertical;
            -webkit-line-clamp: 2;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .tag {
            background-color: #ecf5ff;
            color: var(--primary-color);
            border-radius: 10rpx;
            padding: 5rpx 10rpx;
            font-size: 24rpx;
            width: fit-content;
            word-break: break-all;
          }
        }
      }
    }
  }
}
</style>
