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
            <text class="title-text2" style="padding-left: 40rpx"> 顺丰快递</text>
          </van-col>
          <van-col span="14" >
            <view style="float: right">
              <text class="desc-text1">
                SF125345673412341261
              </text>
              <van-image style="padding-right:40rpx;margin-left:10rpx;" width="28rpx" fit="contain" height="28rpx" src="../../../static/images/复制.png" @click="copy('SF125345673412341261')"/>
            </view>
          </van-col>
        </van-row>
      </view>
      <view class="custom-class">
        <view
              v-for="(item,index) in steps"
              :key="index"
          >
            <view class="subject_message">
              <view class="ball">
                <view class="icon" :class="{'red-icon':index==0}">
                </view>
              </view>
              <view class="subject_text">
                <view style="width: 100%">
                  <text v-if="item.text" class="subject_static">{{ item.text }}</text>
                  <text class="subject_time">
                    {{'04-11 11:02'}}
                  </text>
                </view>
                <view class="desc_message">
                  {{ item.desc }}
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
  steps: any
}
const props = withDefaults(defineProps<Props>(), {
  show: false,
  curSku: '',
  safeBottom: true,
  state: () => ({}),
  steps:[]
})
const steps = ref(
 [
   {text:'已签收',desc:'您的快递代签收(家人)，如有疑问请电联系快递员【李俊威，电话：15883170968】,感谢您使用顺丰，期待再次为您服务。(主单总件数:1件)'},
   {text:'派送中',desc:'具体描述'},
   {text:'派送中',desc:'具体描述'},
   {text:'派送中',desc:'具体描述'},
   {text:'派送中',desc:'具体描述'},
   {text:'已签收',desc:'您的快递代签收(家人)，如有疑问请电联系快递员【李俊威，电话：15883170968】,感谢您使用顺丰，期待再次为您服务。(主单总件数:1件)'},
   {text:'已签收',desc:'您的快递代签收(家人)，如有疑问请电联系快递员【李俊威，电话：15883170968】,感谢您使用顺丰，期待再次为您服务。(主单总件数:1件)'},
   {text:'已签收',desc:'您的快递代签收(家人)，如有疑问请电联系快递员【李俊威，电话：15883170968】,感谢您使用顺丰，期待再次为您服务。(主单总件数:1件)'},
 ]
)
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
  return 'height:' + (steps.value.length * 10) + 'vh;max-height: 70vh;min-height: 30vh;'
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
      color: #FF4D00;
      line-height: 33rpx;
      font-style: normal;
      text-transform: none;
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