<template>
  <view class="goodsContainer" >
    <view class="goodsItem" >
      <view>
        <image
          src="../../../static//images/category/cartBg.png"
          mode="scaleToFill"
        />
        <view class="goodsName" >清沐纯子抽纸大包纸巾家用清沐纯子抽纸</view>
      </view>
      <view class="goodsInfo" >
        <view class="goodsNum" >
          <view class="goodsPrice" > <text class="priceNum" >2000</text>积分 </view>
          <view class="goodsMoney" > +￥ <text class="priceNum" >9.9</text> </view>
          <view class="convert" >已兑换2031</view>
        </view>
        <van-button type="info" round >去兑换</van-button>
      </view>
    </view>
    <view class="goodsItem" >
      <view>
        <image
          src="../../../static//images/category/empty.png"
          mode="scaleToFill"
        />
        <view class="goodsName" >清沐纯子抽纸大包纸巾家用清沐纯子抽纸</view>
      </view>
      <view class="goodsInfo" >
        <view class="goodsNum" >
          <view class="goodsPrice" > <text class="priceNum" >2000</text>积分 </view>
          <view class="convert" >已兑换2031</view>
        </view>
        <van-button type="info" round >去兑换</van-button>
      </view>
    </view>
    <view class="goodsItem" >
      <image
        src="../../../static//images/category/empty.png"
        mode="scaleToFill"
      />
      <view class="goodsName" >清沐纯子抽纸大包纸巾家用清沐纯子抽纸</view>
      <view class="goodsInfo" >
        <view class="goodsNum" >
          <view class="goodsPrice" > <text class="priceNum" >2000</text>积分</view>
          <view class="convert" >已兑换2031</view>
        </view>
        <van-button type="info" round >去兑换</van-button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, reactive, toRefs, onMounted} from 'vue'

const props = defineProps<{
  goodsData:any[]
}>()

</script>
<style scoped lang="scss">
.goodsContainer{
  display: grid;
  grid-template-columns: repeat(2, 1fr); /* 每行两个元素 */
  gap: 20rpx;
  
  .goodsItem{
    // border: 1px solid red;
    display: flex;
    justify-content: space-between;
    flex-direction: column;
    gap: 12rpx;
    image{
      width: 320rpx;
      height: 320rpx;
    }
    .goodsName{
      font-weight: bold;
      color: #333333;
      font-size: 28rpx;
      word-break: break-all;
      word-wrap: break-word;
    }
    .goodsInfo{
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      
      .goodsPrice,.goodsMoney{
        color: #4DA4FF;
      }
      .priceNum{
        font-size: 40rpx;
        font-weight: bold;
      }
      .convert{
        color: #999999;
        font-weight: 400;
        font-size: 20rpx;
      }
      --info-color-gradient:#ECF5FF;
      --button-info-background-color:var(--info-color-gradient);
      --button-info-border-color:var(--info-color-gradient);
      --button-info-color:#4DA4FF;
      
    }
  }
}
</style>