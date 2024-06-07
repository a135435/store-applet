<template>
  <view class="pres-wrapper">
    <view style="width: 100%" class="preMessage" >
      <view class="info">
        <view>
          <van-cell-group :border="false">
            <van-field :border="false" :value="form.relationName">
              <view slot="label" class="label">
                <text class="requiredIcon">*</text>取消原因
              </view>
              <view slot="right-icon"><van-icon name="arrow" @click="show=true"/></view>
              <view slot="input" class="phoneInput">
                <input type="text" :value="form.relationName" disabled placeholder="请选择" @click="show=true">
              </view>
            </van-field>
            <van-field
                :border="false"
                type="textarea"
                :value="form.doctorName"
                :maxlength="200"
                :autosize="true"
                label="请描述原因"
                placeholder="请描述具体原因"
            />
          </van-cell-group>
<!--          <van-image v-if="form.datailData.presFile" @click="showImage(datailData.presFile)" width="170rpx" height="220rpx" :src='props.datailData.presFile'></van-image>-->
        </view>
      </view>
      <view class="info">
        <van-cell-group :border="false">
          <van-field
              :border="false"
              :value="form.phone"
              label="联系电话"
              disabled
          />
        </van-cell-group>
      </view>
    </view>
    <view class="buttonGroup">
      <view class="btnRight">
        <van-button @click="save()"
                    round type="primary">提交</van-button>
      </view>
    </view>
  </view>
  <van-action-sheet :show="show" title="取消原因" :zIndex="999" @close="show=false">
    <view class="medical_history_box">
      <view v-for="(item,index) in cause" :key="index" class="box">
        <text @click="onFinish(item,index)">{{item}}</text>
        <van-divider/>
      </view>
    </view>
  </van-action-sheet>
</template>

<script setup lang="ts">
import {detail} from "@/pages/Order/hooks";
import {ref} from "vue";
const {cause,CancelFrom} = detail()
const form = ref<any>(CancelFrom)
const show = ref<boolean>(false)
const onFinish = (item,index) => {
  show.value = false
  form.value.relationName = item
  form.value.relation = index + 1
}
const showImage =(img:string) =>{
  uni.previewImage({
    urls: [img],
    current: 0
  })
}
const save = () => {
  console.log(form.value)
}
</script>

<style scoped lang="scss">
.pres-wrapper{
  padding: 20rpx 20rpx 0 20rpx;
  box-sizing: border-box;
  height: 100vh;
  background-color: #F8F8F8;
  .preMessage{
    // 背景色透明
    background: transparent;
    overflow: auto;
    .info{
      padding: 20rpx ;
      border-radius: 20rpx;
      background-color: white;
      margin:20rpx 0;
      .label {
        line-height: 80rpx;
        .requiredIcon {
          color: #FF4D00;
        }
      }
      ::v-deep .van-cell__value{
        color: black;
        margin: auto;
      }
      ::v-deep .van-cell__title{
        color: black !important;
      }
      ::v-deep .van-cell{
        padding-left: 0 !important;
        font-size: 28rpx !important;
      }
      .info-title{
        font-weight: bold;
        font-size: 32rpx;
        color: #333333;
        line-height: 40rpx;
      }
      .cancelled{
        background-color: #FFEDEC;
        color: #EB5350;
      }
      .pending{
        background-color: #FFEEE4;
        color: #FF4D00;
      }
      .font-size{
        padding: 20rpx;
        margin-top: 20rpx;
        border-radius: 10rpx;
        font-weight: 600;
        font-size: 30rpx;
      }
    }
  }
  .buttonGroup{
    position: fixed;
    bottom: 0;
    left: 0;
    width: 100vw;
    display: flex;
    background: #fff;
    padding: 10rpx 20rpx 20rpx 20rpx;
    box-sizing: border-box;
    z-index: 2;
    font-size: 28rpx;
    .btnRight{
      width: 80%;
      margin-left: 10%;
      ::v-deep button {
        width: 100%;
        color: #fff !important;
      }
    }
  }
}
.medical_history_box{
  width: 90%;
  padding: 0 5%;
  height: 50vh;
  overflow: auto;
  .box{
    width: 100%;
    height: 48rpx;
    margin: 48rpx 0;
    text-align: center;
    color: #333333 ;
  }
}
</style>