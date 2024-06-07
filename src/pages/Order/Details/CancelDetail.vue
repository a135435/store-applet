<template>
  <view class="pres-wrapper">
    <view style="width: 100%" class="preMessage" >
      <view class="info">
        <view>
          <van-cell-group :border="false">
            <van-action-sheet show="{{ show }}" title="标题">
              <view>内容</view>
            </van-action-sheet>
            <van-field
                :border="false"
                :value="props.datailData.doctorName || '-'"
                label="医生姓名"
                placeholder="医生姓名"
                readonly
            />
            <van-field
                :border="false"
                :value="props.datailData.diagTime || '-'"
                label="开方时间"
                placeholder="开方时间"
                readonly
            />
            <van-field
                type="textarea"
                rows="1"
                autosize
                :border="false"
                :value="props.datailData.diagDesc || '-'"
                label="诊断说明"
                placeholder="诊断说明"
                readonly
            />
            <van-field
                type="textarea"
                rows="1"
                autosize
                :border="false"
                :value="props.datailData.comment || '-'"
                label="补充说明"
                placeholder="补充说明"
                readonly
            />
            <van-field
                v-if="props.datailData.presFile"
                :border="false"
                label="处方文件"
                readonly
            >
            </van-field>
          </van-cell-group>
          <van-image v-if="props.datailData.presFile" @click="showImage(datailData.presFile)" width="170rpx" height="220rpx" :src='props.datailData.presFile'></van-image>
        </view>
      </view>
      <view class="info">
        <view class="info-title">用药人信息</view>
        <van-cell-group :border="false">
          <van-field
              :border="false"
              :value="props.datailData.name || '-'"
              label="真实姓名"
              readonly
          />
          <van-field
              :border="false"
              :value="setRelation(props.datailData.relation)"
              label="与您关系"
              readonly
          />
          <van-field
              :border="false"
              :value="props.datailData.maskIdNo || '-'"
              label="身份证号码"
              readonly
          />
          <van-field
              :border="false"
              :value="props.datailData.gender || '-'"
              label="性别"
              readonly
          />
          <van-field
              :border="false"
              :value="props.datailData.maskMobile || '-'"
              label="手机号码"
              readonly
          />
          <van-field
              :border="false"
              :value="splitFun(setMedicalHi(props.datailData.isMedicalHi) + setAllergyHi(props.datailData.allergyHi) + setHomeMedicalHi(props.datailData.isHomeMedicalHi) + setIsLiver(props.datailData.isLiver) + setIsKidney(props.datailData.isKidney)) ||'-'"
              label="疾病史"
              readonly
          />
          <van-field
              :border="false"
              :value="setCurrent(props.datailData.currentPeriod) ||'-'"
              label="当前阶段"
              readonly
          />

        </van-cell-group>
      </view>
      <view class="info">
        <view>
          <van-cell-group :border="false">
            <van-field
                :border="false"
                rows="1"
                autosize
                label="医院名称"
                type="textarea"
                :value="props.datailData.platform || '-'"
                placeholder="医院名称"
                readonly
            />
            <van-field
                :border="false"
                :value="props.datailData.doctorName || '-'"
                label="医生姓名"
                placeholder="医生姓名"
                readonly
            />
            <van-field
                :border="false"
                :value="props.datailData.diagTime || '-'"
                label="开方时间"
                placeholder="开方时间"
                readonly
            />
            <van-field
                type="textarea"
                rows="1"
                autosize
                :border="false"
                :value="props.datailData.diagDesc || '-'"
                label="诊断说明"
                placeholder="诊断说明"
                readonly
            />
            <van-field
                type="textarea"
                rows="1"
                autosize
                :border="false"
                :value="props.datailData.comment || '-'"
                label="补充说明"
                placeholder="补充说明"
                readonly
            />
            <van-field
                v-if="props.datailData.presFile"
                :border="false"
                label="处方文件"
                readonly
            >
            </van-field>
          </van-cell-group>
          <van-image v-if="props.datailData.presFile" @click="showImage(datailData.presFile)" width="170rpx" height="220rpx" :src='props.datailData.presFile'></van-image>
        </view>
      </view>
      <view class="info">
        <view class="info-title">用药人信息</view>
        <van-cell-group :border="false">
          <van-field
              :border="false"
              :value="props.datailData.name || '-'"
              label="真实姓名"
              readonly
          />
          <van-field
              :border="false"
              :value="setRelation(props.datailData.relation)"
              label="与您关系"
              readonly
          />
          <van-field
              :border="false"
              :value="props.datailData.maskIdNo || '-'"
              label="身份证号码"
              readonly
          />
          <van-field
              :border="false"
              :value="props.datailData.gender || '-'"
              label="性别"
              readonly
          />
          <van-field
              :border="false"
              :value="props.datailData.maskMobile || '-'"
              label="手机号码"
              readonly
          />
          <van-field
              :border="false"
              :value="splitFun(setMedicalHi(props.datailData.isMedicalHi) + setAllergyHi(props.datailData.allergyHi) + setHomeMedicalHi(props.datailData.isHomeMedicalHi) + setIsLiver(props.datailData.isLiver) + setIsKidney(props.datailData.isKidney)) ||'-'"
              label="疾病史"
              readonly
          />
          <van-field
              :border="false"
              :value="setCurrent(props.datailData.currentPeriod) ||'-'"
              label="当前阶段"
              readonly
          />

        </van-cell-group>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import {order} from "@/pages/Order/hooks";
const {setMedicalHi,setAllergyHi,setHomeMedicalHi,setIsLiver,setIsKidney,splitFun,setCurrent,setRelation} = order()
type AdverProps={
  datailData:any,
}
const props = withDefaults(defineProps<AdverProps>(),{
  datailData:{}
})
const showImage =(img:string) =>{
  uni.previewImage({
    urls: [img],
    current: 0
  })
}
</script>

<style scoped lang="scss">
.pres-wrapper{
  padding: 20rpx 20rpx 0rpx 20rpx;
  box-sizing: border-box;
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
      ::v-deep .van-cell__value{
        color: black;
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
}
</style>