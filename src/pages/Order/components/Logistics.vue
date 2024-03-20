<template>
  <van-popup :show="_show" position="bottom" :zIndex="999"
             round
             :custom-style="popupHeight()" @close="onClose">
    <view class="header">
        <view class="center" style="padding: 10rpx 0;font-size: 32rpx;color: #333333">
          物流信息
        </view>
        <van-image width="40rpx" fill fit="contain" height="40rpx" src="../../../static/images/删.png" style="position: relative;left: 90%;bottom: 80rpx" @click="onClose"/>
    </view>
    <view class="subject">
      <view class="title">
        <van-row>
          <van-col span="10">
            <text class="title-text2" style="padding-left: 40rpx">{{props.steps.shipCompanyName}}</text>
          </van-col>
          <van-col span="14" >
            <view style="float: right">
              <text class="desc-text1">
                {{props.steps.trackingNo}}
              </text>
              <van-image style="padding-right:40rpx;margin-left:10rpx;" width="28rpx" fit="contain" height="28rpx" src="../../../static/images/复制.png" @click="copy('SF125345673412341261')"/>
            </view>
          </van-col>
        </van-row>
      </view>
      <view class="custom-class">
        <view
              v-for="(item,index) in props.steps.list"
              :key="index"
          >
            <view class="subject_message">
              <view class="ball">
                <view class="icon" :class="{'red-icon':index==0}">
                </view>
              </view>
              <view class="subject_text">
                <view style="width: 100%">
                  <text v-if="step_status[item.state] && index<=2" class="subject_static" :class="{'red':index==0}">{{ step_status[item.state] }}</text>
                  <text class="subject_time">
                    {{item.updateTime}}
                  </text>
                </view>
                <view class="desc_message">
                  {{ item.acceptStation }}
                </view>
              </view>
            </view>
          </view>
      </view>
    </view>
  </van-popup>
</template>
<script setup lang="ts">
import {computed, ref} from "vue";

interface Props {
  show : boolean;
  sku : string;
  state : any;
  safeBottom : boolean;
  steps: any;
}
const props = withDefaults(defineProps<Props>(), {
  show: false,
  curSku: '',
  safeBottom: true,
  state: () => ({}),
  steps:{},
})
const step_status = [
  '暂无轨迹信息',
  '已揽收',
  '在途中',
  '签收',
  '问题件',
  '转寄',
  '清关'
]
const emits = defineEmits<{
  (e : 'update:show', val : boolean) : void;
}>()
const _show = computed({
  get: () => props.show,
  set: (val) => emits('update:show', val)
})
const active = ref<number> (1)
const onClose = () => {
  console.log('关闭')
  _show.value = false
}
const text_list = (e:string) => {
  console.log(e)
  e.split('电话：')
  console.log(e)
}
const popupHeight = () => {
  return 'height:' + (props.steps.list.length * 8) + 'vh;max-height: 70vh;min-height: 30vh;'
}
const copy = (e) => {
  console.log(e)
  uni.setClipboardData({
    data: e,
    success: function(res) {
      wx.showToast({
        title: '复制成功',
        icon: 'success',
        duration: 2000
      });
    }
  });
}
</script>
<style lang="scss" scoped>
@import '../../../static/css/Order.css';
$top:80rpx;
.header{
  width: 100vw;
  position: absolute;
  height: 80rpx;
  line-height: 80rpx;
  top: 0;
}
.subject{
  position: absolute;
  width: 100%;
  overflow: auto;
  height: calc(100% - #{$top});
  top: 80rpx;
}
.custom-class{
  margin-top: 10rpx;
  .subject_message{
    position: relative;
    width: 88%;
    margin-left: 40rpx;
    padding-bottom: 20rpx;
    padding-left: 20rpx;
    border-left: 2rpx solid rgba(0,0,0,0.08);
    .ball{
      position: absolute;
      height: 40rpx;
      top: 0;
      left: -8rpx;
      .red-icon{
        background: #FF4D00 !important;
      }
      .icon{
        width: 16rpx;
        height: 16rpx;
        background: rgba(0,0,0,0.08);
        border-radius: 16rpx;
      }
    }
  }
  .subject_text{
    position: relative;
    top: -10rpx;
    .subject_static{
      font-weight: 500;
      margin-right: 10rpx;
      font-size: 28rpx;
      color:#666666;
      line-height: 33rpx;
      font-style: normal;
      text-transform: none;
    }
    .red{
      color:#FF4D00 !important;
    }
    .subject_time{
      font-weight: 400;
      font-size: 24rpx;
      color: #333333;
      line-height: 28rpx;
      font-style: normal;
      text-transform: none;
    }
    .desc_message{
      width: 100%;
      margin-top: 8rpx;
      font-weight: 400;
      font-size: 20rpx;
      color: #666666;
      line-height: 23rpx;
      font-style: normal;
      text-transform: none;
    }
  }
}
</style>